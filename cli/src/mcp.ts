import { PARSE_ERROR, createMcpServer } from '../../spec/mcp.ts';
import type { JsonRpcResponse } from '../../spec/mcp.ts';
import { GROUPS } from '../../spec/operations.ts';
import { UsageError } from '../../spec/client.ts';
import { VERSION } from '../../spec/version.ts';
import { flagOn, flagValue, parseArgs } from './args.ts';
import { requireConnection } from './config.ts';
import type { Io } from './io.ts';

const HELP = [
  'AI エージェント向けの MCP（Model Context Protocol）サーバーを、標準入出力で起動します。',
  '接続先と API キーは packlog auth login の設定、または環境変数 PACKLOG_URL / PACKLOG_API_KEY を使います。',
  '',
  '使い方:',
  '  packlog mcp [--toolsets <a,b,...>] [--read-only]',
  '',
  'オプション:',
  `  --toolsets <a,b,...>  有効にするツールセット（${GROUPS.map((group) => group.id).join(' / ')}）。省略時はすべて。環境変数 PACKLOG_TOOLSETS でも指定できる`,
  '  --read-only           読み取り専用のツールだけを有効にする。環境変数 PACKLOG_READ_ONLY=1 でも指定できる',
  '',
  '例（Claude Code に登録する）:',
  '  claude mcp add packlog -e PACKLOG_URL=https://packlog.example.com -e PACKLOG_API_KEY=pk_... -- packlog mcp',
  '',
  'Packlog のサーバー自身も <Packlog の URL>/api/mcp で同じ MCP サーバーを提供しています（Streamable HTTP）。',
].join('\n');

function parseLine(line: string): unknown {
  try {
    return JSON.parse(line);
  } catch {
    return undefined;
  }
}

/** Serves the protocol over standard input and output: one JSON-RPC message per line each way. */
export async function mcp(argv: readonly string[], io: Io): Promise<number> {
  const parsed = parseArgs(argv, [{ name: 'toolsets' }, { name: 'read-only', boolean: true }, { name: 'help', short: 'h', boolean: true }]);
  if (flagOn(parsed, 'help')) {
    io.out(HELP);
    return 0;
  }
  const toolsets = (flagValue(parsed, 'toolsets') ?? io.env.PACKLOG_TOOLSETS ?? '')
    .split(',')
    .map((toolset) => toolset.trim())
    .filter(Boolean);
  const unknown = toolsets.filter((toolset) => !GROUPS.some((group) => group.id === toolset));
  if (unknown.length > 0) {
    throw new UsageError(`不明なツールセットです: ${unknown.join(', ')}。指定できる値: ${GROUPS.map((group) => group.id).join(', ')}`);
  }
  const answer = createMcpServer({
    transport: io.connect(requireConnection(io.env)),
    version: VERSION,
    toolsets,
    readOnly: flagOn(parsed, 'read-only') || ['1', 'true'].includes(io.env.PACKLOG_READ_ONLY ?? ''),
  });

  async function respond(line: string): Promise<void> {
    const message = parseLine(line);
    if (message === undefined) {
      io.out(JSON.stringify(PARSE_ERROR));
      return;
    }
    if (!Array.isArray(message)) {
      const one = await answer(message);
      if (one) io.out(JSON.stringify(one));
      return;
    }
    const answers = (await Promise.all(message.map(answer))).filter((one): one is JsonRpcResponse => one !== undefined);
    if (answers.length > 0) io.out(JSON.stringify(answers));
  }

  // Standard output carries the protocol only, so anything for a person goes to standard error.
  io.err(`Packlog MCP サーバー ${VERSION} を標準入出力で起動しました`);
  const pending = new Set<Promise<void>>();
  for await (const line of io.inputLines()) {
    if (!line.trim()) continue;
    const task = respond(line).finally(() => pending.delete(task));
    pending.add(task);
  }
  await Promise.all(pending);
  return 0;
}

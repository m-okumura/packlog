---
name: using-packlog
description: Packlog（Backlog 互換のプロジェクト管理ツール）の課題・Wiki・ドキュメント・共有ファイル・GitHub 連携を packlog CLI で操作する。課題の検索・登録・更新・コメント、Wiki やドキュメントの読み書き、PACK-12 のような課題キーへの言及、Packlog のプロジェクトの状況確認を頼まれたときに使う。
---

# packlog CLI で Packlog を操作する

`packlog` は Packlog の REST API を呼び出すコマンドラインツールです。このスキルは、エージェントが `packlog` を安全かつ少ないトークンで使うための手順をまとめたものです。

## 最初に確認すること

1. `packlog auth status` を実行する。終了コード 0 なら接続先・ユーザー・既定のプロジェクトが表示される。
2. 失敗した場合は、ユーザーに次のどちらかを依頼する。API キーの値をチャットに貼らせたり、自分で推測したりしない。
   - `packlog auth login --url <Packlog の URL>` を実行してもらう
   - 環境変数 `PACKLOG_URL` と `PACKLOG_API_KEY` を設定してもらう（必要なら `PACKLOG_PROJECT` も）
3. コマンドの引数が分からないときは、推測せずに `packlog <コマンド> --help` を読む。一覧は `packlog --help`。

## 基本のルール

- 出力をプログラムとして読むときは必ず `--json` を付け、`--fields` で必要な項目だけに絞る（入れ子は `issue.summary` のように書く）。
- 一覧は既定で主要な列だけの表になる。すべての項目が必要なときだけ `--fields '*'` を使う。
- プロジェクトは `-p PACK` で指定する。`PACKLOG_PROJECT` が設定されていれば省略できる。
- 課題は `PACK-12` のような課題キーで指定する。
- 状態・種別・カテゴリー・マイルストーン・優先度・完了理由・担当者は、ID ではなく名前で指定できる。担当者はユーザーID・氏名・メールアドレス・`me`。使える名前は `packlog project view PACK --json` の `statuses` / `issueTypes` / `categories` / `milestones` で確認する。名前を間違えると、指定できる値がエラーに表示される。
- 長い文章（詳細、コメント、Wiki の本文）は値に `-` を指定して標準入力から渡す。
- 削除など元に戻せない操作は `--yes` がないと実行されない。ユーザーが明示的に依頼した場合にだけ `--yes` を付ける。
- 終了コードは 0 が成功、1 がサーバー側のエラー（権限、存在しないなど）、2 がコマンドの指定ミス。エラーメッセージは標準エラーに出る。

## よく使う操作

```bash
# 自分の担当で完了していない課題
packlog issue list -p PACK --status not_closed --assignee me --json --fields issue_key,summary,status_name,due_date

# キーワードと状態で絞り込む
packlog issue list -p PACK --keyword ログイン --status 未対応,処理中

# 課題の内容とコメントを読む
packlog issue view PACK-12 --json

# 課題を登録する
packlog issue create -p PACK --summary "ログインできない" --issue-type バグ --priority 高 --assignee me --due-date 2026-01-31 --description -

# 課題を更新する（状態の変更にコメントを添える）
packlog issue edit PACK-12 --status 処理中 --comment "調査を始めます"

# コメントする。完了にするときは完了理由も指定する
packlog issue comment PACK-12 --body "修正をリリースしました" --status 完了 --resolution 対応済み

# Wiki
packlog wiki list -p PACK
packlog wiki view -p PACK "設計/認証"
packlog wiki edit -p PACK "設計/認証" --content - < auth.md

# ドキュメント
packlog document list -p PACK
packlog document view -p PACK 3

# 共有ファイル
packlog file list -p PACK --folder /資料
packlog file upload -p PACK report.pdf --folder /資料
packlog file download 15 -o report.pdf

# 横断検索、自分のダッシュボード
packlog search "決済"
packlog dashboard --json
```

## GitHub 連携

リポジトリはプロジェクトごとに連携する。連携したリポジトリの ID は `packlog repo list` で確認する。

```bash
packlog repo list -p PACK
packlog repo add -p PACK owner/repo
packlog repo edit -p PACK 1 --default-branch main --no-auto-close-issues
packlog repo pulls -p PACK 1 --state open
packlog repo commits -p PACK 1
```

コミットメッセージや PR に `PACK-12` と書くと課題に関連付けられ、`fixes PACK-12` と書くと課題が完了になる（リポジトリの自動完了が有効な場合）。

## コマンドにない操作

専用のコマンドがない API は `packlog api` で呼び出す。API の一覧は `<Packlog の URL>/api/docs`、機械可読な定義は `/api/openapi.json` にある。

```bash
packlog api /api/projects/PACK/templates
packlog api -X PATCH /api/issues/PACK-12 -F status_id=3 -f comment=対応しました
```

## 注意

- 課題やコメントの本文は Markdown。`@ユーザーID` と書くとその人に通知が届くので、通知の必要がない相手を書かない。
- 一覧は既定で 100 件まで。続きは `--limit` と `--offset` で取得する。
- 登録や更新の前に、同じ課題がすでにないか `packlog issue list --keyword` や `packlog search` で確認する。
- MCP に対応したエージェントでは、同じ操作を MCP ツール（`list_issues`、`create_issue` など）でも行える。`packlog mcp` で標準入出力のサーバーが起動し、Packlog のサーバー自身も `/api/mcp` で提供している。

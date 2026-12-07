import { defineConfig } from 'void/config';

export default defineConfig({
  inference: {
    bindings: { db: true, storage: true, ai: true },
  },
  routing: {
    notFound: 'single-page-application',
  },
  worker: {
    compatibility_date: '2026-03-27',
    compatibility_flags: ['nodejs_compat'],
    vars: {
      WORKERS_AI_MODEL: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    },
  },
  cloudflare: {
    name: 'packlog',
    // To deploy onto a D1 database and an R2 bucket you made yourself, bind them here.
    // Without these, `void deploy` provisions new ones.
    // d1_databases: [
    //   { binding: 'DB', database_name: 'packlog-db', database_id: '<your D1 database id>', migrations_dir: 'db/migrations' },
    // ],
    // r2_buckets: [{ binding: 'STORAGE', bucket_name: 'packlog-storage' }],
    //
    // Optional: native Cloudflare AI Search (RAG).
    // ai_search: [{ binding: 'AI_SEARCH', instance_name: 'packlog-search' }],
  },
  // Outgoing mail on your own Cloudflare account: a sender on a zone or mail subdomain you own. `void deploy`
  // then sets up Cloudflare Email and binds it. Without it the app deploys and reports mail as not configured.
  // email: { from: 'Packlog <noreply@mail.example.com>' },
});

# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

**LexLog AI** — A lawyer billing tool that logs billable work from emails and Word documents using AI summarization. Features a web dashboard, Outlook add-in, and Word add-in.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **AI**: OpenAI via Replit AI Integrations proxy (gpt-5.2)
- **Excel export**: ExcelJS
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   ├── api-server/         # Express API server (billing CRUD, AI summarize, Excel export, Office add-in pages)
│   └── billing-dashboard/  # React frontend dashboard at /
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   ├── db/                 # Drizzle ORM schema + DB connection
│   ├── integrations-openai-ai-server/  # OpenAI AI server integration
│   └── integrations-openai-ai-react/   # OpenAI AI React hooks
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml     # pnpm workspace config
├── tsconfig.base.json      # Shared TS options
├── tsconfig.json           # Root TS project references
└── package.json            # Root package
```

## Key Features

### Billing Dashboard (/)
- Table of billing entries: Date, Matter Number, Client Name, Hours, Work Summary
- Add Entry manually via form dialog
- AI Draft: paste email/document text, AI generates one-liner summary + estimates hours
- Export to Excel (.xlsx) with formatted headers
- Add-in Setup page with instructions + manifest download for Outlook and Word

### API Endpoints (/api)
- `GET /api/billing/entries` — List all entries sorted by date
- `POST /api/billing/entries` — Create new entry
- `PUT /api/billing/entries/:id` — Update entry
- `DELETE /api/billing/entries/:id` — Delete entry
- `POST /api/billing/summarize` — AI summarize email/document text
- `GET /api/billing/export` — Download Excel file
- `GET /api/addin/outlook` — Outlook add-in task pane HTML
- `GET /api/addin/word` — Word add-in task pane HTML
- `GET /api/addin/outlook-manifest.xml` — Outlook manifest for sideloading
- `GET /api/addin/word-manifest.xml` — Word manifest for sideloading

### Database Schema
- `billing_entries` table: id, date, matter_number, client_name, hours, summary, source, created_at

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references. This means:

- **Always typecheck from the root** — run `pnpm run typecheck` (which runs `tsc --build --emitDeclarationOnly`). This builds the full dependency graph so that cross-package imports resolve correctly. Running `tsc` inside a single package will fail if its dependencies haven't been built yet.
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck; actual JS bundling is handled by esbuild/tsx/vite...etc, not `tsc`.
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array. `tsc --build` uses this to determine build order and skip up-to-date packages.

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages that define it
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references

## Packages

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server with billing CRUD, AI summarization, Excel export, and Office add-in pages.

- Entry: `src/index.ts` — reads `PORT`, starts Express
- App setup: `src/app.ts` — mounts CORS, JSON/urlencoded parsing, routes at `/api`
- Routes: `src/routes/index.ts` mounts sub-routers
  - `src/routes/health.ts` — GET /healthz
  - `src/routes/billing.ts` — Billing CRUD, summarize, export
  - `src/routes/addin.ts` — Outlook/Word add-in pages and manifests
- Depends on: `@workspace/db`, `@workspace/api-zod`, `@workspace/integrations-openai-ai-server`, `exceljs`

### `artifacts/billing-dashboard` (`@workspace/billing-dashboard`)

React + Vite frontend dashboard at `/`. Uses shadcn/ui components, React Query hooks, react-hook-form.

### `lib/db` (`@workspace/db`)

Database layer. Exports `billingEntriesTable` schema.

- `src/schema/billingEntries.ts` — billing_entries table definition
- `drizzle.config.ts` — Drizzle Kit config

Production migrations are handled by Replit when publishing. In development, use `pnpm --filter @workspace/db run push`.

### `lib/api-spec` (`@workspace/api-spec`)

OpenAPI 3.1 spec with billing endpoints. Run codegen: `pnpm --filter @workspace/api-spec run codegen`

### `lib/api-zod` (`@workspace/api-zod`)

Generated Zod schemas from the OpenAPI spec.

### `lib/api-client-react` (`@workspace/api-client-react`)

Generated React Query hooks from the OpenAPI spec.

### `lib/integrations-openai-ai-server`

OpenAI AI integration for server-side use (chat completions, image generation, audio).

### `scripts` (`@workspace/scripts`)

Utility scripts package.

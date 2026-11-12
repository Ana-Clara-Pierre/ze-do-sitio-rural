<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules (Meu Sisteminha)

- The whole app is the single route `/` (`src/routes/index.tsx`) rendering `src/sisteminha/views/App.tsx`; screens switch through the store's `ui.s`, buttons dispatch through `data-f="action|arg"` to `F` in `store.ts`. Why: faithful port of the single-file spec app.
- Rules, catalog and phrase parser (`catalog.ts`, `rules.ts`, `parse.ts`) are transliterations of the uploaded spec HTML; change them only together with the spec, and keep `src/sisteminha/sisteminha.test.ts` passing. Why: the spec file is the source of truth.
- Data is local-first: the whole state lives in localStorage and `sync.ts` diffs it against a stored snapshot to push/pull Cloud tables. Screens never call the database directly (technician remote actions go through `sync.ts` helpers). Why: offline use with later sync.
- Technician access exists only via `autorizacoes` + `pode_ver()`, which also requires `perfis.compartilhar = true`; never add policies that bypass it. Why: farmer must authorize each technician.
- Offline: `vite-plugin-pwa` (generateSW) writes `sw.js` into `dist/client`; registration only in `src/sisteminha/pwa.ts`, which refuses preview/dev hosts. Why: preview must never get a service worker.
- `tsconfig.json` has `noUncheckedIndexedAccess`, `noPropertyAccessFromIndexSignature` and `exactOptionalPropertyTypes` off. Why: the ported dynamic lookup code relies on index access.

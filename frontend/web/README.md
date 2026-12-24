# EcoListen web

Next.js 16 app with three sites, each in Vietnamese, English and Korean:

| Site | Route | Who |
|---|---|---|
| Landing | `/{locale}/about` | anyone; links to the map, the report form and sign-in; reached from “About EcoListen” in the resident header and phone menu |
| Residents | `/{locale}` (map), `/projects/[id]` (from a map pin), `/report`, `/check-report`, `/documents` | anyone, no account; a report is found only by its lookup code with key (EL-036-K7Q3) |
| Developer | `/{locale}/corp/{org}/{region}/{project}/…` | sample company personas |
| Moderator | `/{locale}/admin/…` (incl. `/admin/live`, the microphone demo) | moderator, ranger, admin personas |

Sign-in is faked: `/signin` sets a `persona` cookie that the API reads.

## Run

The API must be up on `:8000` (see the root README).

```bash
npm ci
npm run dev        # http://localhost:3000, copies the MapLibre worker first
```

Or as a production image, from the repo root inside WSL:

```bash
docker compose --profile web up -d --build
```

## Checks

```bash
npm run lint && npm run typecheck && npm test
```

`npm test` fails when vi, en and ko do not have the same keys or the same ICU arguments.

## Notes

- The browser only talks to this server; `/api/*` is forwarded to FastAPI (`API_INTERNAL_URL`),
  so the Vietmap key added by the API never reaches the browser.
- Without a Vietmap key the map draws an offline fallback and says so.
- `public/maplibre/` is copied from `node_modules` by `scripts/copy-maplibre-worker.mjs` and is not committed.
- UI strings live in `messages/{vi,en,ko}.json`; add a key to all three.

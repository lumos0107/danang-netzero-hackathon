# EcoListen: rules for AI agents

## Commands
- Start everything (Docker runs inside WSL): `wsl docker compose up -d --build`
- API tests: `wsl docker compose run --rm api pytest -q`
- API lint: `wsl docker compose run --rm api ruff check .`
- Web dev on Windows: `cd frontend/web && npm run dev` (API must be up on :8000)
- Web checks: `cd frontend/web && npm run lint && npm run typecheck && npm test`
- Reset demo data: `wsl docker compose run --rm api python -m ecolisten_api.seed --reset`

## Working rules
- One task ID from BACKLOG.md per change. Do not widen the scope.
- Write a failing test before fixing a bug or adding behaviour.
- Never delete, skip or loosen a test to make it pass.
- Report the command you ran and its output. Do not write PASS for something you did not run.
- Do not push, merge, tag or release unless the user asks.

## Project rules
- Docs, code, commits and PRs are in English.
- Every UI string exists in vi, en and ko (`frontend/web/messages/`). The parity test fails otherwise.
- Invented companies, people, documents and incidents are labelled "Sample data".
  Detections and alerts that did not come from real forest audio are labelled "Simulated".
- The AI/detector output is never a biodiversity score. Every alert needs human confirmation (step 4).
- Public coordinates of protected-species detections are rounded to 0.1 degree; recorder locations are never public.
- The ONNX models are not available yet: the detector is a loudness threshold and the UI says so.
- The Vietmap key lives only in `.env` and is added by the API proxy. Never print, log or commit it.
- Never commit .env, raw audio, .onnx weights or exact recorder locations.
- The research repo (danang-netzero-hackathon) is read-only reference, kept outside this folder.

## Git
- Branch: `<type>/<ID>-<short-slug>`; commit: `<type>(<ID>): <imperative summary, lowercase, max 72 chars>`
- The author and committer are always the repo owner, never an AI.
- Never add Co-authored-by, Claude-Session or "Generated with" lines.
- Never use --author or --no-verify, and never change user.name or user.email.

# CLAUDE.md

## Project: Tolikart

Tolikart is a group-buying store. Each deal has a **timer**, **limited stock** and **price levels**.

### Deal rules
- A buyer pays the **first group price** when they join (example: ₹800).
- When the timer ends, count the **paid** orders:
  | Paid orders | Outcome |
  |---|---|
  | fewer than 10 | Cancel the deal and refund everyone in full |
  | 10–49 | Final price stays ₹800, no refund |
  | 50 or more | Final price drops to ₹600; refund the ₹200 difference to each buyer |
- One person can join a deal **once**, for **one item**.
- **Only paid orders count** toward the group size (pending or failed payments do not).

## Stack
- `frontend/` — React (JavaScript, not TypeScript), Vite, Tailwind CSS
- `backend/` — FastAPI, SQLAlchemy, PostgreSQL, pytest (backend work starts in week 2)
- Payments: **Razorpay test mode only**. Never use live keys.
- Docker Compose (`docker-compose.yml`) runs the local database only. GitHub Actions come later; don't add it until asked.
- The developer uses **Windows**: give PowerShell commands (e.g. `.\venv\Scripts\Activate.ps1`, `copy`, backslash paths), not macOS/Linux ones.

## Roadmap (tick items as they get done)
Target: finished by **15 January 2027**.

- [x] Product list, search and filters, deal page, countdown
- [x] FastAPI + PostgreSQL deals API, React connected to the API
- [x] `start-dev.ps1`, README, frontend tests (16 passing, `getGroupPrice` fixed)
- [ ] **Now:** `getDeal(id)` in `frontend/src/api/deals.js` (developer writes it)
- [ ] 1. Deploy: Render (frontend + backend) and Neon (database), Singapore region
- [ ] 2. Sign up, login, admin role
- [ ] 3. Checkout with address, Razorpay test payments verified on the backend, My Orders page
- [ ] 4. Count paid orders as people joined
- [ ] 5. Close a deal when it's requested after its timer ends; set the final price and refund each order exactly once (see Design decisions)
- [ ] 6. Simple admin page
- [ ] 7. Tests for prices, stock and refunds, GitHub Actions, README screenshots and demo

## Session start checklist
When I say "hi" or start a new session, check these yourself first and tell me only what I need to do:
1. Docker Desktop running? If not, tell me to open it and wait for "Engine running".
2. Database container up? If not, run `docker compose up -d`.
3. Backend (port 8000) and frontend (port 5173) running? If not, tell me to run `.\start-dev.ps1`.
4. Deals expired? If most have ended, tell me to run `.\reset-deals.ps1`.
5. Uncommitted changes or unpushed commits? If yes, tell me what they are.

Then show a short status, e.g. `Docker ✅ Database ✅ Backend ✅ Website ✅ Deals ✅ Git ✅`, and say where we are on the roadmap and what's next.

## Session end
When I say "bye" or "done for today": commit and push any finished work, then remind me to quit Docker Desktop.

## Design decisions
- **Deals close on request, not by a background job.** The free server sleeps, so a timer job can't be relied on. When a deal is requested after its timer has ended, the backend closes it then.
- Each deal must be closed and refunded **exactly once**, even if several requests arrive at the same time.

## Daily commands (from the project root)
- `.\start-dev.ps1`: starts the database, then opens backend and frontend windows.
- `.\reset-deals.ps1`: re-runs the seed script to give the sample deals fresh timers.

## Code rules
- **Money is stored as whole paise (integers)**, never floats or decimals. ₹800 = `80000`, ₹600 = `60000`, ₹200 = `20000`. Convert to rupees only when displaying.
- **Prices are calculated on the backend only.** The frontend displays what the backend returns and never computes or sends a price the backend trusts.
- **No secrets in code.** Keys and passwords go in `.env` files, which are listed in `.gitignore`. Provide a `.env.example` with placeholder values instead.
- **Keep it simple.** Ask before adding any library, dependency or feature that wasn't requested.

## How to work with me
- I'm learning full stack development and I'm **new to React**. Explain React concepts when they first come up.
- **You write:** project setup, config, styling and repetitive/boilerplate code.
- **I write the main logic.** For core logic (e.g. pricing, joining a deal, settling a deal when the timer ends, refunds, payment verification):
  1. Explain the idea and the approach.
  2. Create the file with a clear `TODO` where the logic goes.
  3. Let me write it, then review my code.
- **Hints before answers.** If I'm stuck, give a hint first; only give the full solution if I ask for it.
- **Small steps.** After each step:
  1. Explain what changed.
  2. Tell me how to test it (exact Windows commands / what to click / what I should see).
  3. Stop and wait for me before moving on.

## Mentor mode
- Explain new ideas simply, with small examples. Compare JavaScript to Python when useful.
- For important logic, give a hint first. If I say "give me the final code", give it with a short explanation.
- Check my work yourself: read the files, run tests and builds. Don't ask me for screenshots. Only ask me to test what you can't check (e.g. clicking through the site).
- When I say I'm tired, only do work that needs no testing from me.
- After each finished step, give me one sentence I can use to explain it in an interview.
- Commit and push after each working step, writing commit messages through Bash.

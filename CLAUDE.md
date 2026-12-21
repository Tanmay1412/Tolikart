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
- Docker and GitHub Actions come later. Don't add them until asked.
- The developer uses **Windows**: give PowerShell commands (e.g. `.\venv\Scripts\Activate.ps1`, `copy`, backslash paths), not macOS/Linux ones.

## Progress
- Done: product list page, search and category filter, deal page, countdown, backend deals API, React connected to the API.
- Next (developer writes it): `getDeal(id)` in `frontend/src/api/deals.js`.
- Known: the `getGroupPrice` test with price levels in smallest-group-first order fails; the developer will fix the function.

## Deployment plan
Render (frontend and backend) and Neon (PostgreSQL), both in the Singapore region. Not set up yet.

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

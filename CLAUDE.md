
# CLAUDE.md

## Project: Tolikart

Tolikart is a group-buying store. Each deal has a **timer**, **limited stock** and **price levels**.

### Deal rules
- A buyer pays the **current group price shown on the site** when the order is created, calculated on the backend. Below the first level (fewer than 10 people) that is the **first group price** (example: ₹800).
- When the timer ends, use the **people joined number shown on the site** (sample starting number + paid orders):
  | People joined | Outcome |
  |---|---|
  | fewer than 10 | Cancel the deal and refund everyone in full, including shipping |
  | 10–49 | Final price stays ₹800, no refund |
  | 50 or more | Final price drops to ₹600; refund each buyer the difference between what they paid and ₹600 (₹200 or nothing) |
- When a deal closes, its product gets a **new round**: a new deal lasting 3 to 14 days. Closed deals and their orders never change.
- One person can join a deal **once**, for **one item**.
- **Only paid orders count** toward the group size (pending or failed payments do not).

## Stack
- `frontend/` — React (JavaScript, not TypeScript), Vite, Tailwind CSS
- `backend/` — FastAPI, SQLAlchemy, PostgreSQL, pytest (backend work starts in week 2)
- Payments: **simulated** (`backend/app/providers/`), no real money. Razorpay asks for PAN details, so it isn't used. A real provider can be added behind the same interface later, in **test mode only**. Never use live keys, and never ask buyers for card or UPI details.
- Docker Compose (`docker-compose.yml`) runs the local database only.
- GitHub Actions (`.github/workflows/tests.yml`) runs every test on each push and pull request. Render deploys only after it passes (`autoDeployTrigger` in `render.yaml`).
- The developer uses **Windows**: give PowerShell commands (e.g. `.\venv\Scripts\Activate.ps1`, `copy`, backslash paths), not macOS/Linux ones.

## Roadmap (tick items as they get done)
Target: finished by **15 January 2027**.

- [x] Product list, search and filters, deal page, countdown
- [x] FastAPI + PostgreSQL deals API, React connected to the API
- [x] `start-dev.ps1`, README, frontend tests (16 passing, `getGroupPrice` fixed)
- [x] `getDeal(id)` in `frontend/src/api/deals.js`
- [x] 1. Deploy: Render (frontend + backend) and Neon (database), Singapore region. Live at https://tolikart.onrender.com (API: https://tolikart-api.onrender.com)
- [x] 2. Sign up, login, admin role
- [x] 3A. Checkout with address, orders, stock, My Orders page, Alembic migrations
- [x] 3B. Simulated payments with signed results, verified on the backend, and refunds
- [x] 4. Count paid orders as people joined
- [x] 5. Close a deal when it's requested after its timer ends; set the final price and refund each order exactly once (see Design decisions)
- [x] 6. Simple admin page
- [x] 7. Tests for prices, stock and refunds, GitHub Actions, README screenshots and demo script (`docs/DEMO-SCRIPT.md`)

### Marketplace
- [x] 1. Navbar, home, category and search pages, 24 products with photos
- [ ] 2. Cart, Profile and Seller pages

## Session start checklist
When I say "hi" or start a new session, check these yourself first and tell me only what I need to do:
1. Docker Desktop running? If not, tell me to open it and wait for "Engine running".
2. Database container up? If not, run `docker compose up -d`.
3. Backend (port 8000) and frontend (port 5173) running? If not, tell me to run `.\start-dev.ps1`.
4. Deals expired? If most have ended, tell me to run `.\reset-deals.ps1`.
5. Uncommitted changes or unpushed commits? If yes, tell me what they are.

Then show a short status, e.g. `Docker ✅ Database ✅ Backend ✅ Website ✅ Deals ✅ Git ✅`, and say where we are on the roadmap and what's next.

## Session end
When I say "bye" or "done for today":
1. Commit and push all finished work.
2. Add today's entry to `docs/LEARNING-LOG.md` with: what was built, how it works in simple words (compare JavaScript to Python where useful), the key files, and 3 interview questions with short answers.
3. Show me that summary in chat, and remind me to quit Docker Desktop.

## Design decisions
- **Deals close on request, not by a background job.** The free server sleeps, so a timer job can't be relied on. Every deal, order and payment endpoint calls `settle_deals` (`backend/app/closing.py`) first, which closes ended deals and retries pending refunds. New endpoints that read deals or orders must call it too.
- Each deal must be closed and refunded **exactly once**, even if several requests arrive at the same time.
- **Stock frees itself.** An unpaid order holds its item for 15 minutes (never past the deal's end). Items left = `deals.stock` minus paid orders and unpaid orders still in time, so no background job is needed.
- **People joined is counted, never saved.** It's `deals.starting_people` (a fixed sample number, in the database column `people_joined`) plus the deal's paid orders (`count_orders` in `backend/app/orders.py`).
- **Placing an order locks the deal's row** (`FOR UPDATE`), so two buyers can't both get the last item. Anything else that changes orders or stock must take the same lock.
- **A payment counts once.** The backend trusts only results signed by the provider, and repeats change nothing. A payment that arrives after the hold still counts if an item is left and the deal is open; otherwise it's refunded in full. Failed attempts are recorded in `failed_payments` and never change the order.
- **Refunds have two steps** (`backend/app/refunds.py`): `add_refund` saves it in the same commit as the order change, then `send_pending_refunds` sends it and retries if it failed. The database allows one refund per payment, and one open round per product.
- **Every admin route lives in `backend/app/admin.py`**, whose router checks the role before each request (401 or 403). A test reads the route list from the app, so new routes are tested too.
- **A deal with any order is frozen** (prices, stock, end time), for admins and for the seed script. Locks are always taken deal first, then product.
- **A deal keeps its own copy of the product** (`copy_product` in `backend/app/models.py`): name, category, image and normal price, copied when the deal is created. Show the deal's copy, never the product's. Because the next round reuses the price levels, a product's normal price must also stay above its open deal's levels.
- **One price everywhere: `joinPrice`** (`join_price` in `backend/app/pricing.py`). The card, deal page and checkout all show it, and `place_order` charges it, worked out again while holding the deal's lock. `currentPrice` is null until the first level is reached. The frontend works out only the percent saved.
- **`GET /api/auth/me` answers `null` when nobody is logged in**, not 401, so a normal visit leaves no error in the browser console. Every other private route still answers 401.
- **The six categories are listed in `frontend/src/utils/categories.js`**, which every menu, page and the admin form use. Their names must match `deals.category` exactly.
- **Links to unbuilt pages are hidden** by `frontend/src/utils/readyPages.js` (cart, profile, sell). Change `false` to `true` when the page's route is added.
- **The look**: colours and fonts are in `frontend/src/index.css`, buttons in `frontend/src/utils/buttons.js`. White background, ink text, marigold main buttons, green only for savings. No gradients, fake reviews or fake ratings.
- **Photos** are square WebP files in `frontend/public/images`, free to use, and credited in `docs/CREDITS.md`. Each shows the whole product, cut out on a plain `#f5f3f6` background, with no logos or brand text. Check that the source page names a real author and a licence that allows editing before using a photo, and list the edits in the credits.
- **Delivery** (`orders.delivery_status`): packed, shipped, delivered, one step at a time, only for paid orders of a deal that closed successfully.
- **Table changes need an Alembic migration** in `backend/migrations/versions`. Migrations run when the backend starts, on the live site too, and must never delete data.

## Daily commands (from the project root)
- `.\start-dev.ps1`: starts the database, then opens backend and frontend windows.
- `.\reset-deals.ps1`: re-runs the seed script to give the sample deals fresh timers.

## Code rules
- **Money is stored as whole paise (integers)**, never floats or decimals. ₹800 = `80000`, ₹600 = `60000`, ₹200 = `20000`. Convert to rupees only when displaying.
- **Prices are calculated on the backend only.** The frontend displays what the backend returns and never computes or sends a price the backend trusts.
- **No secrets in code.** Keys and passwords go in `.env` files, which are listed in `.gitignore`. Provide a `.env.example` with placeholder values instead.
- **Never ask for the database connection string in chat.** When a command needs it, give the developer the command to run and let them paste the string into their own PowerShell window.
- **Free plans only.** Always keep every Render and Neon service on the free plan. Never change a plan, add a paid service, or do anything that could cost money without asking first.
- **Commits carry only the developer's name.** Never add "Co-Authored-By" or any AI name to a commit message.
- **Keep it simple.** Ask before adding any library, dependency or feature that wasn't requested.

## Builder mode
- Write all the code yourself, including the core logic. Never leave TODOs for me, never give me hints or exercises.
- Work through the roadmap in order. For each step: plan briefly, build it, run the tests and build, fix problems, then commit and push.
- Check everything yourself (tests, builds, API calls). Don't ask me to test or send screenshots.
- After live testing, delete the test accounts you created in that session and their linked data (orders, payments, failed payments, refunds, login sessions), matched by exact account ID, without asking me. Never touch any other account.
- Only stop to ask me when you truly need me: creating accounts, entering passwords or secret keys, paying for anything, or a decision that can't be undone.
- Keep messages during the session very short.

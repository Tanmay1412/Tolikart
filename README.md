# Tolikart

[![Tests](https://github.com/Tanmay1412/Tolikart/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/Tanmay1412/Tolikart/actions/workflows/tests.yml)

Tolikart is a group-buying store: the more people who join a deal before its timer ends, the less everyone pays. Buyers pay the group price shown when they join. If it drops later, they get the difference back.

**Live site: https://tolikart.onrender.com** (the first load can take about a minute, because the free server sleeps when nobody is using it)

It's a learning project built with React, FastAPI and PostgreSQL. **Payments are simulated and the starting numbers are sample data**, so no real money moves and nothing is delivered.

## Screenshots

All names and addresses are made up.

| | Desktop | Phone |
|---|---|---|
| **Home** | <img src="docs/screenshots/store-desktop.png" alt="The home page on a desktop: categories, a large featured deal and deals ending soon" width="560"> | <img src="docs/screenshots/store-phone.png" alt="The home page on a phone, with a bar of links at the bottom" width="170"> |
| **Category** | <img src="docs/screenshots/category-desktop.png" alt="The Electronics page with sorting, a price filter and four deals" width="560"> | <img src="docs/screenshots/category-phone.png" alt="The Electronics page on a phone" width="170"> |
| **Deal** | <img src="docs/screenshots/deal-desktop.png" alt="A deal with its countdown, 47 people joined and two price levels" width="560"> | <img src="docs/screenshots/deal-phone.png" alt="A deal on a phone" width="170"> |
| **Checkout** | <img src="docs/screenshots/checkout-desktop.png" alt="Checkout with delivery details and an order summary" width="560"> | <img src="docs/screenshots/checkout-phone.png" alt="Checkout on a phone" width="170"> |
| **My Orders, with a refund** | <img src="docs/screenshots/my-orders-desktop.png" alt="An order for 849 rupees with a 200 rupee refund, marked shipped" width="560"> | <img src="docs/screenshots/my-orders-phone.png" alt="The same order on a phone" width="170"> |
| **Admin: deals** | <img src="docs/screenshots/admin-desktop.png" alt="The admin list of open deals" width="560"> | <img src="docs/screenshots/admin-phone.png" alt="The admin list on a phone" width="170"> |
| **Admin: orders in a deal** | <img src="docs/screenshots/admin-orders-desktop.png" alt="A closed deal with its orders, refunds and delivery buttons" width="560"> | <img src="docs/screenshots/admin-orders-phone.png" alt="A closed deal on a phone" width="170"> |

## Features

**Buyers** can:

- search and filter deals, and see the countdown, stock and price levels
- sign up, log in, and join a deal with a delivery address
- pay on a test page that can also fail, then try again
- follow the order in My Orders: the final price, the refund and the delivery

**Admins** can:

- add and edit products, and create deals
- see every deal and its orders, and mark orders packed, shipped and delivered

**The store** does the rest: it holds stock for 15 minutes while someone pays, closes each deal when its timer ends, sends the refunds and opens the next round.

## How group pricing works

Example deal: the first group price is ₹800, and it drops to ₹600 when 50 people have joined.

1. A buyer pays the **current group price shown on the site**, plus a fixed ₹49 for shipping. That is ₹800 until 50 people have joined, including while the group is still smaller than 10, and ₹600 after that. The backend works it out when the order is created.
2. When the timer ends, the **people joined** number on the site decides the result:

   | People joined | Outcome                                                      |
   |---------------|--------------------------------------------------------------|
   | fewer than 10 | The deal is cancelled and everyone gets a full refund, including shipping |
   | 10–49        | The final price stays ₹800, no refund                         |
   | 50 or more   | The final price drops to ₹600. Buyers who paid ₹800 get ₹200 back, and those who paid ₹600 already have the final price |

3. The product then gets a **new round**: a new deal that lasts 3 to 14 days. The old deal's page keeps showing its final result.

Rules:

- One person can join a deal **once**, for **one item**.
- **Only paid orders count** towards the group size. Pending or failed payments don't.
- **People joined** on the site = the deal's sample starting number + its paid orders. The orders are counted each time instead of saving a total, so the number can't drift. An open deal page refreshes it every 10 seconds.
- Prices are calculated **on the backend only**. The frontend just shows them.
- An unpaid order holds one item for **15 minutes**, then the item goes back into stock.
- Money is stored as whole **paise** (₹800 = `80000`), never as decimals.

## Architecture

```mermaid
flowchart LR
    Browser["Browser<br>React app"]
    subgraph Render
        Site["Static site<br>serves the React files"]
        API["FastAPI backend<br>prices, stock, orders, refunds"]
        Pay["Simulated payment provider<br>signs each result"]
    end
    DB[("PostgreSQL<br>on Neon")]

    Browser -->|pages| Site
    Browser -->|"/api requests"| Site
    Site -->|"passes on /api"| API
    API --> DB
    API <--> Pay
```

The provider is part of the backend, behind a small interface, so a real one could replace it. Each push to GitHub runs all the tests, and Render deploys only if they pass.

| Part     | Tools                                                |
|----------|------------------------------------------------------|
| Frontend | React (JavaScript), Vite, Tailwind CSS, React Router |
| Backend  | Python, FastAPI, SQLAlchemy, Alembic                 |
| Database | PostgreSQL (Docker on your computer, Neon online)    |
| Tests    | pytest, Vitest, GitHub Actions                       |
| Hosting  | Render and Neon, free plans                          |

## Main technical decisions

| Decision | Why |
|---|---|
| **The backend works out every price.** The frontend never sends one. | A buyer can change anything their browser sends. |
| **Money is stored as whole paise** (₹800 = `80000`). | Decimals can round wrongly. Whole numbers can't. |
| **Placing an order locks the deal's row.** | Two people can't both get the last item, even at the same moment. |
| **Deals close when someone visits, not from a background job.** | The free server sleeps, so a timed job might never run. The lock makes sure each deal closes once. |
| **People joined and items left are counted from the orders.** No total is saved. | A saved total can drift from the real orders. |
| **Payment results are signed, and repeats change nothing.** | The browser carries the result, so it can't be trusted. It may also arrive twice. |
| **A refund is saved first and sent second, once per payment.** | If sending fails, a later request tries again without paying twice. |
| **Each deal keeps its own copy of the product's details.** | Editing a product must never change an old deal or order. |

### How a deal closes

There is no background job, because the free server sleeps when nobody visits. Instead, the first request after the timer ends closes the deal: opening the deal list, a deal, My Orders, checkout or a payment.

- **Exactly once:** the backend locks the deal's row and checks that it's still open. Visitors who arrive at the same moment wait for the lock, then find it already closed.
- **All or nothing:** the result, the refunds and the new round are saved in one database transaction. The result never changes afterwards.
- **Late buyers:** unpaid orders expire when the deal closes. A payment that arrives after the timer ends is refunded in full.
- **Failed refunds:** a refund is saved first and sent second. If sending fails, it stays pending and later requests try again. Each refund always uses the same key, so the provider can tell a retry from a new refund and doesn't pay twice.

### How the simulated payments work

After checkout, a test payment page offers two buttons: **Pay successfully** and **Fail payment**. Behind them, the backend treats the pretend provider the way it would treat a real one:

- The provider **signs** each result (HMAC-SHA256). The backend checks the signature and the amount before marking an order paid.
- The same result sent twice counts **once**.
- After a failed payment the buyer can try again. Every failed attempt is recorded, but it never changes a paid order.
- If a payment arrives after the 15 minutes are up, it still counts if an item is left and the deal is open. Otherwise it's **refunded in full**. Refunds are simulated too.
- The provider sits behind a small interface (`backend\app\providers\base.py`), so a real one could be added without changing the order code.

### The admin page

Admins get an **Admin** link in the header. It opens `/admin`, where they can:

- list, add and edit **products**
- see open and closed **deals**, and create one for a product that has no open deal
- see the **orders** in a deal, and mark paid ones packed, shipped, then delivered. Buyers see this in My Orders.

The backend checks the role on every admin request: **401** if nobody is logged in, **403** if they aren't an admin. It also enforces these rules:

- A deal ends in the future, at most a year away.
- A larger group always pays less, and every group price is below the normal price.
- A product has only one open deal.
- Editing a product changes only its next deal. Each deal keeps its own copy of the name, category, image and normal price.
- After the first order, a deal's prices, stock and end time can't be changed, even if that order was never paid. Closed deals are read-only.
- Orders can be delivered only after the deal closes successfully, one step at a time.
- Admins can't mark orders paid, edit amounts or delete orders: the API has no route for it.

## Run it on your computer

### Set up (Windows)

You only need to do this once.

#### Requirements

- [Git](https://git-scm.com/)
- [Python](https://www.python.org/) 3.12 or newer
- [Node.js](https://nodejs.org/) 22 or newer
- [Docker Desktop](https://www.docker.com/products/docker-desktop/), running

#### Steps

Run these in PowerShell.

1. Get the code:

   ```powershell
   git clone https://github.com/Tanmay1412/Tolikart.git tolikart
   cd tolikart
   ```

2. Create the backend settings file, then open `backend\.env` and choose your own database password:

   ```powershell
   copy backend\.env.example backend\.env
   ```

   For `PAYMENT_SIGNING_SECRET`, use the long random value this prints:

   ```powershell
   python -c "import secrets; print(secrets.token_hex(32))"
   ```

   `.env` holds secrets and is never committed.

3. Start the database:

   ```powershell
   docker compose up -d
   ```

4. Set up the backend and add the sample deals:

   ```powershell
   cd backend
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   python -m app.seed
   cd ..
   ```

5. Set up the frontend:

   ```powershell
   cd frontend
   npm install
   cd ..
   ```

If PowerShell says that running scripts is disabled, allow scripts for your user once, then try again:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

### Start the app

From the project folder:

```powershell
.\start-dev.ps1
```

This starts the database, then opens two windows: one for the backend (http://127.0.0.1:8000) and one for the frontend. When both are ready, open **http://localhost:5173**.

While developing, the frontend sends every `/api/...` request to the backend (see the proxy in `frontend\vite.config.js`).

To stop everything, press **Ctrl+C** in both windows, then run:

```powershell
docker compose stop
```

#### Reset the sample deals

You don't need this to keep deals open: when one ends, a new round starts by itself. To give all 8 open deals fresh end times on your own computer, run this while the database is running:

```powershell
.\reset-deals.ps1
```

This also resets the open deals' starting numbers, stock and price levels. Orders are kept, so paid orders still count as people joined. A deal whose timer has already ended is closed instead of reopened. Closed deals and deals with any order are never changed.

#### Refresh the live deals

The live site uses its own database on Neon. It doesn't need regular refreshes, because ended deals get a new round by themselves. Do this only to reset the open deals to their sample values:

1. In the Neon dashboard, open the project, click **Connect** and copy the connection string. It contains the password, so never commit or share it.
2. From the project folder, run these one at a time in PowerShell. Paste the connection string when asked:

   ```powershell
   $env:DATABASE_URL = Read-Host "Neon connection string"
   .\reset-deals.ps1
   Remove-Item Env:DATABASE_URL
   ```

The last command matters: without it, that PowerShell window keeps using the live database. Docker isn't needed for this.

#### Make someone an admin

New accounts are never admins. Sign up on the website first, then run this with that account's email while the database is running:

```powershell
cd backend
.\venv\Scripts\python.exe -m app.make_admin you@example.com
cd ..
```

For an account on the **live site**, sign up there first. Then run these one at a time, and paste the Neon connection string when asked:

```powershell
$env:DATABASE_URL = Read-Host "Neon connection string"
cd backend
.\venv\Scripts\python.exe -m app.make_admin you@example.com
cd ..
Remove-Item Env:DATABASE_URL
```

#### Change the database tables

The tables are updated by [Alembic](https://alembic.sqlalchemy.org/) migrations. They run every time the backend starts, on the live site too, and existing data is kept. If a migration fails, nothing is changed and the backend doesn't start.

After changing `backend\app\models.py`, create a migration while the database is running, then check the new file in `backend\migrations\versions` before committing it:

```powershell
cd backend
.\venv\Scripts\Activate.ps1
alembic revision --autogenerate -m "what changed"
cd ..
```

## Tests

GitHub Actions runs everything below on each push and pull request, with its own PostgreSQL database and no secrets. The badge at the top shows the latest result.

- **Backend (202 tests):** prices at the exact group sizes (9, 10, 49 and 50), stock, refunds, payments, admin rules and migrations. Some send several requests at the same moment, to check the locks on a real PostgreSQL database.
- **Frontend (85 tests):** the helper functions and the API calls.

The backend tests need the database to be running. They use separate databases whose names end in `_test`, so they never touch your development data.

```powershell
cd backend
.\venv\Scripts\Activate.ps1
python -m pytest
cd ..
```

To test the frontend, check it for mistakes and make sure it builds:

```powershell
cd frontend
npm test
npm run lint
npm run build
cd ..
```

## Limits

- **Payments and refunds are simulated.** No bank or payment company is connected, and no page asks for card or UPI details. A real provider would also send results straight to the server (webhooks), charge fees and take days to refund.
- **The data is sample data.** The products are made up, with free-to-use photos ([credits](docs/CREDITS.md)), and each sample deal starts with a made-up number of people. Real paid orders are added on top.
- **The first load is slow.** Render's free server sleeps when it isn't used and takes up to a minute to wake.
- **A deal closes at the first visit after its timer ends**, so its refunds can go out later than the end time.
- **No emails are sent.** Buyers see their result in My Orders. There's also no email check at sign-up and no password reset.
- **The pages have no automated browser tests.** The frontend tests cover only the helper functions and the API calls.

## Project structure

```text
tolikart/
├── .github/workflows/      # Runs every test on GitHub
├── backend/
│   ├── app/
│   │   ├── main.py        # API endpoints (/api/health, /api/deals, /api/deals/{id})
│   │   ├── auth.py        # Sign up, login and logout (/api/auth/...)
│   │   ├── orders.py      # Placing an order and My Orders (/api/orders)
│   │   ├── payments.py    # Paying for an order (/api/orders/{id}/payment, /api/payments/confirm)
│   │   ├── providers/     # The payment provider interface and the simulated provider
│   │   ├── simulated_payments.py  # The buttons on the test payment page
│   │   ├── admin.py       # The admin API (/api/admin/...)
│   │   ├── closing.py     # Closing a deal when its timer has ended, and opening the next round
│   │   ├── refunds.py     # Sending money back, once per payment
│   │   ├── pricing.py     # What a buyer pays to join, and the group price
│   │   ├── security.py    # Password hashing and login tokens
│   │   ├── make_admin.py  # Makes a user an admin
│   │   ├── models.py      # Database tables: User, LoginSession, Product, Deal, PriceLevel, Order, Payment, FailedPayment, Refund
│   │   ├── migrate.py     # Updates the tables when the backend starts
│   │   ├── schemas.py     # The JSON shape the API sends
│   │   ├── database.py    # Database connection
│   │   ├── config.py      # Reads settings from backend\.env
│   │   └── seed.py        # Adds the 24 sample deals
│   ├── migrations/        # Every change made to the tables, in order
│   ├── tests/             # pytest tests
│   ├── requirements.txt
│   └── .env.example       # Copy to .env
├── frontend/
│   ├── public/            # Product photos and fonts
│   ├── src/
│   │   ├── api/           # Functions that call the backend
│   │   ├── components/    # Reusable pieces of the page
│   │   ├── hooks/         # Shared page logic (loading deals)
│   │   ├── pages/         # Home, categories, search, deal page, checkout, payment, My Orders, login, sign up and admin
│   │   ├── utils/         # Small helper functions
│   │   ├── App.jsx        # Page routes
│   │   └── main.jsx       # Entry point
│   └── vite.config.js
├── docs/                  # Screenshots, photo credits, the demo script and my learning log
├── docker-compose.yml     # The PostgreSQL database
├── start-dev.ps1          # Starts the database, backend and frontend
├── reset-deals.ps1        # Gives the sample deals fresh timers
└── render.yaml            # How Render builds and runs the live site
```

## Demo

[docs/DEMO-SCRIPT.md](docs/DEMO-SCRIPT.md) is a 2-minute tour of the store.

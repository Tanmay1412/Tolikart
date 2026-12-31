# Tolikart

Tolikart is a group-buying store. Each deal has a **timer**, **limited stock** and **price levels**: the more people who buy before the timer ends, the lower the price for everyone.

**Live demo:** https://tolikart.onrender.com (the first load may take about a minute on the free plan)

> **Status:** work in progress. Browsing deals, sign up, login, checkout, simulated payments, My Orders, closing deals with their refunds, and the admin page all work. GitHub Actions, screenshots and a demo are coming next.

> **Demo store: starting numbers are sample data.** Each deal starts with a made-up number of people, so the store doesn't look empty. Every real paid order adds one to it.

## How group pricing works

Example deal: the first group price is ₹800, and it drops to ₹600 at 50 buyers.

1. A buyer pays the **first group price** (₹800) plus a fixed ₹49 for shipping when they join.
2. When the timer ends, the **people joined** number on the site decides the result:

   | People joined | Outcome                                                      |
   |---------------|--------------------------------------------------------------|
   | fewer than 10 | The deal is cancelled and everyone gets a full refund, including shipping |
   | 10–49        | The final price stays ₹800, no refund                         |
   | 50 or more   | The final price drops to ₹600, and each buyer gets ₹200 back  |

3. The product then gets a **new round**: a new deal that lasts 3 to 14 days. The old deal's page keeps showing its final result.

Rules:

- One person can join a deal **once**, for **one item**.
- **Only paid orders count** towards the group size. Pending or failed payments don't.
- **People joined** on the site = the deal's sample starting number + its paid orders. The orders are counted each time instead of saving a total, so the number can't drift. An open deal page refreshes it every 10 seconds.
- Prices are calculated **on the backend only**. The frontend just shows them.
- An unpaid order holds one item for **15 minutes**, then the item goes back into stock.
- Money is stored as whole **paise** (₹800 = `80000`), never as decimals.

## How a deal closes

There is no background job, because the free server sleeps when nobody visits. Instead, the first request after the timer ends closes the deal: opening the deal list, a deal, My Orders, checkout or a payment.

- **Exactly once:** the backend locks the deal's row and checks that it's still open. Visitors who arrive at the same moment wait for the lock, then find it already closed.
- **All or nothing:** the result, the refunds and the new round are saved in one database transaction. The result never changes afterwards.
- **Late buyers:** unpaid orders expire when the deal closes. A payment that arrives after the timer ends is refunded in full.
- **Failed refunds:** a refund is saved first and sent second. If sending fails, it stays pending and later requests try again. Each refund always uses the same key, so the provider can tell a retry from a new refund and doesn't pay twice.

## The admin page

Admins get an **Admin** link in the header. It opens `/admin`, where they can:

- list, add and edit **products**
- see open and closed **deals**, and create one for a product that has no open deal
- see the **orders** in a deal, and mark paid ones packed, shipped, then delivered. Buyers see this in My Orders.

The backend checks the role on every admin request: **401** if nobody is logged in, **403** if they aren't an admin. It also enforces these rules:

- A deal ends in the future, at most a year away.
- A larger group always pays less, and every group price is below the normal price.
- A product has only one open deal.
- After the first order, a deal's prices, stock and end time can't be changed, even if that order was never paid. Closed deals are read-only.
- Orders can be delivered only after the deal closes successfully, one step at a time.
- Admins can't mark orders paid, edit amounts or delete orders: the API has no route for it.

## Payments are simulated

**No real money moves in this project, and it isn't connected to a bank, Razorpay or any other payment company.** Never enter card or UPI details: no page asks for them.

After checkout, a test payment page offers two buttons: **Pay successfully** and **Fail payment**. Behind them, the backend treats the pretend provider the way it would treat a real one:

- The provider **signs** each result (HMAC-SHA256). The backend checks the signature and the amount before marking an order paid.
- The same result sent twice counts **once**.
- After a failed payment the buyer can try again. Every failed attempt is recorded, but it never changes a paid order.
- If a payment arrives after the 15 minutes are up, it still counts if an item is left and the deal is open. Otherwise it's **refunded in full**. Refunds are simulated too.
- The provider sits behind a small interface (`backend\app\providers\base.py`), so a real one could be added without changing the order code.

What this doesn't show: a real provider also sends results directly to the server (webhooks), charges fees, and takes days to refund.

## Tech stack

| Part      | Tools                                                          |
|-----------|----------------------------------------------------------------|
| Frontend  | React (JavaScript), Vite, Tailwind CSS, React Router            |
| Backend   | Python, FastAPI, SQLAlchemy, Alembic, pytest                   |
| Database  | PostgreSQL 17, run with Docker Compose                         |
| Payments  | A **simulated** provider: no real money                        |

## Set up on Windows

You only need to do this once.

### Requirements

- [Git](https://git-scm.com/)
- [Python](https://www.python.org/) 3.12 or newer
- [Node.js](https://nodejs.org/) 22 or newer
- [Docker Desktop](https://www.docker.com/products/docker-desktop/), running

### Steps

Run these in PowerShell.

1. Get the code:

   ```powershell
   git clone <repository-url> tolikart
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

## Start the app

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

### Reset the sample deals

You don't need this to keep deals open: when one ends, a new round starts by itself. To give all 8 open deals fresh end times on your own computer, run this while the database is running:

```powershell
.\reset-deals.ps1
```

This also resets the open deals' starting numbers, stock and price levels. Orders are kept, so paid orders still count as people joined. A deal whose timer has already ended is closed instead of reopened. Closed deals and deals with any order are never changed.

### Refresh the live deals

The live site uses its own database on Neon. It doesn't need regular refreshes, because ended deals get a new round by themselves. Do this only to reset the open deals to their sample values:

1. In the Neon dashboard, open the project, click **Connect** and copy the connection string. It contains the password, so never commit or share it.
2. From the project folder, run these one at a time in PowerShell. Paste the connection string when asked:

   ```powershell
   $env:DATABASE_URL = Read-Host "Neon connection string"
   .\reset-deals.ps1
   Remove-Item Env:DATABASE_URL
   ```

The last command matters: without it, that PowerShell window keeps using the live database. Docker isn't needed for this.

### Make someone an admin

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

### Change the database tables

The tables are updated by [Alembic](https://alembic.sqlalchemy.org/) migrations. They run every time the backend starts, on the live site too, and existing data is kept. If a migration fails, nothing is changed and the backend doesn't start.

After changing `backend\app\models.py`, create a migration while the database is running, then check the new file in `backend\migrations\versions` before committing it:

```powershell
cd backend
.\venv\Scripts\Activate.ps1
alembic revision --autogenerate -m "what changed"
cd ..
```

## Run the tests

The backend tests need the database to be running. They use separate databases whose names end in `_test`, so they never touch your development data.

```powershell
cd backend
.\venv\Scripts\Activate.ps1
python -m pytest
```

To test the frontend, check it for mistakes and make sure it builds:

```powershell
cd frontend
npm test
npm run lint
npm run build
```

## Project structure

```text
tolikart/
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
│   │   └── seed.py        # Adds the 8 sample deals
│   ├── migrations/        # Every change made to the tables, in order
│   ├── tests/             # pytest tests
│   ├── requirements.txt
│   └── .env.example       # Copy to .env
├── frontend/
│   ├── public/images/     # Product images
│   ├── src/
│   │   ├── api/           # Functions that call the backend
│   │   ├── components/    # Reusable pieces of the page
│   │   ├── hooks/         # Shared page logic (loading a deal)
│   │   ├── pages/         # The product list, deal page, checkout, payment, My Orders, login, sign up and admin
│   │   ├── utils/         # Small helper functions
│   │   ├── App.jsx        # Page routes
│   │   └── main.jsx       # Entry point
│   └── vite.config.js
├── docker-compose.yml     # The PostgreSQL database
├── start-dev.ps1          # Starts the database, backend and frontend
└── reset-deals.ps1        # Gives the sample deals fresh timers
```

## Screenshots

_Coming soon._

<!-- Add screenshots here, for example: ![Product list](docs/screenshots/product-list.png) -->

## Live demo

**https://tolikart.onrender.com**

The first load may take about a minute: the app runs on Render's free plan, which puts the backend to sleep when nobody is using it.

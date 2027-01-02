# Learning log

One entry per working day: what was built, how it works, key files and interview practice.

---

## 29 December 2026

### What was built
- **`getGroupPrice` fix:** the group price no longer depends on the order the price levels are listed in. All 16 frontend tests pass.
- **`getDeal(id)`:** the deal page now loads a single deal from the backend. Three new tests cover it (19 in total).
- **Deployment prep:** the backend can connect to a hosted database (Neon), and `render.yaml` tells Render how to run the backend and the frontend.

### How it works

**`getGroupPrice`:** before the fix, the loop returned the *first* level the group had reached. If the levels were listed smallest group first, that was the most expensive one. Now it checks every level the group has reached and keeps the lowest price. It's like this Python:
```python
best = None
for level in price_levels:
    if people_joined >= level["people"] and (best is None or level["price"] < best):
        best = level["price"]
```

**`getDeal(id)`:** `fetch` is JavaScript's version of Python's `requests.get`, with one difference: it does **not** raise an error for 404 or 500. You have to check `response.status` / `response.ok` yourself, the way you'd call `response.raise_for_status()` in Python. The order of the checks matters:
1. **404:** return `null`, meaning "no such deal". The page then shows *Deal not found*.
2. **Any other failure:** throw an Error, and the page shows *Something went wrong*.
3. **Success:** read the JSON and convert `endsAt` from text into milliseconds.

`async`/`await` works much like Python's `async def`/`await`: the function pauses while waiting for the network without freezing the page.

The tests replace `fetch` with a fake one (`vi.stubGlobal`) that returns a chosen status, so they run without the backend, like `unittest.mock.patch` in Python.

**Deployment prep:**
- **Database address:** locally, the backend builds the database address from the `POSTGRES_*` values in `backend/.env`. On Render it gets a `DATABASE_URL` environment variable from Neon instead, which is the same code with different settings. `pool_pre_ping` checks a saved connection still works before using it, because Neon closes idle ones.
- **`render.yaml`:** describes two services:
  - **Backend:** the FastAPI app, run with `uvicorn`, in Singapore.
  - **Frontend:** the built React files. A *rewrite* sends `/api/...` to the backend, the same job the Vite proxy does in development, so the frontend code doesn't change and no CORS setup is needed.

### Key files
- [`frontend/src/utils/getGroupPrice.js`](../frontend/src/utils/getGroupPrice.js)
- [`frontend/src/api/deals.js`](../frontend/src/api/deals.js) and [`deals.test.js`](../frontend/src/api/deals.test.js)
- [`backend/app/config.py`](../backend/app/config.py), [`backend/app/database.py`](../backend/app/database.py)
- [`render.yaml`](../render.yaml)

### Interview questions
1. **Why does `getDeal` check for 404 before checking `response.ok`?**
   A 404 is also "not ok". If `!response.ok` came first, a missing deal would throw an error instead of returning `null`, and the user would see "Something went wrong" instead of "Deal not found".
2. **How do you unit-test a function that calls an API without running the server?**
   Replace `fetch` with a mock that returns a chosen status and body, then test each case: success, 404 and server error. That makes the tests fast and reliable.
3. **How does the same backend code run locally and in production?**
   Configuration comes from environment variables, not code. Locally it builds the address from `.env`; on Render a `DATABASE_URL` secret points it at Neon. No secrets are in the repository.

### Next
Deploy: create the Neon and Render accounts, load the sample deals into Neon, apply the Render Blueprint, then send Claude the two `.onrender.com` addresses.

---

## 31 December 2026

### What was built
- **Checkout and orders (step 3A):** a checkout page, a My Orders page, and stock for each deal. An unpaid order holds one item for 15 minutes.
- **Database migrations:** Alembic now updates the tables, on the live site too, without losing data.
- **Simulated payments (step 3B):** a test payment page with signed results, checked on the backend, and refunds that can't be sent twice. No real money moves.
- **"Fail payment" fix:** a failed payment now has its own screen with a Try again button, and each failed attempt is recorded.

### How it works

**The last item:** two buyers might order at the same moment. If both check the stock first and save second, both see "1 left" and both get it. So the backend locks the deal's row before counting:
```python
deal = db.get(Deal, data.deal_id, with_for_update=True)
```
The second buyer waits at this line until the first order is saved, then counts again and sees "sold out". It's like `threading.Lock()` in Python, except the database holds the lock, so it also works across several servers.

**Stock that frees itself:** nothing runs after 15 minutes. "Items left" is worked out each time someone asks: the total, minus paid orders, minus unpaid orders whose time isn't up. An old unpaid order simply stops being counted. That suits a free server that goes to sleep.

**Migrations:** `create_all` only creates missing tables. It never adds a column to a table that already exists. A migration is a small numbered script for one change, and the database remembers which ones it has already had, a bit like Git commits for tables.

**Signed payments:** the browser carries the payment result to our backend, and anyone can change what their browser sends. So the provider adds a signature made from the result and a secret:
```python
hmac.new(secret, message, hashlib.sha256).hexdigest()
```
Change even one character of the result and the signature no longer matches. Without the secret, nobody can make a new one.

**Counting once:** the same result can arrive twice, for example after a double click. The backend takes the lock, looks at whether the payment is already marked paid, and stops if it is. Doing something twice with the same effect as once is called being *idempotent*.

**The "Fail payment" bug:** the payment failed correctly, but the page only added one small line of text, and a second click showed the same line again. In React the screen is worked out from state, so the fix was to keep the failed order in state (`failedOrder`) and return a different screen when it's set. It's like a Python function with an early `return`.

### Key files
- [`backend/app/orders.py`](../backend/app/orders.py): placing an order, stock and the lock
- [`backend/app/payments.py`](../backend/app/payments.py) and [`refunds.py`](../backend/app/refunds.py)
- [`backend/app/providers/`](../backend/app/providers/): the provider interface and the simulated provider
- [`backend/migrations/versions/`](../backend/migrations/versions/)
- [`backend/tests/test_payments.py`](../backend/tests/test_payments.py) and [`test_orders.py`](../backend/tests/test_orders.py)
- [`frontend/src/pages/PaymentPage.jsx`](../frontend/src/pages/PaymentPage.jsx)

### Interview questions
1. **How do you stop two people from buying the last item?**
   Lock the deal's row with `SELECT ... FOR UPDATE`, then check the stock and save the order in the same transaction. The second request waits, then sees the updated count. A test runs two real requests at once on PostgreSQL, and it fails if the lock is removed.
2. **Why does the backend check a signature instead of trusting the browser?**
   The buyer controls the browser and could send "paid" without paying. Only the provider and the backend know the secret, so only the provider can make a valid signature.
3. **What does idempotent mean, and where did you need it?**
   Repeating an action has the same effect as doing it once. A payment confirmation can arrive twice, so the second one changes nothing. A refund is sent with a fixed key and is limited to one per payment by a unique constraint.

### Next
Step 4: count paid orders as "people joined", instead of the sample numbers.

---

## 2 January 2027

### What was built
- **Marketplace design:** a navbar with search, a phone bar at the bottom, and new home, category and search pages.
- **24 products with real photos:** 16 new ones were added through a migration. Every photo is free to use and edit, and credited in `docs/CREDITS.md`.
- **New price rule:** buyers pay the group price shown on the site, not always the first price. If it drops later, they get the difference back.
- **Renamed product:** the speaker is now "Walnut Bookshelf Speaker", also through a migration.
- **Live:** merged into `main` and deployed. Existing orders and payments stayed exactly the same.

### How it works

**One price everywhere:** the card, the deal page, the checkout and the charge all use one backend function:
```python
def join_price(deal, people):
    price = group_price(deal, people)
    return first_group_price(deal) if price is None else price
```
When the order is placed, the price is worked out again while the deal's row is locked. The price the browser shows is never trusted.

**Why old orders are safe:** each order saves the price it was charged. At closing, the refund is *that order's price minus the final price*. An old order charged ₹800 gets ₹200 back if the deal ends at ₹600, and an order charged ₹600 gets nothing. Changing the rule for new orders can't change the old ones.

**Changing live data with a migration:** the rename is a small script that runs once, when the backend starts. It changes only the product and its open deal. Closed deals keep the old name, because they're a record of what was sold.

**Picking the featured deal:** the home page shows the deal that needs the fewest people to reach its next price. JavaScript and Python sort in a similar way:
```js
deals.toSorted((a, b) => peopleNeeded(a) - peopleNeeded(b) || a.endsAt - b.endsAt)[0]
```
```python
min(deals, key=lambda d: (people_needed(d), d.ends_at))
```
JavaScript compares two items at a time, and `||` moves on to the end time when the first answer is 0 (a tie). Python compares the tuples in order.

**The console errors:** asking "who is logged in?" used to answer 401 for every visitor without an account, and the browser shows that as an error. Being logged out is normal, so it now answers `null`. Private pages still answer 401.

### Key files
- [`backend/app/pricing.py`](../backend/app/pricing.py): `join_price`
- [`backend/app/closing.py`](../backend/app/closing.py): the final price and the refunds
- [`0008_marketplace_products.py`](../backend/migrations/versions/0008_marketplace_products.py) and [`0009_walnut_bookshelf_speaker.py`](../backend/migrations/versions/0009_walnut_bookshelf_speaker.py)
- [`frontend/src/utils/dealInfo.js`](../frontend/src/utils/dealInfo.js): the featured deal and "Ending soon"
- [`frontend/src/pages/HomePage.jsx`](../frontend/src/pages/HomePage.jsx), [`CategoryPage.jsx`](../frontend/src/pages/CategoryPage.jsx) and [`SearchPage.jsx`](../frontend/src/pages/SearchPage.jsx)

### Interview questions
1. **You changed the price rule while paid orders already existed. How did you keep them correct?**
   Each order stores the price it was charged, and the refund is worked out from that saved price. Tests cover orders from the old rule in a deal that is cancelled, stays at the first price, or drops.
2. **Why calculate the price again when the order is placed, if the page already shows it?**
   The browser can't be trusted, and the group may have grown since the page loaded. The backend works it out again while it holds the lock on the deal, so the count can't change halfway.
3. **Why use a migration to change data on the live site, instead of editing it by hand?**
   It's saved in Git, tested first, and runs once on every database in the same order. Nobody needs the live password, and the local and live sites end up the same.

### Next
Marketplace step 2: the Cart, Profile and Seller pages.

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

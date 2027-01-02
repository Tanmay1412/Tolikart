# 2-minute demo script

Record it on your own computer, not on the live site. That way nothing is slow to wake up, and no test orders end up online.

Use made-up names, emails and addresses only. Close other tabs and turn off notifications before you record.

## Before you record (about 15 minutes)

You need one finished deal with a refund, so the video can show one. This makes it.

1. Start everything from the project folder in PowerShell, then open http://localhost:5173:

   ```powershell
   .\start-dev.ps1
   .\reset-deals.ps1
   ```

2. Sign up as **Store Admin** (`admin@example.com`), then make that account an admin and refresh the page:

   ```powershell
   cd backend
   .\venv\Scripts\python.exe -m app.make_admin admin@example.com
   cd ..
   ```

3. In **Admin → Products**, add a product: **Demo Lamp**, category **Home and kitchen**, normal price **999**, image `/images/lamp.webp`.
4. In **Admin → Deals**, create a deal for it that ends in **10 minutes**. Use two price levels: **1** person for **₹800**, and **2** people for **₹600**.
5. Open a private window. Sign up as **Ravi Kumar** (`ravi@example.com`), join the Demo Lamp deal and press **Pay successfully**. Log out.
6. In the same private window, do the same as **Asha Rao** (`asha@example.com`). Stay logged in.
7. Wait until the deal has ended, then open **My orders** as Asha. It should show a **₹200** refund.

Ready to record:

- **Window 1** (private, Asha): the store's home page
- **Window 2** (normal, Store Admin): the admin page
- **Tab 3**: the project's GitHub page, at the top of the README

## The demo

| Time | Show | Say |
|---|---|---|
| **0:00** | Window 1: the store. Scroll a little. | "This is Tolikart, a group-buying store I built with React, FastAPI and PostgreSQL. The more people who join a deal, the less everyone pays. It's a demo, so the products are samples and payments are simulated." |
| **0:15** | Open **Wireless Earbuds**. Point at the timer, the people joined and the two prices. | "Each deal has a timer, limited stock and price levels. I pay the group price shown today. If enough people join before the timer ends, the price drops and I get the difference back. With fewer than ten, the deal is cancelled and I get a full refund." |
| **0:35** | Press **Join deal**. Fill in the made-up address. Press **Continue to payment**. | "At checkout, the backend works out the price. The browser never sends one. My item is now held for fifteen minutes." |
| **0:50** | Press **Fail payment**, then **Try again**, then **Pay successfully**. | "This page stands in for a real payment company. If a payment fails, I can try again. Each result is signed, and the backend checks the signature before it marks the order as paid." |
| **1:05** | **My orders**. Scroll to **Demo Lamp**. | "This deal has already ended. I paid eight hundred rupees plus shipping, the group reached the six hundred rupee price, and two hundred came back to me. Each refund is sent only once, even if many people open the site at the same moment." |
| **1:25** | Window 2: **Admin → Deals**. Open the closed Demo Lamp deal. Press **Mark as packed** on Asha's order. | "Admins manage products and deals here, and move paid orders through delivery. Once a deal has an order, its prices can't be changed. And editing a product never changes its old deals." |
| **1:42** | Tab 3: GitHub. Point at the green **Tests** badge. | "Every push runs the tests on GitHub with a real PostgreSQL database, including buyers who order at the same moment. The site only updates if they all pass." |
| **1:54** | Stay on the README, on the live link. | "The live link is in the README. Thanks for watching." |

## If you run over time

- Fill in the address before you start recording, and skip **Fail payment**.
- Fill in forms quickly and talk over them.

## Afterwards

Press **Ctrl+C** in both server windows, then run `docker compose stop`.

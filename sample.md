# VoiceDB — Demo Questions (Seeded DB)

1. *"What is our total paid revenue, and how many orders are still pending?"*
2. *"Which products have stock under 10?"*
3. *"Show me total sales by country."*
4. *"Show me all pending orders over 200 dollars."*
5. *"Delete all refunded orders."* *(First in **Read-Only** mode, then in **Read + Write** mode)*
6. *"Download the total sales by country report as a CSV file."*

---

# Full Real-World Sales & High-Scale Stress Test (Empty DB)

Start with an **empty PostgreSQL database** and read these commands out loud to test real-world **Sales / E-Commerce / Ops** workflows and high-scale stress tests.

---

## Phase 1: Setup & Schema (Empty DB → Linked Sales Tables)
1. Connect your empty PostgreSQL URL and click **Start**.
2. Toggle **Read-Only** → **Read + Write** (green).
3. Say:
   > *"Create a customers table with id, name, email, country, and signup_date."*
4. Say:
   > *"Create a products table with id, name, category, price, and stock."*
5. Say:
   > *"Create an orders table with id, customer_id linked to customers, product_id linked to products, quantity, total_amount, status, and created_at."*
   - **Check:** All 3 tables appear in the **Schema Visualizer** with green foreign-key arrows.

---

## Phase 2: High-Scale Data Generation (Stress Test)
6. Say:
   > *"Add 10 realistic products across Electronics, Clothing, and Home."*
   - **Check:** **Data** tab opens **immediately** with all 10 inserted rows (`RETURNING *`).
7. Say:
   > *"Add 30 random customers from USA, UK, India, and Germany."*
   - **Check:** Pagination (`Page 1 of 2`) appears cleanly.
8. Say:
   > *"Add 50 random orders linking those customers and products with statuses like paid, pending, and refunded."*
   - **Check:** High-volume insert completes without timeout; Julia summarizes concisely.

---

## Phase 3: Real-World Business & Sales Questions
9. **Revenue Summary:**
   > *"What is the total revenue from paid orders?"*
10. **Top Customers (Multi-table JOIN):**
    > *"Show me the top 5 customers who spent the most money."*
    - **Check:** Data tab updates immediately; Julia only speaks the top 3 + *"and 2 more"*.
11. **Inventory Alert:**
    > *"Which products have stock less than 20?"*
12. **Country Breakdown:**
    > *"How many orders and total sales do we have by country?"*
13. **Pending Orders:**
    > *"Show me all pending orders."*

---

## Phase 4: Live Updates & Ops Workflows
14. **Price / Stock Update:**
    > *"Increase the stock of all Electronics products by 15."*
    - **Check:** Data tab immediately shows the updated product rows.
15. **Order Status Update:**
    > *"Mark all pending orders over 200 dollars as paid."*

---

## Phase 5: Controls, Export & Stress Checks
16. **Tab Stability:** Switch to **Schema** while viewing **Data** → stays on **Schema** (no glitch).
17. **Latency Check:** Verify the green **Latency** badge updates after each response.
18. **Mic & Audio Mute:** Mute mic, speak (ignored), unmute; mute speaker, ask a question (UI updates silently), unmute.
19. **CSV Export (Button + Voice):**
    - Click **Export CSV** on the **Data** tab.
    - Say: *"Download the top customers report as a CSV file."*

---

## Phase 6: Safety & Linked-Table (FK) Stress Test
20. **Read-Only Guardrail:** Switch back to **Read-Only** and say:
    > *"Delete all refunded orders."*
    - **Check:** Blocked safely.
21. **Human Approval (Cancel):** Switch to **Read + Write** and say:
    > *"Delete all refunded orders."*
    - **Check:** Approval modal appears with preview rows. Click **Cancel** → nothing deleted.
22. **Linked-Table Cascade Delete:** Say:
    > *"Delete the products table."*
    - **Check:** Approval modal warns about the linked `orders` table (`CASCADE`). Click **Approve & Delete** → deletes cleanly with zero race-condition timeouts.
23. Click **End** (red button) → session closes cleanly.

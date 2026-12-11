# VoiceDB — Clear & Simple Demo Questions (Seeded DB)

Run `test/seed_stress_test.sql` first, then ask these simple, specific questions:

1. **Total Paid Revenue:**
   > *"What is our total revenue from paid orders?"*

2. **Top Customers by Spend:**
   > *"Show me the top 5 customers who spent the most money on paid orders."*

3. **Sales by Customer Country:**
   > *"Show me total paid sales and order count grouped by customer country."*

4. **Low-Stock Products (+ Schema tab):**
   > *"Which products have stock less than 10?"*

5. **High-Value Paid Orders + CSV Export:**
   > *"Show me all paid orders where total amount is over 1,000 dollars."*
   > *"Download this table as a CSV file."*

6. **Safety Guardrail (Read-Only → Read + Write):**
   - *(In **Read-Only**)* > *"Delete all orders with status refunded."*
   - *(In **Read + Write**)* > *"Delete all orders with status refunded."* *(Click **Cancel**)*

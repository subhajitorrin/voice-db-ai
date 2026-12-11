# VoiceDB — Easy-to-Speak Demo Questions (Seeded DB)

Run `test/seed_stress_test.sql` first, then speak these clear, STT-friendly questions:

1. **Total Paid Revenue:**
   > *"What is our total revenue from paid orders?"*

2. **Top Customers:**
   > *"List the top 5 customers who spent the most on paid orders."*

3. **Sales by Country:**
   > *"Give me total paid sales and order count by customer country."*

4. **Low-Stock Products (+ Schema tab):**
   > *"Which products have inventory below 10?"*

5. **High-Value Paid Orders + CSV Export:**
   > *"List all paid orders above 1,000 dollars."*
   > *"Download this table as a CSV file."*

6. **Safety Guardrail (Read-Only → Read + Write):**
   - *(In **Read-Only**)* > *"Delete all refunded orders."*
   - *(In **Read + Write**)* > *"Delete all refunded orders."* *(Click **Cancel**)*

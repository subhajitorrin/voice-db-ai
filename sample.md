# VoiceDB — Complete From-Scratch Test & Demo Script (Empty DB)

Start with a **completely empty PostgreSQL database** and read these simple voice commands out loud to test every feature, edge case, and high-load scenario.

---

## Step 1: Connect & Check Empty DB
1. Paste your empty PostgreSQL URL and click **Connect & Launch**.
2. Check the **Schema** panel on the right → it should show *"No schema loaded"* or 0 tables.
3. Click **Start** (voice button) and say:
   > *"What tables do I have in my database?"*
   - **Expected:** Julia says there are no tables yet.

---

## Step 2: Test Read-Only Protection (Before Switching)
4. Keep **Read-Only** ON and say:
   > *"Create a students table with id, name, and email."*
   - **Expected:** Blocked safely. Julia explains Read-Only mode is enabled.

---

## Step 3: Enable Read + Write & Create Linked Tables
5. Click **Read-Only** → it turns green (**Read + Write**).
6. Say:
   > *"Create a subjects table with id, name, and credits."*
7. Say:
   > *"Create a students table with id, name, email, and subject_id linked to the subjects table."*
   - **Expected:** Both tables appear in the **Schema Visualizer** on the right with a green arrow connecting `students` → `subjects`.

---

## Step 4: Insert & Update Data (Live Table + `RETURNING *`)
8. Say:
   > *"Add 5 subjects: Math, Physics, Chemistry, Biology, and History with 4 credits each."*
   - **Expected:** The **Data** tab opens **immediately** (before Julia finishes speaking) showing all 5 inserted rows.
9. Say:
   > *"Update the credits of Math to 5."*
   - **Expected:** Data tab updates immediately showing Math with `credits = 5`.

---

## Step 5: High-Load & Scalability Test (Pagination + Top-3 Voice Summary)
10. Say:
    > *"Add 25 random students linked to different subjects."*
    - **Expected:** All 25 rows insert cleanly in one batch.
11. Say:
    > *"Show me all students."*
    - **Expected:**
      - **Data** tab shows **Page 1 of 2** (15 rows per page) with **Previous / Next** buttons.
      - Julia **only reads the top 3** students out loud and says *"and 22 more"* (never reads all 25).
      - Green **Latency** badge appears below **Read + Write**.

---

## Step 6: Mic Mute, Audio Mute & Tab Switching
12. Click **Schema** while viewing **Data** → verify it stays on **Schema** (no glitch).
13. Click **Mic Mute** (red) and speak → Julia ignores you. Unmute to continue.
14. Click **Agent Audio Mute** (speaker icon) → Julia's voice is muted while the UI still updates. Unmute.

---

## Step 7: CSV Export (Button + Voice)
15. Switch to **Data** tab → **Export CSV** button appears. Click it to download `.csv`.
16. Say:
    > *"Download this result as a CSV file."*
    - **Expected:** Browser automatically downloads the `.csv` file.

---

## Step 8: Destructive Actions & Linked Table (FK) Approval
17. Say:
    > *"Delete the student with id 1."*
    - **Expected:** Approval popup appears. Click **Cancel** → nothing is deleted.
18. Say:
    > *"Delete the subjects table."*
    - **Expected:** Approval popup warns about the linked `students` table (`CASCADE`). Click **Approve & Delete** → deletes cleanly with no timeout or race condition.

---

## Step 9: Clean End
19. Click **End** (red button) → session closes cleanly (`Julia · Off`).

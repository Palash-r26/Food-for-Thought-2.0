# Requirements

Source of truth: `hackathon_food_platform_ideas.pdf` ("Smart & Sustainable Food Platform"). Wording is preserved. Where the PDF gives no value, it is listed under **Open items**; nothing is invented.

## R1. Split the Bill: Group Ordering
- R1.1 Friends add their own dishes to **one shared cart**.
- R1.2 The cart is for **the same restaurant**.
- R1.3 Delivery goes to **one common address**.
- R1.4 At checkout the group chooses one of two payment methods:
  - R1.4a **Option A, Pay What You Ordered:** each person pays for the items they selected (example: P1 = 50, P2 = 150, P3 = 100).
  - R1.4b **Option B, Split Equally:** the final group bill is divided equally (example: 300 / 3 = 100 each).

## R2. Smart Meal Scheduling
- R2.1 Users schedule **breakfast, lunch and dinner** for **future dates** (example: all meals for a 5-day trip).
- R2.2 Restaurants or tiffin providers **receive the schedule in advance** and can plan ingredients and preparation.
- R2.3 Users can **change their menu up to 10 days before** the scheduled date.
- R2.4 **Cancellation fees and refunds depend on** (a) how early the user cancels and (b) whether preparation has started.

## R3. Mess & Tiffin Partner Integration
- R3.1 Local mess and tiffin businesses **register**.
- R3.2 They **upload menus**.
- R3.3 They **receive orders** from students in hostels or PGs.
- R3.4 The platform can **connect them with available delivery partners**.
- R3.5 **Verified partners receive a trust badge** after business and food-safety checks.

## R4. Sustainable Packaging: Return & Earn
- R4.1 Customers return **eligible reusable containers or approved recyclable packaging** during a later delivery.
- R4.2 The return is **verified** (for example using a QR code).
- R4.3 The customer earns **reward points or a discount on the next order**.
- R4.4 Reusable containers are **cleaned and sanitized**; recyclable materials go to **authorized recycling partners**.

## Optional extra ideas (PDF "Extra Ideas"; built only after R1 to R4)
- X1 Monthly meal subscription from a mess or tiffin provider.
- X2 Smart meal reminders: upcoming meals, menu deadlines, payments.
- X3 Restaurant demand prediction from scheduled orders, to reduce waste.
- X4 Food donation: eligible surplus to verified NGOs, following food-safety rules.

## Prototype constraints (PDF)
- P1 Working group cart and payment split demo.
- P2 Multi-day meal scheduler with the 10-day menu-change cutoff.
- P3 Tiffin partner dashboard.
- P4 QR-based packaging return and reward demo.
- P5 **Simulated payments and delivery assignments.**

## Hackathon-page requirements (not in the PDF, but required for scoring)
- H1 Prototype demonstrates problem-solution fit, a core user journey, and **Swiggy MCP usage where relevant**.
- H2 5-slide business case plus video walkthrough.
- H3 At least one primary campus research input, with its key insight.

## Open items (the PDF gives no value; need a decision)
| # | Question | Proposed default (an assumption, not from the PDF) |
|---|---|---|
| O1 | Refund and fee amounts for R2.4 | Configurable policy table. Default: cancel before the cutoff 100% refund, after the cutoff before prep 50%, after prep started 0%. |
| O2 | Reward points or discount amount for R4.3 | Configurable. Default 10 points per verified container, 1 point = Rs 1. |
| O3 | Who may add to a group cart (invite code or link)? | Invite code. |
| O4 | What does "10 days before" count from: schedule date or meal time? | Start of the scheduled meal's date. |
| O5 | Food-safety and business checks for the badge (R3.5) | Admin-reviewed checklist (FSSAI number, document upload as text field in the demo). |
| O6 | Does the schedule's menu choice lock at day -10 for **orders placed inside 10 days**? | Orders created inside 10 days are locked from creation. |

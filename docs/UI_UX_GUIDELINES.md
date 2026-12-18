# UI/UX Guidelines

**Rule 1: preserve the strong existing UI.** Repo C's home, menu, cart and shimmer components and repo A's landing, login and checkout layouts are kept and ported, not redesigned. New screens are built in the same visual language.

## Design system (Tailwind)
Verify against the running repos before locking; values below are the Swiggy-style conventions the clones follow.
- **Primary:** Swiggy orange (about `#FC8019`; repo C uses Tailwind `orange-400/500`). Keep one `brand` token in `tailwind.config.js`.
- **Neutrals:** near-black text (`#282C3F`), grey secondary (`gray-500/600`), white surfaces, light grey page background.
- **Semantic:** green for veg, success and verified badge; red for non-veg and errors; amber for warnings (cutoff nearing).
- **Typography:** a single sans family (system stack or one web font). Sizes: 12 caption, 14 body, 16 control, 20/24 headings, 32 page title. Weights 400, 500, 700.
- **Spacing and radius:** 4-pt scale; cards `rounded-xl`; buttons `rounded-lg`; shadow-sm on cards.

## Component rules
- Restaurant and vendor card: image, name, rating, cuisines, ETA; **trust badge** (green shield) when `verified`.
- Buttons: primary (orange), secondary (outline), destructive (red). Disabled state must explain why (for example "Menu locked: less than 10 days to go").
- Loading uses the shimmer pattern from repo C. Offline and error pages from C are kept.
- Money always shown through one `formatRupees(paise)` helper.
- Simulated actions are **labelled** ("Simulated payment") so judges are not misled.

## New-screen patterns
- **Group cart:** member avatars with per-person subtotal; invite code with copy button; at checkout two radio cards (Pay what you ordered / Split equally) each showing the live per-person amounts.
- **Scheduler:** a grid of dates (rows) by Breakfast/Lunch/Dinner (columns); each cell opens a menu picker; cells inside the 10-day window show a lock icon.
- **Cancel dialog:** shows days before, prep state, fee and refund **before** the user confirms.
- **Partner dashboard:** tabs for Orders, Upcoming schedule, Menu, Containers.
- **Return and Earn:** QR full-screen for the customer, camera scan for the rider, a points balance with a ledger.

## Responsive
Mobile first (the user is a student on a phone). Breakpoints: `sm 640`, `md 768`, `lg 1024`. Grids collapse to a single column; the cart becomes a bottom sheet on mobile. Minimum touch target 44 px.

## Accessibility
Text contrast of at least 4.5:1 (check orange on white for small text and use dark text on orange buttons if needed), visible focus rings, labels on all inputs, alt text on images.

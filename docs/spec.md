# Hotel software: complete plan and build guide

Dec 17, 2026

We build one self-serve SaaS platform that covers all seven modules the client asked for: restaurant
billing, reception check-in and check-out, in-room dining posted to the room, room billing, storage and
purchase, accounts, and a captain app. Any hotel can sign up, pick a plan and pay monthly. This client is
the first customer, on a setup fee plus subscription. One developer builds it with Claude Code on Claude
Max, using the open-source Kamra PMS as the blueprint for hotel logic. The first client can go live in
about 6 weeks, and self-serve signup opens to other hotels in about 8.

This is the only reference doc. It covers the requirements, the open-source code to learn from, the
architecture and design, pricing, a build plan written as Claude Code prompts, and the go-live checklist.

## Requirements

The client asked for seven modules in one product. Below is each one as we would confirm it with them,
with the features that make it "complete" for a typical Indian hotel with a restaurant.

| Module | Who uses it | Must have | Nice to have (confirm with client) |
|---|---|---|---|
| Reception: check-in and check-out | Front desk | Room board (vacant, occupied, dirty, blocked), walk-in and advance booking, guest ID capture (Aadhaar, passport, Form C for foreigners), advance payment, check-out with final bill | Online self check-in link, booking page on the hotel website, OTA sync through a channel manager |
| Room billing and adding charges | Front desk, cashier | Guest folio per room, add charges (laundry, minibar, extra bed), GST per line by tariff slab, split bill, company billing, discounts with reason, receipts and refunds | Payment links (Razorpay), bill on WhatsApp or email |
| Restaurant billing (POS) | Cashier, restaurant manager | Table map, KOT to kitchen printer, bill with GST, split and merge tables, cash, card and UPI, "post to room" for in-house guests | Kitchen display screen, Swiggy and Zomato orders |
| In-room dining and post to room | Room service, captain | Order from a room, KOT to kitchen, charge posts straight to the room folio, delivery status | Guest orders by QR code in the room |
| Captain app | Waiters and captains | Phone app to take orders at the table or room, send KOT, see table status, request bill | Works offline and syncs |
| Storage and purchase | Store keeper, purchase manager | Items and units, stock in and out, purchase orders, goods receipt, vendors, issue to kitchen or housekeeping, low-stock alerts | Recipe costing, wastage tracking |
| Accounts | Accountant, owner | Day book, cash and bank, vendor payables, company receivables, GSTR-1 export, night audit and day close, P&L | Tally export, budget vs actual |

Non-functional requirements the client named:

- Responsive on every device. Desktop for reception and accounts, tablet for the POS, phone for
  captains and the owner. One codebase, tested on small phones and large monitors.
- Animated and smooth. Subtle motion only: page transitions, a room changing colour on check-in,
  toasts. Every screen loads in under 1 second.
- Easy for admin and customers. Each role sees only its own screens; the most common job on
  each screen is one tap; untrained staff can check a guest in within 2 minutes.
- Full but minimal. All features exist, but advanced ones sit behind "More" so main screens stay
  clean.

Also needed, though the client did not say it: user roles and permissions, an activity log, daily backups,
and a printable GST invoice.

## Open-source options

We write our own code and use Kamra PMS as the blueprint. Kamra covers about 80% of the client's list
and its Apache-2.0 licence is the most permissive of the options. QloApps, the most popular repo, is a
booking website and lacks four of the seven modules. Most other repos on the hotel-management-system
topic are student projects.

| Repo | Stars | Stack | Licence | Fit for this client |
|---|---|---|---|---|
| Kamra-PMS/kamra-pms | 139 | Python (Frappe v16), React 19 staff app, MariaDB | Apache-2.0 | Best blueprint. Front desk, folios, India GST, restaurant POS, KDS, kitchen stock, cashier, night audit, AR, AP, P&L. Missing a full captain app and purchase orders. |
| Qloapps/QloApps | 14,649 | PHP 8 on PrestaShop | OSL-3.0 (rename a fork) | Booking website plus back office. No restaurant, store or accounts. |
| TelivityAI/haipdigital-druid/hoteldruid | 67 / 20 | NestJS, React 19, PostgreSQL / PHP | Apache-2.0 / AGPL-3.0 | Modern stack, but no POS, captain app or store, and no GST. / Old UI; AGPL forces sharing all code. Skip. |
| harismuneer/Restaurant-Management-System | 353 | Java (Android) | MIT | Old app; captain-app reference only. |

Stars were read from the GitHub API on 17 Dec 2026.

### QloApps compared with Kamra

| Client need | QloApps | Kamra |
|---|---|---|
| Reception check-in and check-out | Yes, in the back office | Yes, with room board and walk-in screen |
| Room billing and adding charges | Partly: extra services on an order | Yes: folios, split and company billing |
| Restaurant billing | Only the paid QloApps POS add-on ($199), shop-style, no KOT or table map | Yes: table map, KOT, kitchen display |
| In-room dining posted to room | Only through the paid POS | No (we build it either way) |
| Captain app | No | Kitchen stock and recipes; no purchase orders |
| Storage and purchase | No | AR, AP, cashier, night audit, P&L |
| Accounts | No; sales reports only | GST by slab, GSTR-1 export, Form C |
| India GST | Generic tax rules | A simpler booking page |
| Guest booking website | Yes, its main strength | — |
| Licence for SaaS | OSL-3.0: hosting a changed version means publishing our changes | Apache-2.0: our changes can stay private |

The free QloApps code has no modules for restaurant, store or accounts (checked in its modules folder).
Its guest booking site is still a good model for a direct-booking add-on later.

Why build our own instead of forking Kamra: a fork means learning Frappe, a large Python framework,
and merging every upstream release, and the trademark rules require renaming. Writing our own NestJS
and React code with Claude Code, reading Kamra's rules as the spec, gives us a codebase we fully
control. With AI help the speed gap between forking and building has mostly closed.

### Source references

Read Kamra for the rules and the screens, then write our own version. Kamra's back end is Python on
Frappe; its staff app is React 19 with Vite, Lucide icons and Socket.IO, so its screens map almost one to
one onto ours. Paths below are on the develop branch as of 17 Dec 2026. Apache-2.0 lets us copy code
if we keep the licence notice, but we copy ideas, not files, so our product stays clean.

| Client module | Kamra back-end logic | Kamra screens | Kamra data types (doctypes) | What to take from it |
|---|---|---|---|---|
| Reception: check-in, check-out | checkin.py, checkout.py, reservation_state.py, allocation.py, id_documents.py | Today.tsx, TapeChart.tsx, CheckInDialog.tsx, CheckOutDialog.tsx, RoomDrawer.tsx | reservation, stay_occupant, room, room_type, guest, room_block | Reservation states and allowed moves, walk-in in one screen, ID capture per guest |
| Room billing and adding charges | folio.py, folio_tabs.py, deposit.py, pricing.py, credit.py | FolioView.tsx, Billing.tsx, FolioTabs.tsx, BillingRulesEditor.tsx | folio, folio_charge, folio_payment, folio_ledger_entry, company_billing_rule, transaction_code, security_deposit | Charges are never edited, only reversed; split and routed bills (company pays room, guest pays bar) |
| India GST and invoices | localization/india/gst.py, aadhaar_qr.py, razorpay.py | RegistrationCard.tsx | credit_note, cancelled_invoice | GST slab by room tariff, CGST + SGST vs IGST, Aadhaar QR reading |
| Restaurant billing (POS) | pos.py, pos_prices.py, pos_refunds.py, menu_modifiers.py | POS.tsx, screens/pos/ (SettleSheet, MoveRoomBill, VoidApproval), Kitchen.tsx, MenuItems.tsx | pos_outlet, pos_order, pos_order_item, menu_item, menu_modifier_group, pos_refund | Table map, unsent items, void needs approval, "move to room bill" |
| In-room dining and post to room | guest_ordering.py, pos_interface.py | GuestOrder.tsx, GuestOrderingQr.tsx | external_pos_charge | QR ordering from the room, charge lands on the room folio |
| Captain app | pos.py (waiter functions) | OutletWaiters.tsx, PinPad.tsx, lib/offline.ts | pos_outlet_waiter, cashier_pin | Kamra has no full captain app; use its waiter PIN login and offline queue as a starting point |
| KOT printing | printing.py | KitchenPrinters.tsx, lib/thermal.ts, lib/printStation.ts | kitchen_printer, kitchen_printer_route, print_job | Route each menu category to a printer; print jobs as a queue |
| Storage and purchase | inventory.py, payables.py | Inventory.tsx, StockSummary.tsx, RecipeManager.tsx, Payables.tsx | ingredient, ingredient_stock, ingredient_ledger_entry, menu_item_ingredient, vendor, vendor_bill | Stock as a ledger, recipe costing. Purchase orders and goods receipt are not in Kamra; we design them |
| Accounts | accounting.py, ledger.py, books.py, receivables.py, night_audit.py, cashier.py | Ledgers.tsx, Receivables.tsx, EndOfDayWizard.tsx, CashierTill.tsx, AccountingExport.tsx | city_ledger_account, city_ledger_entry, cashier_session, petty_cash_voucher, night_audit_run | Night audit closes the business date; cashier shifts with opening and closing cash |
| Owner dashboard | dashboards.py, reports.py | Owner.tsx, Dashboard.tsx | daily_kpi_snapshot | Occupancy, ADR, RevPAR, daily snapshot table for fast charts |
| Roles and security | authz.py, access.py | lib/can.ts | reason_code | Permission checks on every action, a reason for every void or discount |

Also useful: the full doctype list in `kamra/kamra/doctype` (each folder has a JSON with every field), the
tests in `kamra/tests` for edge cases to copy into our own tests, and the user manual at
kamrapms.com/docs with screenshots of each screen. Try the flows on the live demo.

From QloApps take only the guest booking website, for the later direct-booking add-on:
`HotelBookingDetail.php` (availability search), `HotelRoomTypeFeaturePricing.php` (date-based pricing),
`HotelOrderRefundRules.php` (cancellation rules) and the front-end demo. OSL-3.0 means we read it but
do not copy it.

## Data model

The folio is the centre of the system: every module that sells something posts a line to a folio, and
accounts read from folios and stock ledgers. Every table carries `hotel_id` (for multi-hotel SaaS),
`created_by`, `created_at`, and money is stored in paise as integers.

| Module | Tables | Key rules |
|---|---|---|
| Setup | hotel, property_setting, user, role, user_role, tax_rate, reason_code | One hotel row per client; roles are lists of permissions like `folio.void` |
| Rooms | room_type, room, floor, rate_plan, season, room_block | Room status: vacant clean, vacant dirty, occupied, out of order |
| Reception | guest, guest_document, reservation, reservation_night (price per night), stay_occupant | Reservation status: enquiry, confirmed, checked in, checked out, cancelled, no-show; only allowed moves |
| Room billing | folio, folio_line (charge or reversal), payment, refund, billing_rule, invoice, credit_note | A posted line is never edited; a mistake is a reversal line with a reason. Invoice numbers run in a GST-compliant series per financial year. |
| Restaurant and in-room dining | outlet, dining_table, menu_category, menu_item, modifier_group, modifier, order, order_item, kot, bill, bill_payment | An order can belong to a table or a room. Settling to a room posts one folio_line per bill. |
| Captain app / Printing | waiter (user with PIN), device, offline_queue_item (client side), printer, printer_route (category to printer), print_job | Each KOT carries a client id so offline re-sends never double-print. Jobs go to a queue; the print bridge marks them printed. |
| Store and purchase | item, unit, store (main store, kitchen, bar, housekeeping), vendor, purchase_order, po_line, goods_receipt, grn_line, stock_issue, stock_ledger, recipe_line, wastage | Stock is never a stored number; it is the sum of stock_ledger rows. A sale reduces stock through recipe_line. |
| Accounts | account (chart of accounts), journal_entry, journal_line, cashier_shift, cash_movement, company_account (credit customer), vendor_bill, vendor_payment, business_day | Every folio payment, POS bill and vendor bill creates a balanced journal entry. Night audit closes the business_day. |
| Audit | activity_log | Who did what, when, the old and new values, and the reason |

## UI design

Use shadcn/ui components on Tailwind with Motion for animation, one design system for every screen,
and design phone-first for the captain app and tablet-first for the POS. "Minimal" means each screen has
one main job, one primary button and nothing on screen that the role cannot use.

### Design system and libraries

| Need | Use | Link |
|---|---|---|
| Components (buttons, dialogs, sheets, tables, forms) | shadcn/ui, copied into our repo so we own them | ui.shadcn.com, blocks |
| Styling and theme | Tailwind CSS v4, design tokens as CSS variables, light and dark | tailwindcss.com |
| Animation | Motion for React (formerly Framer Motion): layout animations, shared elements, gestures | motion.dev/docs/react |
| Icons | Lucide (also used by Kamra) | lucide.dev |
| Tables with sort, filter, paging | TanStack Table | tanstack.com/table |
| Data fetching and cache | TanStack Query | tanstack.com/query |
| Charts on the owner dashboard | shadcn charts (Recharts inside) | ui.shadcn.com/charts |
| Toasts and bottom drawers | Sonner, Vaul | sonner.emilkowal.ski, vaul.emilkowal.ski |
| Font | Inter, with tabular numbers for money columns | rsms.me/inter |
| Design files | Figma, starting from the free shadcn/ui kit | figma.com/community |

### Animation rules

- Durations 150 to 250 ms; springs for things that move (drawers, cards), fades for things that appear (toasts).
- Animate meaning, not decoration: a room tile changes colour when checked in, an item slides into the order, a KOT button shows a tick when printed.
- Shared-element transitions between a room tile and its drawer, and a table and its order, using Motion's `layoutId`.
- Respect the phone's reduce-motion setting with Motion's `useReducedMotion`.
- Never block input while animating; a cashier must be able to tap through at full speed.
- Skeleton loaders instead of spinners; every screen shows content within 1 second.

### Reference UIs to study

- Kamra's screens in its docs with screenshots and live demo: the closest feature match.
- Mobbin for real mobile app patterns (search "POS", "booking", "order").
- Dribbble: hotel management dashboard and restaurant POS for visual direction.
- Linear and Vercel dashboard for the feel of fast, quiet, keyboard-friendly admin screens.

### Screen-by-screen layouts

| Screen | Device | Layout | Main action |
|---|---|---|---|
| Login and role pick | All | Logo, email or phone, password; captains log in with a 4-digit PIN | Sign in |
| Today (reception home) | Desktop, tablet | Top: 4 counters (arrivals, departures, in-house, dues). Middle: room board grid coloured by status, grouped by floor. Right: arrivals list. | Tap a room to open its drawer |
| Room drawer | Desktop, tablet | Side sheet: guest, dates, balance, folio summary, buttons | Check in or check out |
| Check-in | Desktop, tablet | 3 steps: guest and ID (camera or Aadhaar QR), room and rate, advance payment | Confirm check-in |
| Reservation calendar | Desktop | Rooms down, dates across, drag to create or move a stay | New booking |
| Folio | Desktop, tablet | Lines table (date, item, amount, tax), totals card, payments; actions in a menu | Add charge, take payment |
| Check-out | Desktop, tablet | Bill preview, pending POS bills warning, payment, print or WhatsApp invoice | Settle and check out |
| POS | Tablet landscape | Left: table map or room list. Centre: menu grid by category. Right: current order with send KOT and bill buttons. | Send KOT |
| Settle bill | Tablet | Bottom sheet: cash, card, UPI, split, post to room | Settle |
| Kitchen display | TV or tablet | KOT cards in columns (new, cooking, ready), timer on each | Mark ready |
| Captain app | Phone | Bottom tabs: Tables, Rooms, Orders. Table tap opens menu with search and quick add. | Send KOT |
| Store | Desktop | Tabs: Items, Purchase orders, Receipts, Issues, Stock; low-stock banner | New purchase order |
| Accounts | Desktop | Day book, cash and bank, receivables, payables, GST reports, P&L | Close day (night audit) |
| Owner dashboard | Phone first, desktop | Today's revenue, occupancy, F&B sales, cash in hand, alerts; charts for 30 days | None (read only) |
| Settings | — | Hotel, rooms, rates, taxes, menu, printers, users and roles | Save |

## System architecture

The product is one multi-tenant SaaS platform: every hotel signs up, pays and works on the same servers
and code, and a tenant guard keeps each hotel's data and features separate. Hotel operations and the
SaaS platform are two halves of the same API, so one deploy updates every hotel at once.

What happens on each kind of request:

| Event | Path through the system |
|---|---|
| A hotel signs up | Website calls Platform: create tenant, subdomain, owner user, default rooms and taxes; create a Razorpay subscription with the trial end as start date; send a WhatsApp welcome |
| Staff open a screen | Hotel app at the hotel's subdomain, through Cloudflare, to the tenant guard: find the hotel, check it is active or past due, check the plan flag, then run the hotel module with `hotel_id` set for row-level security |
| A captain sends a KOT | Hotel operations saves the order, Redis pushes it to the POS and kitchen screens, and the print bridge at that hotel prints it |
| A monthly charge succeeds or fails | Razorpay webhook to Platform: update the subscription, issue our GST invoice, or start reminders and the grace period; a daily BullMQ job suspends hotels past the grace period |
| Our team helps a hotel | Super-admin console to Platform: view hotels, change plan or price, extend a trial, open a hotel as support (logged in the activity log) |

Scaling path: one server and one database handle the first 50 to 100 hotels. After that, add more API
servers behind the load balancer (the API keeps no state of its own), move PostgreSQL to a managed
service with a read replica for reports, and run BullMQ workers on their own server. A very large client
can get a dedicated deployment of the same code.

## Tech stack and project setup

One TypeScript monorepo holds the web app, the API, the print bridge and shared types, so a change to
a type breaks the build everywhere it matters.

| Part | Tool | Link |
|---|---|---|
| Monorepo | pnpm workspaces + Turborepo | pnpm.io/workspaces, turbo.build |
| Web app (all screens, PWA) | React + Vite, React Router, TanStack Query, vite-plugin-pwa | vite.dev, vite-pwa-org.netlify.app |
| API | NestJS with REST + OpenAPI | docs.nestjs.com |
| Database access | Prisma (or Drizzle) with migrations | prisma.io/docs |
| Database | PostgreSQL 16 | postgresql.org/docs |
| Real time and jobs | Socket.IO, Redis, BullMQ (night audit, reminders) | socket.io/docs, docs.bullmq.io |
| Validation | Zod, shared by web and API | zod.dev |
| Auth | JWT access + refresh tokens, PIN login for captains, role permissions | docs.nestjs.com/security/authentication |
| PDFs (invoices, KOT preview) | React-PDF or Puppeteer | react-pdf.org |
| Tests | Vitest (unit), Playwright (end to end on phone, tablet, desktop sizes) | vitest.dev, playwright.dev |
| Errors and uptime | Sentry, UptimeRobot | docs.sentry.io |

Repo layout:

```
hotel-suite/
  apps/
    web/             React app: reception, POS, captain, store, accounts, owner
    api/             NestJS: one module per department
    print-bridge/    Node app for the hotel PC, talks to KOT printers
  packages/
    db/              Prisma schema and migrations
    shared/          Zod schemas, types, money and GST helpers
    ui/              shadcn components, theme, motion presets
  docker-compose.yml Postgres + Redis for local work
```

API modules, one folder each in `apps/api/src`: auth, hotels, rooms, reservations, guests, folios,
invoices, pos, kot, printing, inventory, purchasing, accounts, night-audit, reports, notifications, audit-log.

## Integrations

Only payments, GST invoices and KOT printing are needed for go-live; the rest are paid add-ons later.

| Integration | What we use | When | Docs |
|---|---|---|---|
| Payments (UPI, cards, payment links) | Razorpay Payment Links and Orders API, webhooks to mark folios paid | Go-live | razorpay.com/docs, Kamra's razorpay.py |
| GST invoices | Our own invoice series, HSN/SAC codes (996311 for rooms, 996331 for restaurant), CGST + SGST or IGST | Go-live | Kamra's gst.py |
| GST returns | GSTR-1 export as Excel or JSON for the accountant | Go-live | GST portal offline tool |
| GST e-invoice (IRN) | Through a GSP such as ClearTax or Masters India, only if the client's yearly turnover is over 5 crore | If needed | Tally: e-invoicing threshold |
| KOT and bill printing | Print bridge on the hotel PC using node-thermal-printer (ESC/POS over LAN or USB); jobs arrive over a WebSocket | Go-live | node-thermal-printer, Kamra's thermal.ts |
| Foreign guests (Form C) | Export of guest and passport details to fill on the FRRO portal | Go-live if they host foreigners | indianfrro.gov.in |
| WhatsApp invoices and messages | WhatsApp Cloud API with approved templates | Add-on | WhatsApp Cloud API |
| OTA sync (Booking.com, MakeMyTrip, Agoda) | A channel manager API instead of each OTA: Channex, or STAAH or AioSell which are popular in India | Add-on | Channex API, Kamra's channels folder |
| Accounting export | Tally XML vouchers export | Add-on | Tally integration docs |
| Swiggy and Zomato orders | An aggregator such as UrbanPiper | Add-on | urbanpiper.com |

## Selling it as a subscription (self-serve SaaS)

A hotel signs up on our website, picks a plan, authorises UPI Autopay or a card once, and gets its own
workspace straight away; we run the servers, backups, updates and support, and charge every month.
This needs four extra pieces on top of the hotel software: a marketing site with signup, plans that unlock
features, Razorpay Subscriptions, and a super-admin panel for us. It adds about 3 weeks to the build
(steps 15 and 16 below, i.e. build-plan phase 7).

### How Petpooja does it, and what we copy

Petpooja is sales-led: its website's "Get Started" button opens a demo form (name, phone, city,
business, product), and a sales and onboarding team sets the restaurant up, with 24x7 phone support
(petpooja.com). Its plans unlock add-ons such as the captain app, KDS and inventory by tier (pricing).

We do both: a self-serve signup with a 14-day trial for small hotels, and a "Book a setup call" button for
bigger ones, where we set up rooms, menu and printers for them for a one-time setup fee. Self-serve
keeps sales cost low; assisted setup wins the bigger hotels that want hand-holding.

### Subscription lifecycle

5 states: trial → active → past due → suspended → cancelled.

During past due, the app keeps working with a red banner and an email and WhatsApp reminder each
day. Suspended means staff can log in and view or export data, but cannot create bookings or bills.
Nothing is deleted until 90 days after cancellation.

### Plans and feature unlocks

Each plan is a list of feature flags plus limits. The API checks the flag on every request, and the UI hides
or shows a lock with "Upgrade" for features not in the plan.

| Plan | Price a month | Feature flags | Limits |
|---|---|---|---|
| Stay | 2,999 | reception, room_billing, gst_invoice | 20 rooms, 5 users |
| Stay + Dine | 5,999 | Stay + pos, kot, in_room_dining, owner_app | 50 rooms, 1 outlet, 15 users |
| Complete | 8,999 | Stay + Dine + captain_app | 100 rooms, 3 outlets, 40 users |
| Add-ons | 500 to 1,500 each | kds, inventory, purchase, accounts, night_audit, reports_pro, channel_manager, whatsapp, extra_outlet, extra_property, tally_export | Per unit |

Yearly billing at 10 months' price. Prices exclude 18% GST, and are explained in Pricing and costs below.

(Note: the source table's column alignment for plan feature flags was ambiguous in the PDF export — the
grouping above is our best-faith reconstruction; confirm flag-to-plan mapping before building the plan
gate.)

### Screens to build (self-serve SaaS layer)

| Screen | Who | What it does |
|---|---|---|
| Marketing site | Visitors | Features, pricing table, demo video, "Start free trial" and "Book a setup call" |
| Signup | Hotel owner | Name, phone with OTP, email, hotel name, city, GSTIN (optional), rooms count; creates the workspace |
| Setup wizard | Hotel owner | 5 steps: hotel details and logo, rooms and rates, taxes, menu (Excel import), staff invites; skippable |
| Billing page | Hotel owner | Current plan, next charge date, invoices (with our GST), change plan, update payment method, cancel |
| Upgrade prompt | Any user | Shown on a locked feature: what it does, the plan that has it, "Upgrade" button |
| Super-admin: hotels | Us | All hotels with plan, status, MRR, last login, rooms; search; open a hotel's workspace as support (logged) |
| Super-admin: plans | Us | Create and edit plans, prices, flags and limits; give a hotel a custom price or extra trial days |
| Super-admin: billing | Us | Payments, failed charges, past-due list, manual mark-paid for bank transfers |
| Super-admin: support | Us | Tickets from the in-app Help button, change requests, release notes sent to all hotels |
| Super-admin: metrics | Us | MRR, new trials, trial-to-paid rate, churn, server health |

### Multi-tenant setup

- One shared app and one PostgreSQL database; every table has `hotel_id` (see Data model).
  PostgreSQL row-level security enforces it, so a bug in one query cannot leak another hotel's data.
- Each hotel gets a subdomain, for example `sunrise.ourapp.in`, chosen at signup. A wildcard SSL
  certificate covers all of them.
- New tables: tenant (hotel account, status, subdomain), plan, plan_feature, subscription (Razorpay
  ids, status, current period end), billing_invoice, usage_counter (rooms, users, outlets),
  support_ticket, super_admin_user.
- A guard in NestJS reads the tenant from the subdomain, checks its status (active, past due,
  suspended) and the plan flag for the route, then runs the request.
- Large clients who insist on their own server get a separate deployment of the same code, priced
  higher.

### Razorpay Subscriptions setup

1. In the Razorpay dashboard, create one Plan per tier and billing period (monthly and yearly)
   (Subscriptions docs).
2. When the trial starts, create a Subscription for the hotel with `start_at` set to the trial end date,
   and send the owner to Razorpay Checkout to authorise UPI Autopay or a card. No money is taken
   until the trial ends.
3. Use add-ons on the subscription for one-time items such as the setup fee or an extra outlet.
4. Listen to webhooks and update our subscription table: `subscription.authenticated`,
   `subscription.activated`, `subscription.charged` (store the invoice), `subscription.pending`
   (move to past due), `subscription.halted` (move to suspended after the grace period),
   `subscription.cancelled`, `subscription.completed`. Verify the webhook signature every time.
5. For plan changes, update the subscription's plan from the billing page; for cancellations, cancel at
   the end of the current period.
6. Issue our own GST invoice to the hotel for every successful charge.

Razorpay's states map onto ours: `created` and `authenticated` are our trial, `active` is active, `pending`
is past due, `halted` is suspended, `cancelled` and `completed` are cancelled (Subscription states). A
halted subscription becomes active again once the hotel pays with a working method; missed cycles are
not retried automatically, so the billing page must show and collect the unpaid amount.

### What "managed service" includes in the monthly fee

Write this in the terms so the hotel sees what it pays for every month:

- Hosting, SSL, daily backups kept 30 days, and 99.5% uptime target
- All updates and new features of their plan, released at night
- Support on WhatsApp and phone, 9 AM to 11 PM; urgent issues (billing or POS down) answered
  within 30 minutes
- Small changes such as a new invoice layout, a report column or a menu import: up to 2 hours a
  month on Complete, billed at an hourly rate beyond that
- Bigger custom features are quoted separately and, if useful to others, added to the product for
  everyone

## Pricing and costs

Charge the first client a setup fee plus the monthly plan, and every later hotel the monthly plan alone
(setup optional). Our running cost is about 25,000 a month, so 5 hotels on Stay + Dine cover it. The
setup fee pays for the hotel's own setup, data import, training and printers, not for the build, so it stays
the same even though AI shortens the build.

Market anchors: eZee Absolute charges $24 to $80 a month for the PMS alone (Capterra). Petpooja
charges 12,000 to 30,000 for restaurant POS, with the captain app only from the 20,000 tier (DineOpen
summary). A hotel with a restaurant pays both today, so one product for both is an easy sell.

| Customer | What they pay | Notes |
|---|---|---|
| First client | 75,000 to 1,50,000 setup + Complete plan at 8,999 a month (or a negotiated 4,999 to 7,999 as launch customer) | Setup paid 30% at signing, 40% at pilot, 30% at go-live. We keep the code. |
| Self-serve hotels | Plan price only (tiers in "Plans and feature unlocks" above); 14-day free trial | Optional assisted setup 15,000 to 40,000 |
| A hotel that refuses monthly fees | One-time licence 3,50,000 to 6,00,000 + 15 to 20% a year for support and updates, on its own server | Only on request; it does not grow recurring income |

Our monthly running costs with one developer:

| Cost | Amount a month |
|---|---|
| Claude Max 20x ($200; Max 5x is $100) (Anthropic) | About 17,000 |
| Server, database and backups (Mumbai region) | 3,500 to 6,000 |
| Domain, email, WhatsApp and SMS for signups | About 1,000 to start |
| Razorpay fees on subscription charges | About 2% of revenue |
| **Total at launch** | **About 25,000** |

All rupee prices exclude 18% GST. The rupee price points are our suggestion, and the dollar costs are
converted at about 85 to the dollar.

## Build plan with Claude Code

One developer working full time with Claude Code on Claude Max can get the first client live in about 6
weeks and open self-serve signup in about 8. Claude Code writes most of the code; the developer's job
is to give it clear specs (this doc and the Kamra files), review every change, test on real devices, and talk
to the client. Three things do not get faster with AI: the client's feedback on designs, testing with their
real printers, and a week of running beside their old system.

### Before the first prompt

1. Create the repo and put this doc in it as `docs/spec.md` (export the doc as Markdown), so Claude
   Code can read the requirements, data model and screen list.
2. Clone Kamra next to it (`git clone https://github.com/Kamra-PMS/kamra-pms ../kamra`) so
   prompts can point Claude at real files to study.
3. Write a `CLAUDE.md` in the repo root with the rules Claude must follow every time:

   ```
   # Hotel suite: rules for Claude
   - Stack: pnpm monorepo, apps/web (React, Vite, Tailwind v4, shadcn/ui, Motion),
     apps/api (NestJS), packages/db (Prisma, PostgreSQL), packages/shared (Zod types).
   - Every table has hotel_id. Never query without the tenant context. Row-level
     security is on.
   - Money is integer paise. GST math lives only in packages/shared/gst.ts.
   - Folio lines are never edited or deleted; mistakes are reversal lines with a
     reason.
   - Every write goes through a service that checks the user's permission and writes
     activity_log.
   - UI: mobile-first, one primary action per screen, Motion animations 150-250 ms,
     respect reduced motion.
   - Kamra (../kamra) is a reference for rules only. Do not copy its code.
   - After each task: run pnpm lint, pnpm test, and the Playwright tests for the
     screens you touched.
   ```

4. Use plan mode for each phase: ask Claude to read the spec and plan first, review the plan, then let
   it build. Commit after each working slice.

### Phase prompts

Paste one phase at a time into Claude Code. Each ends with a check you run yourself before moving on.

| Phase | Days | Prompt to give Claude Code | You check |
|---|---|---|---|
| 0. Foundation | 1 to 2 | "Read docs/spec.md sections System architecture, Tech stack and UI design. Set up the monorepo exactly as in the Repo layout. Add Docker Compose for Postgres and Redis, a GitHub Actions CI, the shadcn theme with light and dark tokens, Motion presets in packages/ui, and a hello page deployed to staging." | Staging URL loads on phone and desktop |
| 1. Tenants, auth, setup | 3 to 5 | "Implement tenant, user, role, permission and activity_log from the Data model, with Postgres row-level security on hotel_id and a NestJS tenant guard that reads the subdomain. Add login, PIN login for captains, and hotel setup screens for rooms, room types, floors, rates and taxes. Study ../kamra/kamra/authz.py and RoomsSetup.tsx for the rules." | Two test hotels cannot see each other's data |
| 2. Reception and room billing | 6 to 10 | "Build guests, reservations, the room board (Today screen), calendar, check-in with ID capture, folios with charge and reversal lines, payments, Razorpay payment links, check-out and the GST invoice PDF. Follow the reservation states and folio rules in the spec. Study ../kamra/kamra/checkin.py, folio.py, localization/india/gst.py and frontend/src/screens/Today.tsx and FolioView.tsx." | A walk-in to check-out with GST bill takes under 2 minutes; totals match a hand calculation |
| 3. Restaurant, KOT, captain | 11 to 15 | "Build outlets, tables, menu with modifiers and Excel import, the tablet POS, KOT, settle with split and post to room, the kitchen display, the print bridge app with node-thermal-printer and printer routing, the captain PWA with offline queue, and QR in-room ordering. Study ../kamra/kamra/pos.py, printing.py, guest_ordering.py and frontend/src/screens/POS.tsx, Kitchen.tsx, lib/offline.ts." | Bar and kitchen items print on the right printer; airplane-mode orders send later without double KOTs |
| 4. Store and accounts | 16 to 20 | "Build items, stores, vendors, purchase orders, goods receipt, issues, wastage, recipes and the stock ledger; then chart of accounts, journals posted from folios, POS bills and vendor bills, cashier shifts, receivables, payables, night audit, GSTR-1 export, P&L and the owner dashboard. Study ../kamra/kamra/inventory.py, accounting.py, night_audit.py." | Night audit closes a test day and the books balance; stock matches a manual count |
| 5. Polish and hardening | 21 to 25 | "Do an animation and responsive pass on every screen in the Screen-by-screen table at 390, 1024 and 1440 px. Write Playwright tests for the four end-to-end flows in Testing. Run a security review of tenant isolation and permissions. Add backups, Sentry and uptime checks." | All Playwright flows pass; client approves the look on their own devices |
| 6. Pilot and go-live | 26 to 30 | (Mostly human work) "Write an import script for the client's existing rooms, guests and future bookings from their Excel files." Then train staff and run one week beside the old system. | Zero mismatches in daily totals for a week |
| 7. Self-serve SaaS | 31 to 40 | "Build the Selling it as a subscription section: marketing site, signup with phone OTP, setup wizard, plans with feature flags and limits, Razorpay Subscriptions with webhooks, billing page, reminders and auto-suspend, and the super-admin console." | A stranger signs up, gets a working workspace in under 2 minutes, and is charged when the trial ends |

Days are working days. If a phase runs over by more than 2 days, cut its "nice to have" items rather than
moving the go-live.

## Testing, hosting and go-live

Host on one Mumbai-region server with daily off-site backups, and go live only after a week of running
beside the hotel's current system.

### Testing

- Unit tests for money: GST split, rounding, folio totals, recipe stock deduction. Copy edge cases from
  Kamra's tests (for example double booking and folio math).
- Playwright end-to-end runs at three sizes (390 px phone, 1024 px tablet, 1440 px desktop) for:
  walk-in to check-out, table order to room post, purchase order to stock, night audit.
- Load test the POS with 20 devices sending KOTs at once.
- Test the print bridge with the client's actual printer models before week 9.

### Hosting

Hosting will be on Coolify. These costs are estimates for a first deployment, not quotes.

### Go-live checklist

- [ ] Client's GSTIN, invoice prefix and financial-year series set
- [ ] Rooms, rates, menu, taxes and printers set up and checked with the manager
- [ ] Users created with the right roles; PINs handed to captains
- [ ] Opening stock counted and entered; opening cash and balances entered
- [ ] Future reservations imported from the old system
- [ ] Staff trained per role (reception 2 hours, POS and captains 1 hour, store and accounts 2 hours)
- [ ] One week of parallel run with daily totals compared
- [ ] Backups restored once on a test server
- [ ] Support number and response time shared with the client

## Questions for the client and next steps

Ask these before sending the quote; each answer changes scope or price.

- How many rooms, restaurants or bars, and properties? (sets the plan)
- How many staff log in, and which roles?
- Do they need OTA sync (Booking.com, MakeMyTrip, Agoda) or only walk-in and phone bookings?
- Which printers do they have? Thermal KOT printers (USB, LAN or Bluetooth) and A4 for invoices.
- Is the hotel's internet reliable? If not, the POS and captain app must work offline.
- Do they use Tally today, and must we export to it?
- What do they use now, and what data must we import?
- Do they want a booking page on their website or online payments?
- Go-live date, and is a monthly fee acceptable?

### Our next steps

1. Send the client the Requirements table and these questions.
2. Spend an hour on the Kamra demo noting what works and what feels heavy.
3. Run phase 0 and design the 5 key screens (room board, check-in, POS, captain app, owner
   dashboard) for client sign-off.
4. Send the quote using the first-client row in Pricing and costs.

## Sources

Repos and files were checked on 17 Dec 2026; every Kamra and QloApps path in this guide exists on the
develop branch.

- Kamra PMS repo, docs, demo
- QloApps repo, demo
- GitHub topic: hotel-management-system
- shadcn/ui, Tailwind CSS, Motion for React, Lucide
- NestJS, Prisma, Socket.IO, BullMQ
- Razorpay docs, node-thermal-printer, WhatsApp Cloud API, Channex API
- Tally: GST e-invoicing threshold (5 crore AATO since 1 Aug 2023)
- Pricing anchors: eZee on Capterra, Petpooja pricing summary, Petpooja site, Claude Max pricing,
  QloApps POS add-on

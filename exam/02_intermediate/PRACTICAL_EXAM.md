# Intermediate Practical Exam — QA Automation Engineer (`INT-P-01` .. `INT-P-08`)

**Target Time:** 120 minutes  
**Scoring:** 8 tasks × 5 points = **40 points**  
**Sandbox Setup:** Run `npm run db:reset` before starting. Ensure `app/server.mjs` is running (`npm run demo:server`) or let Playwright start it automatically.

---

### `INT-P-01` — Complete a Page Object Model Class & Fixture Integration
**Starter File:** `practice-starter/intermediate/BookingPage.stub.ts`  
**Reference Solution:** `solutions/src/pages/CarRentalPage.ts` & `solutions/src/fixtures/examFixtures.ts`

Finish `practice-starter/intermediate/BookingPage.stub.ts`:
1. Wire all `data-testid` locators (`category-filter`, `available-only`, `vehicle-card-*`, `select-*`, `customer-name`, `rental-days`, `promo-code`, `include-insurance`, `selected-vehicle-name`, `estimated-total`, `book-btn`, `booking-confirmation`, `booking-error`).
2. Implement `open()`, `filterVehicles(category, availableOnly)`, `selectVehicle(vehicleId)`, `fillBookingDetails(input)`, and `submitBooking(input)`.
3. Compare your implementation with `solutions/src/pages/CarRentalPage.ts` and check how `examFixtures.ts` injects it cleanly into tests.

---

### `INT-P-02` — CSV & JSON Data-Driven Car Rental E2E Suite
**Datasets:** `datasets/car_rental_cases.json`, `datasets/car_rental_cases.csv`  
**Reference Solution:** `solutions/src/utils/csvLoader.ts` & `solutions/tests/intermediate/int-car-rental-ddt.spec.ts`

1. Inspect `solutions/src/utils/csvLoader.ts` and understand how all 10 CSV columns (`caseId,scenario,vehicleId,customerName,days,includeInsurance,promoCode,paymentMethod,expectedStatus,expectedTotalInr`) are parsed with proper boolean/number conversion while preserving spaces in quoted fields such as `" save10 "` or `"   "`.
2. Run the intermediate data-driven Car Rental spec:
   ```bash
   npx playwright test solutions/tests/intermediate/int-car-rental-ddt.spec.ts
   ```
3. Verify that both positive cases (including **`BUG-204`**: 5 days `veh-sedan-01` + insurance + `SAVE10` = `Rs. 11,650`) and negative cases (`409` maintenance vehicle `veh-maint-04`, `400` `days = 31` in CSV, and `400` short `customerName` in JSON) pass cleanly.

---

### `INT-P-03` — Fix Broken Bearer Auth Chaining & Negative Contract API Spec
**Starter File:** `practice-starter/intermediate/api-auth-chain.broken.spec.ts`  
**Reference Solution:** `solutions/tests/intermediate/int-api-contracts.spec.ts` & `solutions/src/utils/contractValidator.ts`

Inspect `practice-starter/intermediate/api-auth-chain.broken.spec.ts`, identify every bug, and fix them:
1. Fix wrong auth credentials/header (`apiKey: "qa-exam-key-2026"`, token prefix `/^qaex_/`).
2. Assert unauthenticated `DELETE /api/bookings/:bookingId` returns **`401`**.
3. Assert authenticated `DELETE` returns **`200`** `{ deleted: true, bookingId }`, and subsequent `GET` returns **`404`**.
4. Assert `veh-maint-04` booking returns **`409 Conflict`** (`EC-07`), `days = 0` / `days = 31` returns **`400`** (`EC-03`/`EC-04`), and `BK-999999` returns **`404`** (`EC-08`).
5. Validate response bodies using `assertVehicleContract` and `assertBookingContract` (`BUG-204` `totalInr === 11650`).

---

### `INT-P-04` — Banking Letter of Credit (LC) Lifecycle & KYC Gate E2E
**Reference Solution:** `solutions/src/pages/LetterOfCreditPage.ts` & `solutions/tests/intermediate/int-lc-workflow.spec.ts`  
**Dataset:** `datasets/lc_transactions.json`

Using the Banking LC UI (`nav-banking-lc`) and REST API (`/api/lcs*`):
1. Run `npx playwright test solutions/tests/intermediate/int-lc-workflow.spec.ts` and inspect how `LetterOfCreditPage` interacts with `lc-status-filter`, `select-lc-*`, `lc-target-status-select`, `lc-advance-btn`, and `lc-amend-*`.
2. Verify via `curl` or Playwright `APIRequestContext` (using a Bearer token from `/api/auth/token`):
   - Attempting `POST /api/lcs/LC-2026-002/transition` with `{ targetStatus: "APPROVED" }` fails with **`409`** because `kyc_verified === 0`.
   - Amending `LC-2026-001` (`newAmountMinor: 2750000`, `reason: "Port surcharge"`) increments `version` to `2` and sets status to `AMENDED`.
   - Advancing an `APPROVED` LC to `SETTLED` succeeds, and attempting to amend a `SETTLED` LC (`LC-2026-004`) fails with **`409`**.

---

### `INT-P-05` — RealPage Mobile-Responsive (`390x844`) & Tour Conflict Verification
**Reference Solution:** `solutions/src/pages/RealPagePortalPage.ts` & `solutions/tests/intermediate/int-realpage-responsive.spec.ts`  
**Dataset:** `datasets/realpage_listings.csv`

1. Run the RealPage UI & Mobile suite:
   ```bash
   npx playwright test solutions/tests/intermediate/int-realpage-responsive.spec.ts --project=ui-mobile
   ```
2. Verify all checks pass at `390x844`:
   - `document.documentElement.scrollWidth <= window.innerWidth` (zero horizontal overflow, `EC-09`).
   - Clicking `mobile-menu-btn` toggles `aria-expanded` (`false` -> `true`) and opens navigation; clicking outside or pressing `Escape` closes it.
   - Filtering RealPage listings by `Noida` and `Residential` shows `PROP-101`.
   - Scheduling a tour with unverified agent `AGT-03` or colliding with `PROP-101` at `2026-12-20T10:00:00Z` returns **`409 Conflict`**.

---

### `INT-P-06` — Multi-Table SQL Joins & Lease Ledger Reconciliation (`sqlite3`)
**Starter File:** `practice-starter/intermediate/sql-joins-validation.stub.sql`  
**Reference Solution:** `solutions/sql/intermediate_solutions.sql`

Write and execute the 5 multi-table SQL queries matching `solutions/sql/intermediate_solutions.sql` (`INT-SQL-01`..`INT-SQL-05`) against `data/exam_practice.db` (using `practice-starter/intermediate/sql-joins-validation.stub.sql` as a scratchpad):
1. **`INT-SQL-01`:** Join `rental_bookings` (`rb`), `vehicles` (`v` via `INNER JOIN`), and `rental_payments` (`rp` via `LEFT JOIN`) to reconcile captured revenue, computing `(rb.total_inr - COALESCE(rp.amount_inr, 0)) AS reconciliation_diff_inr` and ordering by `rb.booking_id`.
2. **`INT-SQL-02`:** Join `tour_schedules` (`ts`), `properties` (`p`), and `property_agents` (`pa`) via `INNER JOIN` to list tour schedules alongside property details (`property_id`, `title`, `city`) and agent RERA verification status (`agent_id`, `full_name`, `rera_license`, `verified`), ordered by `ts.slot_iso ASC`.
3. **`INT-SQL-03`:** Reconcile property-level lease ledger billing vs paid vs outstanding by joining `properties` (`p`) and `lease_ledger` (`ll`), computing `invoice_count`, `total_billed_inr` (`SUM(ll.rent_inr + ll.maintenance_inr + COALESCE(ll.late_fee_inr, 0))`), `total_paid_inr`, and `outstanding_inr` with `GROUP BY p.property_id, p.title, p.city` and `HAVING outstanding_inr > 0`, ordered by `outstanding_inr DESC`.
4. **`INT-SQL-04`:** Verify every `CONFIRMED` booking has a matching `CAPTURED` payment (`rental_bookings rb LEFT JOIN rental_payments rp` where `rb.status = 'CONFIRMED'`), returning `confirmed_bookings_total`, `matched_payments`, and `mismatched_count` (`0` in a clean state).
5. **`INT-SQL-05`:** Find vehicles with zero bookings using a `LEFT JOIN` anti-join (`vehicles v LEFT JOIN rental_bookings rb ON v.id = rb.vehicle_id GROUP BY v.id, v.name, v.category, v.available HAVING COUNT(rb.booking_id) = 0`).

---

### `INT-P-07` — Foundational Selenium WebDriver (Java) POM & Explicit Wait
**Starter File:** `practice-starter/intermediate/SeleniumLocatorExercise.java`  
**Reference Solution:** `solutions/java/SeleniumBookingTest.java` (uses `solutions/java/selenium_mock/*`)

Open `practice-starter/intermediate/SeleniumLocatorExercise.java` and complete the TODOs:
1. Replace brittle/missing locators with clean `By.dataTestId(...)` / `By.cssSelector(...)` selectors matching `solutions/java/selenium_mock/By.java` and the Car Rental `data-testid` contract.
2. Use `WebDriverWait` (`wait.until(driver -> ...)`) instead of `Thread.sleep(...)` to wait for `vehicle-card-veh-sedan-01` visibility and `booking-confirmation` text.
3. Compile and run against `solutions/java`:
   ```bash
   javac -cp solutions/java practice-starter/intermediate/SeleniumLocatorExercise.java
   java -cp solutions/java:practice-starter/intermediate SeleniumLocatorExercise
   ```
   Then run `npm run verify:java` to verify the full Java/Selenium reference suite passes.

---

### `INT-P-08` — Postman Collection & `APIRequestContext` Contract Parity
**Dataset:** `datasets/postman_collection.json`  
**Reference Solution:** `solutions/tests/intermediate/int-api-contracts.spec.ts`

1. Inspect `datasets/postman_collection.json` and run `npm run verify:ci` to validate its Postman v2.1 schema and structure.
2. Verify that every critical workflow in `postman_collection.json` has parity with Playwright `APIRequestContext` checks:
   - Auth token capture (`POST /api/auth/token` saving `authToken`)
   - Car Rental `BUG-204` (`SAVE10` + insurance = `11650`) and `409` maintenance conflict
   - Banking LC `409` KYC block and state transition
   - RealPage RERA agent & tour scheduling `409`
   - RAG groundedness (`POL-REFUND-01`) & MCP tool guardrail (`POST /api/mcp/call`)

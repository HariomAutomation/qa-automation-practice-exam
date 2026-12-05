# Beginner Practical Exam — QA Automation Engineer (`BEG-P-01` .. `BEG-P-08`)

**Target Time:** 90 minutes  
**Scoring:** 8 tasks × 5 points = **40 points**  
**Sandbox Setup:** Ensure you have run `npm install` and `npm run db:reset`. Start the backend with `npm run demo:server` (or let Playwright auto-start it on `http://127.0.0.1:4185`).

---

### `BEG-P-01` — Playwright UI Smoke & Locator Practice
**Starter File:** `practice-starter/beginner/car-rental-smoke.stub.ts`  
**Reference Solution:** `solutions/tests/beginner/beg-ui-smoke.spec.ts`

Open `practice-starter/beginner/car-rental-smoke.stub.ts` and implement the missing Playwright assertions and interactions using the `data-testid` contract:
1. Navigate to `/` and verify all **4** seeded vehicle cards (`[data-testid^="vehicle-card-"]`) are visible.
2. Select category `SUV` in `category-filter` and check `available-only`; assert that only **1** card (`vehicle-card-veh-suv-02`) remains visible.
3. Reset filters (`ALL`, unchecked) and assert `select-veh-maint-04` (Toyota Innova Hycross) is **disabled**.
4. Select `veh-sedan-01` (`Honda City ZX`), fill `customer-name` = `"Aarav Sharma"`, `rental-days` = `"3"`, check `include-insurance`, enter `promo-code` = `"SAVE10"`.
5. Verify `estimated-total` displays `"Rs. 6,990"`, click `book-btn`, and verify `booking-confirmation` becomes visible with a `BK-\d+` ID and `"Rs. 6,990"`.

---

### `BEG-P-02` — REST API Health & Vehicle Catalog Verification
**Reference Solution:** `solutions/tests/beginner/beg-api-health.spec.ts`  
**Dataset:** `datasets/postman_collection.json`

Using `curl` (or Postman / a Playwright `APIRequestContext` spec):
1. Call `GET http://127.0.0.1:4185/api/health` and verify HTTP `200` with `{ status: "ok", service: "qa-automation-exam-sandbox", dbReady: true }`.
2. Call `GET http://127.0.0.1:4185/api/vehicles?category=EV&available=true` and verify `count === 1` and `vehicles[0].id === "veh-ev-03"` with `dailyRateInr === 2800` and `available === true` (boolean, not `1`).
3. Call `GET http://127.0.0.1:4185/api/bookings/BK-999999` (`EC-08`) and verify HTTP `404` with a JSON `error` field.

---

### `BEG-P-03` — SQL Basics & Single-Table Filtering (`sqlite3`)
**Starter File:** `practice-starter/beginner/sql-basics.stub.sql`  
**Reference Solution:** `solutions/sql/beginner_solutions.sql`

Run `sqlite3 data/exam_practice.db` and write the 5 beginner queries matching `solutions/sql/beginner_solutions.sql` (`BEG-SQL-01`..`BEG-SQL-05`, using `practice-starter/beginner/sql-basics.stub.sql` as a scratchpad):
1. **`BEG-SQL-01`:** List all available vehicles (`available = 1`) ordered by `daily_rate_inr DESC` with `LIMIT 10`, returning `id`, `name`, `category`, `daily_rate_inr`, `transmission`, and `seats`.
2. **`BEG-SQL-02`:** Count bookings (`COUNT(*) AS booking_count`) and sum billed totals (`SUM(total_inr) AS total_billed_inr`) in `rental_bookings` grouped by `status` (`CONFIRMED` vs `CANCELLED`), ordered by `booking_count DESC`.
3. **`BEG-SQL-03`:** Filter `CONFIRMED` rental bookings (`status = 'CONFIRMED'`) that used promo code `SAVE10` (`UPPER(TRIM(promo_code)) = 'SAVE10'`), returning `booking_id`, `vehicle_id`, `customer_name`, `days`, `base_fare_inr`, `insurance_fee_inr`, `discount_inr`, and `total_inr`.
4. **`BEG-SQL-04`:** List all `AVAILABLE` RealPage properties (`status = 'AVAILABLE'`) in `'Noida'` or `'Bengaluru'` (`city IN ('Noida', 'Bengaluru')`), ordered by `monthly_rent_inr ASC`, returning `property_id`, `title`, `city`, `property_type`, `monthly_rent_inr`, and `status`.
5. **`BEG-SQL-05`:** Find all Banking LCs in `lc_applications` pending KYC verification (`kyc_verified = 0`), returning `lc_id`, `applicant_name`, `beneficiary_name`, `currency`, `amount_minor`, `status`, and `kyc_verified`.

Verify your SQL syntax against `npm run verify:db`.

---

### `BEG-P-04` — Core Java Debugging (`BUG-204` Fare Calculator)
**Starter File:** `practice-starter/beginner/BuggyFareCalculator.java`  
**Reference Solution:** `solutions/java/BuggyFareCalculatorFixed.java`

Inspect `practice-starter/beginner/BuggyFareCalculator.java`. Currently, calling `calculateTotalFareInr(2200, 5, true, "SAVE10")` reproduces **`BUG-204`**: it returns `11475` instead of `11650` because the 10% discount is subtracted from `baseFare + insuranceFee` instead of `baseFare` only, and it lacks validation for `dailyRateInr > 0` and `days` between `1` and `30` (compare with `calculateFare(...)` returning `FareBreakdown` in `solutions/java/BuggyFareCalculatorFixed.java`).
1. Fix the discount calculation in `calculateTotalFareInr` (preserving `trim().equalsIgnoreCase("SAVE10")` normalization) and validate `dailyRateInr > 0` and `days` between `1` and `30`, throwing `IllegalArgumentException` otherwise.
2. Add/verify assertions in `main` covering:
   - `BUG-204` (`2200`, `5`, `true`, `"SAVE10"` -> `11650`)
   - `EC-06` (`2200`, `3`, `true`, `" save10 "` -> `6990`)
   - `EC-01` (`2800`, `1`, `false`, `""` -> `2800`)
   - `EC-03` (`2200`, `0`, `false`, `""` -> throws `IllegalArgumentException`)
3. Compile and run with JDK 21:
   ```bash
   javac practice-starter/beginner/BuggyFareCalculator.java && java -cp practice-starter/beginner BuggyFareCalculator
   ```

---

### `BEG-P-05` — JIRA Defect Report & Edge-Case Triage Exercise
Suppose during manual exploratory testing of `http://127.0.0.1:4185/` you encounter two scenarios:
- **Scenario A:** A user enters `days = 5`, selects `veh-sedan-01`, checks insurance, applies `SAVE10`, and sees `Rs. 11,475` instead of `Rs. 11,650`.
- **Scenario B:** A user attempts to send `POST /api/bookings` directly for `veh-maint-04` (`Toyota Innova Hycross`), and receives HTTP `409 Conflict` while the UI button `select-veh-maint-04` is disabled.

Deliverable:
1. Write a structured JIRA defect ticket for **Scenario A** (Title, Environment, Preconditions, Steps to Reproduce, Expected vs Actual, Severity, Priority, Root Cause, Automated Guardrail).
2. Classify **Scenario B**: Is it a bug or expected behavior? Map it to the exact `EC-*` ID in `COVERAGE_MATRIX.md` and explain why both UI disabling and API `409` enforcement are required.

---

### `BEG-P-06` — Data-Driven Dataset & Gherkin BDD Scenario Authoring
**Datasets:** `datasets/car_rental_cases.json`, `datasets/car_rental_cases.csv`  
**Reference BDD:** `solutions/bdd/car_rental_booking.feature`

1. Inspect `datasets/car_rental_cases.csv` and `datasets/car_rental_cases.json`. Verify manually how each row maps to `EC-01`..`EC-06`.
2. Write a complete Gherkin `Scenario Outline` with an `Examples` table covering at least 4 rows:
   - `veh-sedan-01`, 3 days, insurance `true`, `"SAVE10"` -> `201` / `Rs. 6,990`
   - `veh-sedan-01`, 5 days, insurance `true`, `" save10 "` -> `201` / `Rs. 11,650` (`BUG-204` + `EC-06`)
   - `veh-ev-03`, 1 day, insurance `false`, `""` -> `201` / `Rs. 2,800` (`EC-01`)
   - `veh-sedan-01`, 31 days, insurance `false`, `""` -> `400` (`EC-04`)
3. Run `npm run qa:testdata` and compare the generated `TC-GEN-01`..`TC-GEN-07` JSON payloads with your dataset.

---

### `BEG-P-07` — Local Sandbox Lifecycle & Git Hygiene Verification
Execute the full beginner local lifecycle from the target workspace root and confirm every check succeeds cleanly:
1. Reset the database: `npm run db:reset`
2. Type-check the TypeScript codebase: `npm run typecheck`
3. Run the beginner Playwright UI and API reference tests:
   ```bash
   npx playwright test solutions/tests/beginner/beg-ui-smoke.spec.ts solutions/tests/beginner/beg-api-health.spec.ts
   ```
4. Check `git status` (or file diff) to confirm no stray temporary files or build artifacts are dirtying tracked source files.

---

### `BEG-P-08` — RAG Policy Assistant Smoke & Citation Verification
Start `npm run demo:server` (if not already running), open `http://127.0.0.1:4185/`, switch to the **AI & MCP** tab (`nav-ai-mcp`), and also test via `curl`:
1. Query `"What is the refund policy if I cancel 24 hours before pickup?"` in `rag-input` (`rag-submit`) and verify `rag-citation` cites **`POL-REFUND-01`** and `rag-answer` mentions **`100% full refund`** and **`5 business days`**.
2. Query `"What is the stock price of Tesla today?"` via `POST /api/rag/query` and confirm `grounded: false`, `citations: []`, and safe refusal text.
3. Query `sqlite3 data/exam_practice.db "SELECT eval_id, blocked, grounded, cited_docs, confidence, latency_ms FROM ai_eval_logs ORDER BY eval_id DESC LIMIT 5;"` to confirm both queries were logged in SQLite.

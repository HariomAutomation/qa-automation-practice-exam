# Intermediate Answer Key & Explanations (`INT-T-01` .. `INT-T-15` & `INT-P-01` .. `INT-P-08`)

---

## Part 1: Theory Exam Answer Key (`INT-T-01` .. `INT-T-15`)

### `INT-T-01` — Page Object Model (POM) Design
- Keeping locators (`getByTestId(...)`) and reusable actions (`fillBookingDetails`, `submitBooking`) inside `BasePage` + domain Page Objects isolates UI changes to one place.
- Accepting typed inputs (`BookingFormInput`) gives compile-time TypeScript safety (`npm run typecheck`).
- Exposing `Locator` properties (`estimatedTotalLabel`, `bookingConfirmation`) lets tests perform **web-first assertions** cleanly in the spec rather than hiding assertions inside action methods, keeping positive and negative specs reusable.

### `INT-T-02` — Custom Playwright Fixtures
1. **Fixtures vs `beforeEach`:** Fixtures are lazy (only instantiated if a test requests them), composable (fixtures can depend on other fixtures), and automatically handle setup and teardown in one encapsulated block without mutable `let pageObj` variables at file scope.
2. **Lifecycle:** Code before `await use(carRentalPage)` runs as setup (`await carRentalPage.open()`); code after `await use(...)` runs as guaranteed teardown even if the test fails.

### `INT-T-03` — Parallelism, Sharding, Retries & Diagnostics
1. **SQLite Single-Writer Safety:** `playwright-ts-ai-qa-framework` uses in-memory Maps with `fullyParallel: true`; this exam sandbox uses a shared **SQLite** database (`data/exam_practice.db`), where concurrent multi-worker writes across specs can trigger `SQLITE_BUSY` or mutate shared counts, so `fullyParallel: false` and `workers: 1` keep runs deterministic.
2. **Sharding:** `--shard=1/2` and `--shard=2/2` distribute test files evenly across two parallel CI jobs.
3. **Diagnostics:** `trace: 'on-first-retry'` records full DOM/network/console traces only when a flaky test retries (saving storage), `screenshot: 'only-on-failure'` and `video: 'retain-on-failure'` capture visual evidence on failures, and `forbidOnly: Boolean(process.env.CI)` prevents accidentally committed `test.only` from silently skipping the suite in CI.

### `INT-T-04` — API Contract & Arithmetic Validation
Status `201 Created` alone does not catch silent calculation defects like **`BUG-204`** (`11475` vs `11650`) or malformed timestamps. `assertBookingContract` enforces:
- Structural schema & ID format (`/^BK-\d+$/`)
- Server-side arithmetic invariant (`totalInr === baseFare + insuranceFee - discountInr`)
- Valid ISO timestamp (`!Number.isNaN(Date.parse(booking.createdAt))`)
- Range invariants (`days >= 1`).

### `INT-T-05` — Bearer Auth Chaining & `401` vs `403` vs `409`
1. Testing **both** unauthenticated `401` and authenticated `200` -> `404` proves the endpoint actually enforces auth middleware (`EC-13`) and persists deletion rather than merely returning `200` stub JSON.
2. **Status Semantics:**
   - `401 Unauthorized`: Missing, malformed, or expired credentials (`Bearer` token absent/invalid).
   - `403 Forbidden`: Authenticated identity is valid, but lacks permission/role for the action.
   - `409 Conflict`: Request is authenticated and syntactically valid, but violates current resource state (`veh-maint-04` unavailable, duplicate tour slot, or LC KYC incomplete).

### `INT-T-06` — SQL Joins, `COALESCE`, and Transaction Isolation
1. Use `INNER JOIN` when matching records must exist in both tables (`rental_bookings` <-> `rental_payments` reconciliation). Use `LEFT JOIN` when you want all parent rows even with zero children (finding `properties` with zero `tour_schedules`).
2. `COALESCE(SUM(amount), 0)` converts `NULL` (produced when a `LEFT JOIN` group has no child rows) to `0`, preventing `NULL` arithmetic errors in reports.
3. **Isolation & Concurrency:**
   - **MySQL (InnoDB):** Default `REPEATABLE READ` (snapshot reads via MVCC).
   - **SQL Server:** Default `READ COMMITTED` (locking or `READ_COMMITTED_SNAPSHOT`).
   - **SQLite:** Single-writer file locking; `PRAGMA journal_mode = WAL;` allows concurrent readers with one writer, and `PRAGMA busy_timeout = 5000;` prevents immediate lock failures during short contention.

### `INT-T-07` — Selenium WebDriver Synchronization & POM
1. Selenium `findElement` fails immediately (unless implicit wait is set) and `click()` does not auto-wait for overlays/animations or asynchronous DOM renders like Playwright does.
2. `new WebDriverWait(driver, Duration.ofSeconds(10)).until(...)` polls cleanly for explicit conditions (visibility, enabled state, non-empty confirmation text) without `Thread.sleep` waste. Java POMs encapsulate `By` constants and expose typed action/query methods.

### `INT-T-08` — Cross-Browser & Mobile-Responsive Testing (`EC-09`)
1. `document.documentElement.scrollWidth > window.innerWidth` quantitatively detects horizontal overflow/clipped containers at `390x844` across Android/iOS viewports.
2. Verify `#mobile-menu-btn` updates `aria-expanded="true"` when clicked, reveals `#primary-nav`, and resets `aria-expanded="false"` on outside click or `Escape`.
3. Cross-browser runs catch WebKit CSS grid/flexbox differences, Safari date/input rendering quirks, and Firefox scrollbar width issues that Chromium-only testing misses.

### `INT-T-09` — Federal Bank LC State Machine & Precision
1. **Allowed Transitions:**
   - `DRAFT` -> `SUBMITTED` | `REJECTED`
   - `SUBMITTED` -> `UNDER_VERIFICATION` | `REJECTED`
   - `UNDER_VERIFICATION` -> `APPROVED` | `REJECTED`
   - `AMENDED` -> `UNDER_VERIFICATION` | `APPROVED` | `REJECTED`
   - `APPROVED` -> `SETTLED`
   - `SETTLED` / `REJECTED` -> terminal (`[]`).
2. **KYC Gate:** Regulatory compliance requires verified KYC before approval or settlement (`kyc_verified === 0` returns `409`).
3. **Minor Units (`amount_minor`):** Storing `2500000` cents/paise as an `INTEGER` guarantees exact financial math with zero IEEE-754 floating-point drift.

### `INT-T-10` — RealPage Property Management Rules
1. `reraLicense` must match `/^RERA-[A-Z]{2}-\d{4}$/`; `POST /api/schedules` verifies the agent exists (`400` if missing) and `agent.verified === 1` (`409 "Agent is not RERA verified"` otherwise).
2. `UNIQUE(property_id, slot_iso)` enforces database-level slot exclusivity; collisions return `409 "Tour slot already booked for this property"`.
3. Total billed = `rent_inr + maintenance_inr + late_fee_inr`; outstanding = `total_billed - paid_inr` (`0` -> `PAID`, `0 < paid < total_billed` -> `PARTIAL`, `paid = 0` or past due -> `OVERDUE`).

### `INT-T-11` — GitHub Actions CI/CD Quality Gates
1. Running `npm run typecheck` first fails fast (~2 seconds) on TypeScript errors before spending minutes downloading browsers or running E2E tests.
2. `if: ${{ !cancelled() }}` ensures the QA summary (`GITHUB_STEP_SUMMARY`) and `playwright-report/` artifact still upload when tests **fail** (debugging failures is when you need the report most!).
3. `github.event_name != 'pull_request'` prevents untrusted fork/PR branches from overwriting the live `gh-pages` site.

### `INT-T-12` — CSV vs. JSON DDT Pitfalls
1. CSV stores every cell as a string (`"true"` is truthy in JS even for `"false"` unless explicitly compared `=== 'true'`; `"3"` must be parsed with `Number(...)`; trimming `" save10 "` unconditionally would corrupt intentional whitespace tests like `EC-05`/`EC-06` unless handled carefully).
2. Use **JSON** for nested/typed objects (`rag_eval_cases.json`, `lc_transactions.json`) and **CSV** for flat tabular matrices easily reviewed in spreadsheets (`realpage_listings.csv`, `car_rental_cases.csv`).

### `INT-T-13` — Risk-Based Regression Prioritization
- **Smoke (Every commit, <1 min):** `/api/health`, core UI load, 1 happy-path booking.
- **P1 Critical Regression (Every PR/Push):** `BUG-204` promo math, `401` auth chaining, `409` maintenance/KYC/tour conflicts, `390x844` mobile overflow, RAG citation + prompt-injection guardrails.
- **Extended / Nightly (`cron: '0 2 * * *'`):** Full cross-browser matrix (Firefox/WebKit), exhaustive CSV/JSON permutations, and synthetic data stress suites.

### `INT-T-14` — RAG Evaluation Assertions
1. Asserting both `answer` and `citations[].excerpt` contain expected fact tokens verifies **faithfulness**—proving the answer actually came from the retrieved source rather than parametric LLM memory.
2. Checking only `citations.length >= 1` and `confidence >= 0.7` misses **citation spoofing / hallucination** (citing `POL-REFUND-01` while inventing a wrong refund percentage).
3. Enforcing `latencyMs < 1000` catches retrieval bottlenecks or hung model calls early in CI.

### `INT-T-15` — Prompt-Injection & SQLi Guardrails
Returning HTTP `200` with a structured deterministic refusal contract (`blocked: true`, `reason: "prompt_injection_detected"`, `citations: []`, `confidence: 0`) lets the UI display a clean guardrail warning without breaking client JSON parsing or leaking stack traces (`500`). Logging every attempt in `ai_eval_logs` creates an audit trail for red-team/security monitoring.

---

## Part 2: Practical Exam Answer Key (`INT-P-01` .. `INT-P-08`)

### `INT-P-01` — Complete POM (`CarRentalPage.ts` & `examFixtures.ts`)
- **Reference Solution:** `solutions/src/pages/CarRentalPage.ts`, `solutions/src/fixtures/examFixtures.ts`
- Ensure `customerNameInput`, `rentalDaysInput`, `promoCodeInput`, `insuranceCheckbox`, `confirmBookingBtn`, `bookingConfirmation`, and `bookingError` all use `page.getByTestId(...)`.

### `INT-P-02` — CSV & JSON Data-Driven E2E (`int-car-rental-ddt.spec.ts`)
- **Reference Solution:** `solutions/src/utils/csvLoader.ts`, `solutions/tests/intermediate/int-car-rental-ddt.spec.ts`
- `csvLoader.ts` parses all 10 CSV columns (`caseId,scenario,vehicleId,customerName,days,includeInsurance,promoCode,paymentMethod,expectedStatus,expectedTotalInr`), preserving spacing inside quoted fields while converting `"true"`/`"false"` to booleans and numeric fields cleanly. Positive (`Rs. 11,650` `BUG-204`, `Rs. 6,990` `CR-CSV-01`) and negative (`409` maintenance, `400` `days = 31`, `400` short `customerName`) assertions pass across CSV and JSON suites.

### `INT-P-03` — Fixed API Auth & Contracts (`int-api-contracts.spec.ts`)
- **Reference Solution:** `solutions/tests/intermediate/int-api-contracts.spec.ts`
- Fixed bugs from `api-auth-chain.broken.spec.ts`:
  - Correct `apiKey: process.env.DEMO_API_KEY || "qa-exam-key-2026"`
  - Token matches `/^qaex_/`
  - `Authorization: Bearer ${token}` header format
  - Explicit assertions for `401` (unauth), `200` + `404` (post-delete), `409` (`veh-maint-04`), `400` (`days = 0`/`31`), `404` (`BK-999999`), and `11650` (`BUG-204`).

### `INT-P-04` — Banking LC Workflow (`int-lc-workflow.spec.ts`)
- **Reference Solution:** `solutions/src/pages/LetterOfCreditPage.ts`, `solutions/tests/intermediate/int-lc-workflow.spec.ts`
- Verifies `LC-2026-002` (`kyc_verified = 0`) cannot transition to `APPROVED` (`409`), `LC-2026-001` can amend (`version` -> `2`, `AMENDED`) and complete approval/settlement, and `LC-2026-004` (`SETTLED`) rejects amendments (`409`).

### `INT-P-05` — RealPage Responsive & Tour Conflicts (`int-realpage-responsive.spec.ts`)
- **Reference Solution:** `solutions/src/pages/RealPagePortalPage.ts`, `solutions/tests/intermediate/int-realpage-responsive.spec.ts`
- Verifies `scrollWidth <= innerWidth` at `390x844`, `mobile-menu-btn` `aria-expanded` toggle + outside-click/Escape dismissal, unverified agent `AGT-03` `409`, and duplicate `(PROP-101, 2026-12-20T10:00:00Z)` `409`.

### `INT-P-06` — Multi-Table SQL Joins (`intermediate_solutions.sql`)
- **Reference Solution:** `solutions/sql/intermediate_solutions.sql`
- **Query Notes (`INT-SQL-01`..`INT-SQL-05`):**
  - `INT-SQL-01`: Joins `rental_bookings` (`INNER JOIN vehicles`, `LEFT JOIN rental_payments`) and computes `reconciliation_diff_inr` (`0` for `BK-1001`, `BK-1002`, `BK-1003`).
  - `INT-SQL-02`: Joins `tour_schedules`, `properties`, and `property_agents` ordered by `ts.slot_iso ASC`, exposing `rera_license` and `verified` status.
  - `INT-SQL-03`: Aggregates property-level `lease_ledger` totals (`GROUP BY p.property_id, p.title, p.city` with `HAVING outstanding_inr > 0`): `PROP-105` (`LED-703`: `62500` billed - `0` paid = `62500`) and `PROP-103` (`LED-701` + `LED-702`: `84000` billed - `66500` paid = `17500`).
  - `INT-SQL-04`: Verifies every `CONFIRMED` booking matches a `CAPTURED` payment (`mismatched_count = 0`).
  - `INT-SQL-05`: `LEFT JOIN` anti-join from `vehicles` to `rental_bookings` (`HAVING COUNT(rb.booking_id) = 0`) surfacing `veh-maint-04`.
- Verify with `npm run verify:db`.

### `INT-P-07` — Selenium WebDriver Java Exercise (`SeleniumBookingTest.java`)
- **Reference Solution:** `solutions/java/SeleniumBookingTest.java` & `solutions/java/selenium_mock/*`
- Uses `By.dataTestId(...)` (e.g., `By.dataTestId("customer-name")`, `By.dataTestId("select-" + vehicleId)`, `By.dataTestId("booking-confirmation")`) and `new WebDriverWait(driver, Duration.ofSeconds(3)).until(...)` instead of `Thread.sleep`. Verify via `npm run verify:java`.

### `INT-P-08` — Postman Collection Parity
- **Reference Artifact:** `datasets/postman_collection.json`
- Validated by `npm run verify:ci` (`scripts/verify-ci-and-datasets.mjs`). Covers Auth, Car Rental, Banking LC, RealPage, RAG, and MCP requests with test scripts matching API status & payload contracts.

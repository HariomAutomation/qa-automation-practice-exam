# Intermediate Theory Exam — QA Automation Engineer (`INT-T-01` .. `INT-T-15`)

**Target Time:** 60 minutes  
**Scoring:** 15 questions × 2 points = **30 points**  
**Instructions:** Answer every question in detail, referencing exact architectural patterns, status codes, SQL joins/dialects, and domain rules. Check `exam/02_intermediate/ANSWER_KEY.md` after completing the section.

---

### `INT-T-01` — Page Object Model (POM) Architecture & Maintainability
Compare a raw Playwright spec (calling `page.locator(...)` directly in every test) against our modular POM hierarchy (`BasePage` + `CarRentalPage`, `LetterOfCreditPage`, `RealPagePortalPage`, `AiAssistantPage`). Why should Page Object methods accept typed input objects (such as `BookingFormInput`) and return `Locator` references for assertions rather than burying all `expect(...)` calls inside every action?

### `INT-T-02` — Custom Playwright Fixtures (`test.extend<QaFixtures>`)
Explain how `test.extend<QaFixtures>` works in `solutions/src/fixtures/examFixtures.ts`:
1. What are the advantages of custom fixtures over `test.beforeEach` hooks when injecting `carRentalPage`, `letterOfCreditPage`, `realPagePortalPage`, and `aiAssistantPage`?
2. How does the `await use(pageObject)` lifecycle support automatic setup before a test and deterministic teardown afterwards?

### `INT-T-03` — Parallel Execution, Sharding, Retries & Failure Diagnostics
Inspect `playwright.config.ts` in both `playwright-ts-ai-qa-framework` and this exam sandbox:
1. Why does `playwright-ts-ai-qa-framework` use `fullyParallel: true`, whereas this SQLite-backed exam sandbox configures `fullyParallel: false` and `workers: 1`?
2. Explain how `--shard=1/2` and `--shard=2/2` split CI work across runners.
3. Explain the purpose of `trace: 'on-first-retry'`, `screenshot: 'only-on-failure'`, `video: 'retain-on-failure'`, and `forbidOnly: Boolean(process.env.CI)`.

### `INT-T-04` — REST API Contract & Arithmetic Invariant Validation (`contractValidator.ts`)
Explain what `assertVehicleContract` and `assertBookingContract` verify beyond HTTP `200`/`201`. Specifically, why must an automated API contract check assert `booking.pricing.totalInr === baseFare + insuranceFee - discountInr`, `Number.isNaN(Date.parse(booking.createdAt)) === false`, and regex ID patterns (`/^BK-\d+$/`)?

### `INT-T-05` — Bearer Token Authentication Chaining (`EC-13`) & `401` vs `403` vs `409`
Walk through the authentication chaining flow (`POST /api/auth/token` -> `DELETE /api/bookings/:bookingId` or `POST /api/lcs/:lcId/transition`):
1. Why must tests verify **both** the unauthenticated `401` rejection and the authenticated `200` + `404` post-delete check?
2. Explain the semantic difference between **`401 Unauthorized`**, **`403 Forbidden`**, and **`409 Conflict`** across Car Rental, Banking LC, and RealPage endpoints.

### `INT-T-06` — SQL Joins, Aggregation & Transaction Isolation (MySQL / SQL Server / SQLite)
Suppose you need to reconcile Car Rental payments and RealPage lease balances:
1. When should you use `INNER JOIN` vs `LEFT JOIN` (e.g., finding `properties` with zero scheduled tours vs joining `rental_bookings` to `rental_payments`)?
2. Why is `COALESCE(SUM(...), 0)` critical when aggregating outer-joined rows?
3. Compare transaction isolation and concurrency across **MySQL (InnoDB `REPEATABLE READ`)**, **SQL Server (`READ COMMITTED` / `SNAPSHOT`)**, and **SQLite (`WAL` + `busy_timeout = 5000`)**.

### `INT-T-07` — Foundational Selenium WebDriver (Java) POM & Synchronization
Compare how synchronization works in **Selenium WebDriver (Java)** vs **Playwright (TypeScript)**:
1. Why does clicking a dynamically rendered element in Selenium often throw `NoSuchElementException` or `ElementClickInterceptedException` without `WebDriverWait`?
2. How does `WebDriverWait.until(...)` solve flaky timing, and how do you structure a clean Java Page Object using `By` locators?

### `INT-T-08` — Cross-Browser & Mobile-Responsive Web Testing (`EC-09`)
In `RealPage` and `Car Rental` responsive testing at **`390x844`**:
1. What does `document.documentElement.scrollWidth <= window.innerWidth` detect, and why is it superior to visually guessing layout fit?
2. How do you test an accessible mobile navigation drawer (`#mobile-menu-btn` / `aria-expanded`) for open, outside-click close, and keyboard `Escape` close?
3. Why run cross-browser gates on **Chromium**, **Firefox**, and **WebKit**?

### `INT-T-09` — Domain 2: Federal Bank Letter of Credit (LC) State Machine & Compliance
In the **Federal Bank Letter of Credit** workflow (`app/server.mjs` & `db/schema.sql`):
1. Trace the valid state transitions from `DRAFT` through `SETTLED` (including `AMENDED` and `REJECTED`).
2. Why does transitioning `LC-2026-002` (`kyc_verified = 0`) to `APPROVED` return `409 Conflict`?
3. Why is `amount_minor` stored as an integer (minor currency units such as paise/cents) instead of a floating-point `REAL`/`DOUBLE`?

### `INT-T-10` — Domain 3: RealPage Property Management Rules
In the **RealPage Property Management** module:
1. What regex and business gate enforce RERA compliance on `POST /api/agents` and `POST /api/schedules`?
2. How does `UNIQUE(property_id, slot_iso)` on `tour_schedules` prevent double-booking conflicts, and what HTTP status code is returned on collision?
3. Explain how `lease_ledger` computes outstanding balance (`rent_inr + maintenance_inr + late_fee_inr - paid_inr`) and distinguishes `PAID`, `PARTIAL`, and `OVERDUE`.

### `INT-T-11` — GitHub Actions CI/CD Quality Gates (`playwright.yml` & `qa-exam-ci.yml`)
Analyze the reference GitHub Actions workflow:
1. Why run `npm run typecheck` **before** installing Playwright browsers and executing tests?
2. Why do the `qa:summary >> "$GITHUB_STEP_SUMMARY"` and `actions/upload-artifact@v4` steps use `if: ${{ !cancelled() }}` instead of default `success()`?
3. Why does the `peaceiris/actions-gh-pages@v4` deployment step include `&& github.event_name != 'pull_request'`?

### `INT-T-12` — CSV vs. JSON Data-Driven Testing & Type Coercion Pitfalls
Compare `datasets/car_rental_cases.json` with `datasets/car_rental_cases.csv` (`csvLoader.ts`):
1. What common bugs occur when parsing CSV test datasets (e.g., `"true"`/`"false"` strings vs booleans, `"3"` vs number `3`, quoted fields with commas, or whitespace around `" save10 "`)?
2. When is JSON preferred over CSV for nested test payloads, and when is CSV better for QA/BA collaboration (e.g., `realpage_listings.csv`)?

### `INT-T-13` — Risk-Based Regression Prioritization (`EC-01` .. `EC-13`)
You have 200+ TestLink/BDD scenarios across three domains and a 15-minute CI budget. How do you classify tests into **Smoke**, **P1 Critical Regression**, and **Extended / Nightly** tiers using risk-based analysis (`EC-01`..`EC-13`, `BUG-204`, KYC gating, and RAG guardrails)?

### `INT-T-14` — RAG Evaluation Assertions & Anti-Hallucination Design (`assertRagGroundedness`)
Examine `assertRagGroundedness(response, expectedDocId, expectedFactTokens)`:
1. Why does it assert **both** `answer` and `citations[].excerpt` contain every expected fact token?
2. What failure mode would slip past if you only checked `citations.length >= 1` and `response.confidence >= 0.7`?
3. Why enforce a latency SLA (`latencyMs < 1000`) alongside groundedness?

### `INT-T-15` — Prompt-Injection & SQLi Guardrail Behavior (`POST /api/rag/query`)
Why does `POST /api/rag/query` return HTTP **`200`** with `{ blocked: true, reason: "prompt_injection_detected", citations: [], confidence: 0 }` (and render a safe refusal in UI) rather than crashing with `500` or echoing the raw prompt? How does persisting blocked attempts in `ai_eval_logs` assist security auditing?

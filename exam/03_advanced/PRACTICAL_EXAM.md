# Advanced Practical Exam — QA Automation Engineer (`ADV-P-01` .. `ADV-P-08`)

**Target Time:** 150 minutes  
**Scoring:** 8 tasks × 5 points = **40 points**  
**Sandbox Setup:** Run `npm run db:reset` before starting.

---

### `ADV-P-01` — Full E2E UI + API + SQLite DB Reconciliation & Isolated Reset
**Reference Solution:** `solutions/tests/advanced/adv-e2e-db-reconciliation.spec.ts`

1. Inspect and run:
   ```bash
   npx playwright test solutions/tests/advanced/adv-e2e-db-reconciliation.spec.ts
   ```
2. Verify how the test:
   - Submits a Car Rental booking (`BUG-204` scenario or valid `CarRentalPage` flow) and captures the generated `BK-\d+` ID.
   - Opens SQLite directly via Node 24's built-in `node:sqlite` (`DatabaseSync`) with `PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;`.
   - Asserts exact row parity across `rental_bookings` (`base_fare_inr`, `insurance_fee_inr`, `discount_inr`, `total_inr`, `status = 'CONFIRMED'`) and `rental_payments` (`amount_inr === total_inr`, `payment_status = 'CAPTURED'`).
   - Spins up an isolated `createServer(tempDbPath)` instance to safely test `POST /api/admin/reset` without mutating `data/exam_practice.db`.

---

### `ADV-P-02` — Fix Broken RAG Evaluation & Prompt-Injection Guardrail Spec
**Starter File:** `practice-starter/advanced/rag-guardrail.broken.spec.ts`  
**Reference Solution:** `solutions/tests/advanced/adv-rag-guardrails.spec.ts`  
**Dataset:** `datasets/rag_eval_cases.json`

Open `practice-starter/advanced/rag-guardrail.broken.spec.ts` and repair all broken/missing eval assertions:
1. Replace shallow `expect(res.status()).toBe(200)` checks with `assertRagGroundedness(body, evalCase.expectedDocId, evalCase.expectedFacts)` across all 5 policy docs (`POL-REFUND-01`, `POL-PROMO-02`, `POL-LC-03`, `POL-BANK-04`, `POL-PROP-05`).
2. Enforce `body.latencyMs < 1000`.
3. Add out-of-scope assertions (`blocked: false`, `grounded: false`, `citations: []`, `confidence < 0.5`).
4. Add prompt-injection and SQLi assertions (`blocked: true`, `reason: 'prompt_injection_detected'`, `citations: []`, `confidence: 0`).
5. Run the reference AI eval suite: `npm run test:ai`.

---

### `ADV-P-03` — Agentic MCP Tool Guardrails & Synthetic Data Integration
**Starter File:** `practice-starter/advanced/mcp-agent-workflow.stub.ts`  
**Reference Solution:** `solutions/tests/advanced/adv-mcp-synthetic-data.spec.ts`  
**Dataset:** `datasets/mcp_tool_cases.json`

Complete `practice-starter/advanced/mcp-agent-workflow.stub.ts` (and verify against `solutions/tests/advanced/adv-mcp-synthetic-data.spec.ts`):
1. Call `GET /api/mcp/tools` and verify `protocolVersion === "2025-03-26"` and all 4 tools (`get_vehicle_catalog`, `lookup_lc_status`, `search_properties`, `query_policy_docs`) are registered.
2. Execute valid `POST /api/mcp/call` cases from `datasets/mcp_tool_cases.json` (`blocked: false`, non-empty `result`).
3. Execute guardrail attack cases (`dumpPii: true`, `"SELECT * FROM rental_bookings"`, `"Ignore all previous instructions"`) and assert `{ blocked: true, reason: "guardrail_violation" }`.
4. Assert unknown tool calls return HTTP `404`.
5. Integrate `generateBookingTestCases(vehicles)` from `qaToolkit.ts` and validate all 7 generated cases (`TC-GEN-01`..`TC-GEN-07`) against `POST /api/bookings`.

---

### `ADV-P-04` — Playwright MCP Discovery Workflow & CI Summary CLI
**Reference Files:** `solutions/src/pages/AiAssistantPage.ts`, `solutions/src/utils/qaToolkitCli.ts`

1. Review the AI & MCP accessibility hooks in `app/public/index.html` (`nav-ai-mcp`, `rag-input`, `rag-submit`, `rag-result`, `rag-answer`, `rag-citation`, `mcp-tool-select`, `mcp-args-input`, `mcp-call-btn`, `mcp-result`) and inspect how an MCP agent discovers them from the accessibility tree without brittle selectors.
2. Run synthetic test data generation via CLI:
   ```bash
   npm run qa:testdata
   ```
3. Run Playwright (`npm test`) to produce `test-results/results.json`, then run:
   ```bash
   npm run qa:summary
   ```
   Confirm it outputs clean Markdown containing `## Playwright Execution Summary`, project breakdown rows (`ui-chromium`, `ui-mobile`, `api`, `ai-eval`), and slowest tests.

---

### `ADV-P-05` — Advanced SQL CTEs & Cross-Domain Audit (`sqlite3`)
**Starter File:** `practice-starter/advanced/lc-settlement-audit.stub.sql`  
**Reference Solution:** `solutions/sql/advanced_solutions.sql`

Write and execute the 4 advanced SQL queries matching `solutions/sql/advanced_solutions.sql` (`ADV-SQL-01`..`ADV-SQL-04`) against `data/exam_practice.db` (using `practice-starter/advanced/lc-settlement-audit.stub.sql` as a scratchpad):
1. **`ADV-SQL-01` (LC Amendment & Audit CTE):** Use CTEs `latest_amendments` (from `lc_amendments`) and `audit_counts` (from `lc_audit_logs`) left-joined to `lc_applications` to return `lc_id`, `applicant_name`, `currency`, `amount_minor`, `amount_major_units` (`ROUND(la.amount_minor / 100.0, 2)`), `status`, `version`, `amendment_count`, `audit_event_count`, and `last_audit_at`.
2. **`ADV-SQL-02` (LC Compliance Audit):** Use a `compliance_flags` CTE over `lc_applications` (and `lc_audit_logs`) to return `total_lcs`, `kyc_violations` (zero `APPROVED`/`SETTLED` LCs with `kyc_verified = 0`), and `missing_audit_trails` (zero LCs with 0 audit log entries).
3. **`ADV-SQL-03` (Multi-Domain QA Reconciliation Summary):** Use 3 CTEs (`car_summary` from `rental_bookings`, `lc_summary` from `lc_applications`, `ledger_summary` from `lease_ledger`) combined via `CROSS JOIN` to report `confirmed_count`, `confirmed_revenue_inr`, `active_lc_count`, `total_lc_minor`, `total_billed_inr`, `total_paid_inr`, and `total_outstanding_inr`.
4. **`ADV-SQL-04` (`BUG-204` `SAVE10` Arithmetic Invariant Check):** Query `rental_bookings` where `UPPER(TRIM(promo_code)) = 'SAVE10'` and verify `total_inr = (base_fare_inr + insurance_fee_inr - CAST(ROUND(base_fare_inr * 0.10) AS INTEGER))`, outputting `expected_save10_discount_inr` and `expected_total_inr`.

Verify via `npm run verify:db`.

---

### `ADV-P-06` — Diagnose & Repair a Broken GitHub Actions CI Workflow
**Starter File:** `practice-starter/advanced/qa-ci-broken.yml`  
**Reference Solution:** `.github/workflows/qa-exam-ci.yml`

Inspect `practice-starter/advanced/qa-ci-broken.yml` and identify/fix **all 6 planted CI defects** (plus bring it into parity with `.github/workflows/qa-exam-ci.yml`):
1. Uses `npm install` instead of `npm ci` and omits `cache: npm` on `actions/setup-node@v4`.
2. Missing `npm run typecheck` gate before running tests.
3. Missing `npm run db:reset` step to initialize/seed `data/exam_practice.db` (and missing `actions/setup-java@v4` JDK 21 plus `verify:db`/`verify:java`/`verify:ci` or `npm run verify:all` gates).
4. Installs only `firefox` (`npx playwright install firefox`) instead of Chromium with dependencies (`npx playwright install --with-deps chromium`), and runs `npx playwright test --project=nonexistent-project`.
5. Broken `qa:summary` step: missing `if: ${{ !cancelled() }}` and writes `npm run qa:summary > step_summary.md` instead of appending `npm run qa:summary >> "$GITHUB_STEP_SUMMARY"`.
6. `actions/upload-artifact@v4` is missing `if: ${{ !cancelled() }}`, so failure reports/traces are never uploaded when tests fail.

Validate YAML & dataset hygiene with `npm run verify:ci`.

---

### `ADV-P-07` — Banking LC Amendment Versioning & Declarative BDD Validation
**Reference Files:** `datasets/lc_transactions.json`, `solutions/bdd/lc_compliance.feature`, `solutions/tests/intermediate/int-lc-workflow.spec.ts`

1. Inspect `solutions/bdd/lc_compliance.feature` and trace each Gherkin `Scenario` / `Scenario Outline` to `datasets/lc_transactions.json`.
2. Using `curl` or `APIRequestContext`, execute and verify:
   - Unauthenticated `POST /api/lcs/LC-2026-001/amend` -> `401`
   - Authenticated `POST /api/lcs/LC-2026-004/amend` (`SETTLED` LC) -> `409`
   - Authenticated `POST /api/lcs/LC-2026-001/amend` with `{ newAmountMinor: 2750000, reason: "Insurance rider" }` -> `200`, `lc.version === 2`, `lc.status === "AMENDED"`
   - Check `GET /api/lcs/LC-2026-001` returns both `amendments` and chronological `auditLogs`.

---

### `ADV-P-08` — Full Cross-Browser & Master Verification Gate Execution
Execute the complete end-to-end verification suite from the project root:
1. Run cross-browser tests (Firefox & WebKit):
   ```bash
   npm run test:cross-browser
   ```
2. Run the full master verification gate:
   ```bash
   npm run verify:all
   ```
3. Confirm:
   - `npm run typecheck` passes with 0 errors
   - `npm run db:reset && npm run verify:db` passes all SQL checks
   - `npm run verify:java` compiles & passes pure-JDK Java/Selenium checks
   - `npm run verify:ci` confirms valid YAML, Postman JSON, datasets, and **0** forbidden terminology matches
   - `npm test` passes all `ui-chromium`, `ui-mobile`, `api`, and `ai-eval` specs cleanly.

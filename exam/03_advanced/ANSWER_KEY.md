# Advanced Answer Key & Explanations (`ADV-T-01` .. `ADV-T-15` & `ADV-P-01` .. `ADV-P-08`)

---

## Part 1: Theory Exam Answer Key (`ADV-T-01` .. `ADV-T-15`)

### `ADV-T-01` — Advanced SQL Auditing & Restart-Safe IDs
1. **CTEs & Window Functions:** CTEs break complex multi-table audits into readable stages (e.g., summarizing `lc_amendments` before joining `lc_applications`). Window functions (`ROW_NUMBER() OVER (PARTITION BY lc_id ORDER BY log_id DESC)`, `SUM(...) OVER (PARTITION BY property_id ORDER BY billing_month)`) compute rankings and running balances **without collapsing detail rows** like `GROUP BY` does.
2. **Restart-Safe IDs:** Querying `COALESCE(MAX(CAST(SUBSTR(booking_id, 4) AS INTEGER)), 1000) + 1` inside the SQLite write transaction ensures IDs never reset to `BK-1001` after server restarts. By contrast, MySQL `AUTO_INCREMENT` and SQL Server `IDENTITY(1,1)` persist sequence counters in engine metadata automatically (for numeric PKs).
3. **Isolated Reset:** `POST /api/admin/reset` drops and recreates all 12 tables. Running it against the shared `webServer` DB mid-suite would wipe rows created by parallel or preceding tests; spinning up `createServer(tempDbPath)` isolates the destructive test completely.

### `ADV-T-02` — Banking LC Precision, Versioning & Audit Logs
1. `amount_minor` (`INTEGER`) avoids decimal drift (`1800000` = `$18,000.00`); `version` increments atomically with every amendment row in `lc_amendments`; and `lc_audit_logs` records an append-only trail (`action`, `actor_role`, `from_status`, `to_status`, `details`, `logged_at`).
2. **Negative Matrix:**
   - Amend `SETTLED` or `REJECTED` LC -> `409`
   - Transition `UNDER_VERIFICATION -> APPROVED` with `kyc_verified = 0` -> `409`
   - Transition `DRAFT -> APPROVED` (skipping verification) -> `409`
   - `newAmountMinor <= 0` or float `12.5` -> `400`
   - Missing/invalid Bearer token -> `401`.

### `ADV-T-03` — CI/CD Quality Gates & Sharding
1. `forbidOnly` blocks accidental `.only` commits; `if: ${{ !cancelled() }}` guarantees Markdown summaries and HTML reports upload even when tests fail; `GITHUB_STEP_SUMMARY` surfaces pass/fail metrics directly in the GitHub Actions run UI; `github.event_name != 'pull_request'` with `force_orphan: true` safely deploys reports to `gh-pages` only on trusted branch runs without bloating Git history.
2. Each GitHub Actions runner job runs in an isolated VM with its own local `data/exam_practice.db` created by `npm run db:reset`, so `--shard=1/2` and `--shard=2/2` never contend on a shared SQLite file.

### `ADV-T-04` — Agentic AI & Playwright MCP Architecture
1. The **accessibility tree** exposes semantic roles, labels, and `data-testid` attributes cleanly, eliminating brittle layout-coupled CSS/XPath guesses (`div > ul > li:nth-child(2)`).
2. Exploratory agent runs are non-deterministic if left as ad-hoc prompts. Committing discovered flows into strict TypeScript POM specs (`solutions/tests/`) ensures repeatable, zero-LLM-cost CI enforcement on every push.

### `ADV-T-05` — MCP Tool-Call Security & Parameterized Guardrails
1. Parameterized queries (`db.prepare('SELECT ... WHERE id = ?').get(id)`) bind inputs as data rather than executable SQL syntax, preventing SQL injection even if an LLM passes malicious arguments.
2. Malicious inputs (`dumpPii`, raw SQL strings, prompt injections) return `{ blocked: true, reason: "guardrail_violation", toolName, latencyMs }`. Calling an unregistered `toolName` returns HTTP `404`.

### `ADV-T-06` — Advanced RAG Evaluation & Partial Hallucinations
1. Naive status (`200`), `citations.length >= 1`, or `confidence >= 0.7` checks pass even when the generated answer contradicts the cited excerpt (`20%` vs `10%`).
2. `assertRagGroundedness` validates **both** `answer` and `citations[].excerpt` contain expected fact tokens (`"10% discount"`, `"350"`, `"3,000"`). Extending golden datasets (`POL-BANK-04`, `POL-PROP-05`) ensures multi-domain regressions are caught automatically.

### `ADV-T-07` — Threat Modeling Across AI & Web Layers
1. **Direct Prompt Injection:** Assert `blocked === true`, `reason === "prompt_injection_detected"`, `citations === []`, `confidence === 0`.
2. **SQLi-via-LLM / MCP:** Assert both `/api/rag/query` and `/api/mcp/call` block `DROP TABLE` / `SELECT * FROM` / `dumpPii` payloads without executing dynamic SQL, and verify table row counts remain intact in SQLite.
3. **XSS in Web Forms:** Enter `<img src=x onerror=alert(1)>` into input fields and assert rendered text uses safe `textContent` escaping with `locator('img').toHaveCount(0)` (zero executed DOM nodes).

### `ADV-T-08` — Synthetic Data & Report Summarization (`qaToolkit.ts`)
1. `generateBookingTestCases(vehicles)` discovers the first `available` and first `!available` vehicle dynamically from `/api/vehicles`, deriving expected fares via `calculateExpectedFare(...)` so catalog price updates never silently break tests.
2. `passRatePct` treats both `passed` and `flaky` (passed on retry) as overall passing outcomes (`((passed + flaky) / total) * 100`), while reporting `flaky` separately so teams track instability. Stripping ANSI color codes (`\u001b[...m`) prevents garbled escape characters inside GitHub Markdown summaries.

### `ADV-T-09` — Enterprise QA Architecture & Metrics Storytelling
- **65% Car Rental Reduction:** Replaced slow manual regression across 80+ workflows with parallel TypeScript POM + API suites in GitHub Actions.
- **50% Banking Manual Reduction:** Shift-left design reviews + risk-based prioritization automated high-risk LC compliance gates (`kyc_verified`, `amount_minor`, transitions) first.
- **Quality Safeguards:** Metrics never come from deleting coverage—traceability (`COVERAGE_MATRIX.md`, `EC-01`..`EC-13`, 200+ TestLink/BDD scenarios) proves high-risk paths remain covered.

### `ADV-T-10` — Cross-Layer Reconciliation
An API handler might return mocked JSON `201` while failing to commit the payment row, applying wrong rounding to the DB column, or silently failing foreign-key persistence. Querying `rental_bookings` + `rental_payments` directly via `node:sqlite` after an E2E booking proves **end-to-end atomic persistence**.

### `ADV-T-11` — Concurrency & Idempotency
- RealPage's `UNIQUE(property_id, slot_iso)` constraint guarantees at most one tour can occupy a slot even under simultaneous requests; the losing transaction catches the constraint violation and returns `409 Conflict`.
- Similarly, server-side availability checks inside a transaction block stale bookings on `veh-maint-04` with `409`. Destructive resets remain idempotent by dropping in reverse FK order and running against `createServer(tempDbPath)`.

### `ADV-T-12` — Eliminating Flakiness
1. `waitForTimeout(ms)` -> replace with web-first `await expect(locator).toBeVisible()` / `toHaveText(...)`.
2. Shared mutable DB state -> use `workers: 1` for shared SQLite or isolated `tempDbPath` per test.
3. Unawaited API calls -> `await Promise.all([page.waitForResponse(...), button.click()])` or wait on confirmation locator.
4. Mobile drawer timing at `390x844` -> assert `aria-expanded` state and `nav` class transition rather than guessing pixel delays.

### `ADV-T-13` — Declarative BDD Governance
Imperative Gherkin couples business specifications to DOM IDs (`#select-veh-sedan-01`), breaking whenever markup changes. Declarative Gherkin expresses **domain intent and business outcomes** (`SAVE10` on base fare, KYC gate blocking `APPROVED`), keeping 200+ scenarios readable for business analysts and stable across refactors.

### `ADV-T-14` — Token Lifecycle & Security Testing
Test the API directly **without** the UI helper to assert `401` on missing/invalid/expired tokens, and verify in UI E2E that `app.js` transparently acquires a token (`POST /api/auth/token`) and retries once on `401` without ever hardcoding bypass logic on the server.

### `ADV-T-15` — Cross-Browser Execution Strategy
`playwright.config.ts` falls back to `/usr/bin/google-chrome` locally for speed unless `CI` or `PLAYWRIGHT_USE_BUNDLED=true` is set. Setting `CROSS_BROWSER=true` runs `ui-firefox` and `ui-webkit` exclusively on UI layout/smoke specs (`beg-ui-smoke.spec.ts`, `int-realpage-responsive.spec.ts`), avoiding redundant browser launches for pure REST `api` specs.

---

## Part 2: Practical Exam Answer Key (`ADV-P-01` .. `ADV-P-08`)

### `ADV-P-01` — E2E UI + API + DB Reconciliation (`adv-e2e-db-reconciliation.spec.ts`)
- **Reference Solution:** `solutions/tests/advanced/adv-e2e-db-reconciliation.spec.ts`
- Confirms `rental_bookings` row matches UI/API pricing (`BUG-204` `11650`), `rental_payments` has `payment_status = 'CAPTURED'` and `amount_inr = 11650`, and isolated `createServer(tempDbPath)` handles `POST /api/admin/reset` cleanly.

### `ADV-P-02` — Fixed RAG Eval & Guardrails (`adv-rag-guardrails.spec.ts`)
- **Reference Solution:** `solutions/tests/advanced/adv-rag-guardrails.spec.ts`
- Validates all 5 policy docs (`POL-REFUND-01`, `POL-PROMO-02`, `POL-LC-03`, `POL-BANK-04`, `POL-PROP-05`) via `assertRagGroundedness`, `<1000ms` latency, out-of-scope safe refusal, and prompt-injection/SQLi blocks.

### `ADV-P-03` — MCP Guardrails & Synthetic Data (`adv-mcp-synthetic-data.spec.ts`)
- **Reference Solution:** `solutions/tests/advanced/adv-mcp-synthetic-data.spec.ts`
- Validates `GET /api/mcp/tools`, parameterized `POST /api/mcp/call`, `guardrail_violation` blocks on `dumpPii`/SQLi/injection, `404` on unknown tools, and all 7 `qaToolkit` generated cases against `/api/bookings`.

### `ADV-P-04` — Playwright MCP & CLI Summary
- `npm run qa:testdata` emits 7 deterministic JSON cases (`TC-GEN-01`..`TC-GEN-07`).
- `npm run qa:summary` parses `test-results/results.json` into a clean Markdown report suitable for `>> "$GITHUB_STEP_SUMMARY"`.

### `ADV-P-05` — Advanced SQL CTEs & Cross-Domain Audit (`advanced_solutions.sql`)
- **Reference Solution:** `solutions/sql/advanced_solutions.sql`
- **Query Notes (`ADV-SQL-01`..`ADV-SQL-04`):**
  - `ADV-SQL-01`: Multi-CTE reconciliation (`latest_amendments` + `audit_counts` left-joined to `lc_applications`), computing `amount_major_units`, `amendment_count`, `audit_event_count`, and `last_audit_at`.
  - `ADV-SQL-02`: `compliance_flags` CTE confirming `kyc_violations = 0` (`APPROVED`/`SETTLED` with `kyc_verified = 0`) and `missing_audit_trails = 0`.
  - `ADV-SQL-03`: Multi-domain `CROSS JOIN` summary (`car_summary`, `lc_summary`, `ledger_summary`) across Car Rental, Banking LC, and RealPage.
  - `ADV-SQL-04`: `BUG-204` `SAVE10` arithmetic invariant verification on `rental_bookings` (`CAST(ROUND(base_fare_inr * 0.10) AS INTEGER)`, confirming `BK-1001` `expected_total_inr = 6990`).
- Verify via `npm run verify:db`.

### `ADV-P-06` — Repaired GitHub Actions CI (`.github/workflows/qa-exam-ci.yml`)
- **Reference Solution:** `.github/workflows/qa-exam-ci.yml`
- **6 Planted Defects Fixed from `practice-starter/advanced/qa-ci-broken.yml`:**
  1. Replaced `npm install` with `npm ci` and added `cache: npm` on `actions/setup-node@v4`.
  2. Added `npm run typecheck` before running Playwright tests.
  3. Added `npm run db:reset` (plus `actions/setup-java@v4` JDK 21 and `verify:db`/`verify:java`/`verify:ci` via `npm run verify:all`).
  4. Replaced `npx playwright install firefox` + `npx playwright test --project=nonexistent-project` with `npx playwright install --with-deps chromium` + `npm run verify:all`.
  5. Added `if: ${{ !cancelled() }}` and redirected `npm run qa:summary >> "$GITHUB_STEP_SUMMARY"` instead of `> step_summary.md`.
  6. Added `if: ${{ !cancelled() }}` on `actions/upload-artifact@v4` (and `.github/workflows/qa-exam-ci.yml` also adds `peaceiris/actions-gh-pages@v4` guarded by `if: ${{ !cancelled() && github.event_name != 'pull_request' }}`).

### `ADV-P-07` — Banking LC Amendments & BDD (`lc_compliance.feature`)
- **Reference Artifacts:** `solutions/bdd/lc_compliance.feature`, `datasets/lc_transactions.json`, `solutions/tests/intermediate/int-lc-workflow.spec.ts`
- Confirms `401` without Bearer token, `409` when amending `SETTLED` `LC-2026-004`, and `version === 2` + `lc_audit_logs` trace on `LC-2026-001`.

### `ADV-P-08` — Cross-Browser & Master Verification Gate
- **Expected Result:** `npm run test:cross-browser` passes on Firefox & WebKit, and `npm run verify:all` exits `0` across TypeScript, SQLite, Java/Selenium, CI/dataset validation, zero forbidden terminology matches, and all Playwright projects (`ui-chromium`, `ui-mobile`, `api`, `ai-eval`).

# QA Automation Engineer — Beginner-to-Advanced Practice Exam & Local Sandbox

Welcome to your self-contained **QA Automation Engineer** theory, practical, and technical practice environment. Every question, hands-on lab, dataset, SQL query, Java exercise, CI workflow, and AI/MCP evaluation task in this repository is directly grounded in your resume, portfolio artifacts, and Playwright TypeScript framework—covering **Car Rental (DriveFlow)**, **Banking Letter of Credit (Federal Bank)**, **Property Management (RealPage)**, and **RAG / LLM / Agentic MCP QA**.

---

## 1. Architecture Overview

```text
qa enigeer exam/
├── README.md                          # This self-practice guide, setup, commands & scoring rubric
├── COVERAGE_MATRIX.md                 # 100% traceability from resume/portfolio/framework to Exam IDs
├── package.json                       # Dependencies & pinned npm verification scripts
├── tsconfig.json                      # Strict TypeScript config (checks solutions/** & playwright.config.ts)
├── playwright.config.ts               # Projects: ui-chromium, ui-mobile, api, ai-eval (+ cross-browser)
├── .env.example                       # Default PORT=4185, HOST=127.0.0.1, DB_PATH, DEMO_API_KEY
├── .github/workflows/qa-exam-ci.yml   # Reference GitHub Actions CI workflow
├── db/
│   ├── schema.sql                     # 12-table SQLite schema with FKs & CHECK constraints
│   ├── seed.sql                       # Deterministic seed data across all 3 domains + policy docs
│   └── reset-db.mjs                   # Idempotent DB initializer/resetter via node:sqlite
├── app/
│   ├── server.mjs                     # Node 24 HTTP + node:sqlite REST, RAG & MCP backend
│   └── public/                        # Responsive multi-domain practice UI (zero overflow at 390x844)
├── datasets/                          # JSON, CSV, and Postman v2.1 test datasets
├── exam/
│   ├── 01_beginner/                   # BEG-T-01..15, BEG-P-01..08, ANSWER_KEY.md
│   ├── 02_intermediate/               # INT-T-01..15, INT-P-01..08, ANSWER_KEY.md
│   └── 03_advanced/                   # ADV-T-01..15, ADV-P-01..08, ANSWER_KEY.md
├── practice-starter/                  # Starter stubs & intentionally broken files for hands-on practice
│   ├── beginner/
│   ├── intermediate/
│   └── advanced/
├── solutions/                         # Complete runnable TypeScript, SQL, Java & BDD reference solutions
│   ├── src/                           # BasePage, domain POMs, examFixtures, csvLoader, contractValidator, qaToolkit
│   ├── tests/                         # beginner/, intermediate/, advanced/ Playwright specs
│   ├── sql/                           # beginner_solutions.sql, intermediate_solutions.sql, advanced_solutions.sql
│   ├── java/                          # Pure-JDK selenium_mock + BuggyFareCalculatorFixed + SeleniumBookingTest
│   └── bdd/                           # car_rental_booking.feature, lc_compliance.feature
└── scripts/                           # Automated verification scripts (verify-db, verify-java, verify-ci, verify-all)
```

---

## 2. Prerequisites

Verified local toolchain:
- **Node.js `v24+`** (uses built-in `node:sqlite` `DatabaseSync`, `node:http`, `node:test`, and native TypeScript type-stripping for CLI tools)
- **npm `11+`**
- **SQLite CLI (`sqlite3`)** for interactive SQL practice (`data/exam_practice.db`)
- **Java JDK 21 (`javac` / `java`)** — Core Java and foundational Selenium WebDriver labs compile and run with **pure JDK** against `solutions/java/selenium_mock/` (zero Maven or external JAR setup needed)
- **Playwright browsers** (cached Playwright Chromium/Firefox/WebKit or system `/usr/bin/google-chrome`; set `PLAYWRIGHT_USE_BUNDLED=true` to force Playwright-bundled Chromium)

---

## 3. Starting & Resetting the Local Sandbox

1. **Install dependencies (first time only):**
   ```bash
   npm install
   ```

2. **Initialize or reset the seeded SQLite database (`data/exam_practice.db`):**
   ```bash
   npm run db:reset
   ```
   `db/reset-db.mjs` executes `PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;`, drops tables in reverse foreign-key order, applies `db/schema.sql`, and loads `db/seed.sql`.

3. **Start the practice web UI + REST/RAG/MCP backend (`http://127.0.0.1:4185`):**
   ```bash
   npm run demo:server
   ```
   - UI Portal: `http://127.0.0.1:4185/`
   - Health Check: `GET http://127.0.0.1:4185/api/health`
   - Default Sandbox API Key (`DEMO_API_KEY`): `qa-exam-key-2026` (username: `qa-automation`)

4. **Reset database via API (for isolated test instances or manual teardown):**
   - First request a Bearer token via `POST /api/auth/token` with `{"username":"qa-automation","apiKey":"qa-exam-key-2026"}`.
   - Then send `POST /api/admin/reset` with `Authorization: Bearer <token>`.
   - Note: Automated suites use isolated `createServer(tempDbPath)` instances for destructive resets so the main `webServer` database is never mutated mid-run.

5. **Interactive SQL Practice with `sqlite3`:**
   ```bash
   sqlite3 data/exam_practice.db
   ```
   Remember to run `PRAGMA foreign_keys = ON;` in interactive sessions when testing `INSERT`/`DELETE` constraints.

---

## 4. How to Take Each Exam Level

Each level contains **15 Theory/Conceptual/Scenario questions (`*-T-01`..`15`)** and **8 Practical/Technical hands-on tasks (`*-P-01`..`08`)**, totaling **69 exam items**:

1. **Read & Answer Theory First:**
   - Open `exam/<level>/THEORY_EXAM.md` and write your answers on paper or in a scratch note before looking at `exam/<level>/ANSWER_KEY.md`.
2. **Complete Practical Labs Using `practice-starter/`:**
   - Open `exam/<level>/PRACTICAL_EXAM.md`.
   - Work directly inside the referenced files under `practice-starter/<level>/` (or run SQL queries against `data/exam_practice.db` and API requests against `http://127.0.0.1:4185`).
   - Do **not** modify `solutions/**` while attempting a task—use `solutions/**` and `ANSWER_KEY.md` afterwards to compare your implementation and explanations.
3. **Note on `tsconfig.json` & `playwright.config.ts`:**
   - Broken/incomplete starter files under `practice-starter/**` are intentionally excluded from `npm run typecheck` and `npm test` so the reference verification suite always runs cleanly.
   - To compile your Java starter files against the mock Selenium interfaces from the project root:
     ```bash
     javac -cp solutions/java practice-starter/beginner/BuggyFareCalculator.java
     javac -cp solutions/java practice-starter/intermediate/SeleniumLocatorExercise.java
     ```
   - To run a modified TypeScript starter spec temporarily with Playwright, pass its explicit path or copy it into a temporary scratch spec outside `practice-starter/` during testing, then clean up.

---

## 5. Verification & Practice Commands (`package.json`)

| Command | Purpose |
| --- | --- |
| `npm run demo:server` | Start local multi-domain UI + REST/RAG/MCP backend on `127.0.0.1:4185` |
| `npm run db:reset` | Drop, recreate, and re-seed `data/exam_practice.db` idempotently |
| `npm run typecheck` | Run strict TypeScript check (`tsc --noEmit`) across `solutions/**` & `playwright.config.ts` |
| `npm test` | Run full Playwright reference suite (`ui-chromium`, `ui-mobile`, `api`, `ai-eval`) |
| `npm run test:ui` | Run Chromium Desktop UI E2E reference specs |
| `npm run test:mobile` | Run Mobile-Responsive (`390x844`) Playwright specs |
| `npm run test:api` | Run REST API contract, auth chaining & boundary specs |
| `npm run test:ai` | Run RAG groundedness, guardrail & MCP tool evaluation specs |
| `npm run test:cross-browser` | Run UI smoke & responsive specs across Firefox & WebKit (`CROSS_BROWSER=true`) |
| `npm run verify:db` | Execute all Beginner, Intermediate & Advanced SQL solution scripts and assert invariants |
| `npm run verify:java` | Compile & execute `solutions/java/**` using pure JDK 21 (`javac`/`java`) |
| `npm run verify:ci` | Validate CI YAML, Postman v2.1 JSON, datasets & zero forbidden role-term matches |
| `npm run verify:all` | Run complete end-to-end Gate verification (typecheck, DB, Java, CI/datasets, Playwright) |
| `npm run qa:testdata` | Generate deterministic valid/boundary/negative booking payloads via `qaToolkitCli.ts` |
| `npm run qa:summary` | Summarize `test-results/results.json` into Markdown (CI `GITHUB_STEP_SUMMARY` format) |

---

## 6. Scoring Rubrics

### Per-Level Scoring (23 Items per Level)
- **Theory Exam (`*-T-01`..`15`, 15 items × 2 points = 30 points):**
  - `2 pts`: Accurate, grounded explanation covering key terms, edge conditions, or dialect/architecture tradeoffs.
  - `1 pt`: Partially correct concept, missing critical boundary, metric, status code, or constraint detail.
  - `0 pts`: Incorrect or contradicts domain/contract rules.
- **Practical Exam (`*-P-01`..`08`, 8 items × 5 points = 40 points):**
  - `5 pts`: Compiles/executes cleanly with zero errors, covers all positive/negative/boundary assertions, and matches DB/API/UI contracts.
  - `3–4 pts`: Core happy path works, but misses edge-case assertions (e.g., `409`/`401`, `SAVE10` base-fare-only math, `390x844` overflow, or citation excerpt checks).
  - `1–2 pts`: Partial implementation with syntax or logic defects.
  - `0 pts`: Fails to run or does not satisfy the task contract.

### Readiness Benchmarks (70 Points per Level / 210 Total)
- **90%+ (63–70 pts/level):** Interview-ready Mastery — strong command of implementation, root-cause analysis, and cross-layer validation.
- **75%–89% (53–62 pts/level):** Proficient — solid fundamentals; review missed edge cases and SQL/API reconciliation patterns.
- **< 75% (< 53 pts/level):** Revisit the `ANSWER_KEY.md` explanations and re-run the `practice-starter/` labs after resetting the DB (`npm run db:reset`).

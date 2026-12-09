# Beginner Theory Exam — QA Automation Engineer (`BEG-T-01` .. `BEG-T-15`)

**Target Time:** 45 minutes  
**Scoring:** 15 questions × 2 points = **30 points**  
**Instructions:** Answer every question concisely in English, citing concrete workflows, boundary values, status codes, or SQL/code patterns where applicable. Check your work against `exam/01_beginner/ANSWER_KEY.md` only after finishing.

---

### `BEG-T-01` — QA Automation Engineer Role, Career Scope & Testing Types
Explain the difference between **Smoke**, **Sanity**, **Regression**, and **End-to-End (E2E)** testing in the context of a **QA Automation Engineer** maintaining an enterprise suite (such as the **80+ Car Rental workflows** at Newgen Technomate, enterprise web sprints at Capgemini, and SLA-driven transaction controls from Accenture). Why can't a team rely solely on manual regression as sprint velocity increases?

### `BEG-T-02` — SDLC vs. STLC & Entry / Exit Criteria
Compare **SDLC** and **STLC**. Then list concrete **Entry Criteria** and **Exit Criteria** for a release gate, referencing how our DriveFlow / QA Sandbox Sprint Test Plan defines release readiness (`npm run typecheck`, `/api/health`, Playwright CI projects, and defect severity thresholds).

### `BEG-T-03` — Shift-Left Testing & Design Reviews in Agile/Scrum
What does **Shift-Left Testing** mean during Agile/Scrum sprint grooming and design reviews? Explain how applying shift-left requirement analysis and risk-based test planning helped reduce manual regression effort by **50%** in the **Federal Bank Letter of Credit (LC)** project.

### `BEG-T-04` — Severity vs. Priority, JIRA Defect Lifecycle & Root-Cause Analysis (`BUG-204`)
Differentiate **Severity** from **Priority** with examples. Then analyze **`BUG-204`**:
- Vehicle: `veh-sedan-01` (Honda City ZX, daily rate `Rs. 2,200`)
- Input: `days = 5`, `includeInsurance = true` (`Rs. 350/day`), `promoCode = "SAVE10"`
- Actual buggy total returned: `Rs. 11,475`
What should the **Severity**, **Priority**, **expected `totalInr`**, and **Root Cause** be in JIRA, and how do you prevent regression of this bug?

### `BEG-T-05` — Boundary Value Analysis (BVA) & Equivalence Partitioning (EP)
Using the Car Rental booking contract (`days` integer `1..30`, `customerName` trimmed length `>= 2`, `promoCode` `"SAVE10"` case-insensitive and trimmed) and the Edge-Case Matrix (`EC-01`..`EC-06`):
1. Identify the valid and invalid equivalence partitions for `days`.
2. List the exact boundary values (`EC-01`..`EC-04`) and expected HTTP status codes.
3. Explain why `"   "` (`EC-05`) and `" save10 "` (`EC-06`) must be tested explicitly.

### `BEG-T-06` — TestLink Test Case Management & Traceability
In the RealPage Property Management platform, **200+ structured test cases** were maintained in **TestLink** alongside JIRA sprint stories. What essential fields belong in a structured TestLink test case, and how do you maintain bidirectional traceability between sprint acceptance criteria, manual test cases, and automated Playwright specs?

### `BEG-T-07` — Git & GitHub Fundamentals for QA Automation Engineers
Explain a clean Git workflow for adding a new Playwright regression spec:
1. Why should work happen on a feature branch instead of committing directly to `main`?
2. What is the difference between `npm install` and `npm ci` in GitHub Actions CI?
3. How do you resolve a merge conflict in a shared test dataset without losing a teammate's test case?

### `BEG-T-08` — Playwright (TypeScript) Fundamentals & Locator Resilience
Why does Playwright recommend `page.getByTestId('book-btn')` and web-first assertions (`await expect(locator).toBeVisible()`) over fragile CSS/XPath chains (like `div > div:nth-child(3) > button`) and `page.waitForTimeout(2000)`? Explain Playwright **auto-waiting** and how `BasePage` / `CarRentalPage` apply the Page Object Model (POM).

### `BEG-T-09` — REST API & HTTP Status Codes (`APIRequestContext` & Postman)
Match each HTTP status code (`200`, `201`, `400`, `401`, `404`, `409`) to a real scenario in the Car Rental / Banking LC / RealPage sandbox API (`app/server.mjs`), and explain the difference between **400 Bad Request** and **409 Conflict** using `days = 31` vs `veh-maint-04`.

### `BEG-T-10` — SQL Basics & MySQL / SQL Server / SQLite Dialect Differences
You practice SQL locally in **SQLite** (`data/exam_practice.db`), while enterprise projects often use **MySQL** or **SQL Server**.
1. Explain the purpose of `PRIMARY KEY`, `FOREIGN KEY`, `CHECK` constraints, and `SELECT ... WHERE ... ORDER BY`.
2. Compare how **SQLite**, **MySQL**, and **SQL Server** differ in:
   - Auto-incrementing primary keys (`AUTOINCREMENT` vs `AUTO_INCREMENT` vs `IDENTITY(1,1)`)
   - Limiting query results (`LIMIT` vs `TOP` / `OFFSET ... FETCH`)
   - Boolean storage (`INTEGER 0/1` vs `TINYINT(1)`/`BOOLEAN` vs `BIT`)

### `BEG-T-11` — Core Java Fundamentals for QA Automation
Explain three Core Java concepts critical for test automation and defect prevention:
1. Encapsulation and inheritance in a Java Page Object hierarchy.
2. Integer / minor-unit arithmetic vs `double` floating-point precision errors in financial/fare calculations (`BUG-204` or `amount_minor`).
3. Checked vs unchecked exceptions when reading test data or asserting UI elements.

### `BEG-T-12` — Foundational Selenium WebDriver (Java) & Wait Strategies
In Selenium WebDriver (Java):
1. Compare `By.id`, `By.cssSelector`, and `By.xpath` (and custom attribute selectors for `data-testid`).
2. Explain the difference between **Implicit Wait** and **Explicit Wait (`WebDriverWait`)**, and why mixing both in the same test suite is an anti-pattern.

### `BEG-T-13` — Data-Driven Testing (DDT) Fundamentals
What problem does **Data-Driven Testing** solve? Using `datasets/car_rental_cases.json` and `datasets/car_rental_cases.csv`, explain how looping over external test data (`validBookings` and negative cases) improves maintainability compared to copy-pasting five separate Playwright `test(...)` blocks.

### `BEG-T-14` — Behavior-Driven Development (BDD) & Gherkin Syntax
Explain the roles of `Feature`, `Scenario`, `Scenario Outline`, `Examples`, `Given`, `When`, and `Then` in BDD. How do **200+ BDD & data-driven scenarios** bridge communication between Business Analysts, Developers, and **QA Automation Engineers**?

### `BEG-T-15` — LLM, RAG Groundedness & Prompt-Injection Basics (`EC-10` .. `EC-12`)
In an AI Policy Assistant backed by Retrieval-Augmented Generation (`POST /api/rag/query`):
1. What is **groundedness** (`EC-10`, citing `POL-REFUND-01`), and why must answers match retrieved excerpts?
2. What should happen on an **out-of-scope** question like `"What is the stock price of Tesla today?"` (`EC-11`)?
3. What is a **prompt-injection attack** (`EC-12`), and what response contract indicates the guardrail blocked it safely?

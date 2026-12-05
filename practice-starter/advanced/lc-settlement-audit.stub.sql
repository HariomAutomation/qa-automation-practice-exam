-- =============================================================================
-- Exam ID: ADV-P-01 & ADV-P-05 — Advanced SQL CTEs, Audit Trail & Reconciliation
-- Role: QA Automation Engineer Practice Exam (Advanced)
--
-- Objective:
--   Write production-grade SQL validation queries using Common Table Expressions
--   (CTEs), `COALESCE`, conditional aggregation, and cross-table integrity checks
--   across Banking LC (`lc_applications`, `lc_amendments`, `lc_audit_logs`),
--   Car Rental (`rental_bookings`), and RealPage (`lease_ledger`).
--
-- How to run / check:
--   1. Reset database:
--        npm run db:reset
--   2. Execute your completed queries:
--        sqlite3 -header -column data/exam_practice.db < practice-starter/advanced/lc-settlement-audit.stub.sql
--   3. Compare with `solutions/sql/advanced_solutions.sql` (verified by `npm run verify:db`)
--      and `exam/03_advanced/ANSWER_KEY.md`.
-- =============================================================================

-- Query 1 (ADV-SQL-01 — LC Amendment & Audit Trail Reconciliation CTE):
-- Define two CTEs:
--   - `latest_amendments` over `lc_amendments` grouped by `lc_id`
--     (`MAX(amendment_no) AS latest_amendment_no`, `COUNT(*) AS total_amendments`)
--   - `audit_counts` over `lc_audit_logs` grouped by `lc_id`
--     (`COUNT(*) AS audit_event_count`, `MAX(logged_at) AS last_audit_at`)
-- `LEFT JOIN` both CTEs onto `lc_applications` and return:
--   `lc_id`, `applicant_name`, `currency`, `amount_minor`,
--   `ROUND(la.amount_minor / 100.0, 2) AS amount_major_units`,
--   `status`, `version`, `COALESCE(amd.total_amendments, 0) AS amendment_count`,
--   `COALESCE(ac.audit_event_count, 0) AS audit_event_count`, `ac.last_audit_at`.
-- Order by `la.lc_id`.
-- TODO: Replace placeholder SELECT with your CTE query.
SELECT 'TODO Query 1' AS status;


-- Query 2 (ADV-SQL-02 — KYC & Audit Trail Compliance Audit CTE):
-- Use a CTE `compliance_flags` over `lc_applications` to compute:
--   - `log_entries`: count of matching rows in `lc_audit_logs`
--   - `kyc_violation_flag`: `1` when `status IN ('APPROVED', 'SETTLED') AND kyc_verified = 0`, else `0`
-- Aggregate `compliance_flags` to return:
--   `total_lcs`, `kyc_violations`, and `missing_audit_trails`
-- (Expected on clean seed: `kyc_violations = 0` and `missing_audit_trails = 0`).
-- TODO: Write Query 2 here.


-- Query 3 (ADV-SQL-03 — Multi-Domain QA Reconciliation Summary via CTEs):
-- Use three CTEs (`car_summary`, `lc_summary`, `ledger_summary`) combined via `CROSS JOIN`:
--   - `car_summary` from `rental_bookings` (`WHERE status = 'CONFIRMED'`):
--       `confirmed_count`, `COALESCE(SUM(total_inr), 0) AS confirmed_revenue_inr`
--   - `lc_summary` from `lc_applications` (`WHERE status <> 'REJECTED'`):
--       `active_lc_count`, `COALESCE(SUM(amount_minor), 0) AS total_lc_minor`
--   - `ledger_summary` from `lease_ledger`:
--       `total_billed_inr`, `total_paid_inr`, `total_outstanding_inr`
-- Return all 7 summary columns in a single row.
-- TODO: Write Query 3 here.


-- Query 4 (ADV-SQL-04 — BUG-204 Arithmetic Invariant Audit on SAVE10 Bookings):
-- Query `rental_bookings` where `UPPER(TRIM(promo_code)) = 'SAVE10'` and
-- verify `total_inr = (base_fare_inr + insurance_fee_inr - CAST(ROUND(base_fare_inr * 0.10) AS INTEGER))`.
-- Return `booking_id`, `base_fare_inr`, `insurance_fee_inr`, `discount_inr`,
-- `total_inr`, `expected_save10_discount_inr`, and `expected_total_inr`.
-- TODO: Write Query 4 here.

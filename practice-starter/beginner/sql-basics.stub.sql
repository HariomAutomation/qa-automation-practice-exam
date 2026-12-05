-- =============================================================================
-- Exam ID: BEG-P-03 — SQL Basics & Single-Table Verification (Starter Stub)
-- Role: QA Automation Engineer Practice Exam (Beginner)
--
-- Objective:
--   Write and execute fundamental SQL queries against the seeded SQLite
--   practice database (`data/exam_practice.db`) covering filtering, sorting,
--   aggregates, and data-integrity checks.
--
-- How to run / check:
--   1. Reset the database to a clean seeded state:
--        npm run db:reset
--   2. Execute your completed queries in SQLite CLI:
--        sqlite3 -header -column data/exam_practice.db < practice-starter/beginner/sql-basics.stub.sql
--   3. Compare output with `solutions/sql/beginner_solutions.sql` and
--      `exam/01_beginner/ANSWER_KEY.md`.
--
-- Dialect Note (SQLite vs MySQL / SQL Server):
--   - SQLite uses `LIMIT N` (like MySQL), whereas SQL Server uses `SELECT TOP N`.
--   - SQLite stores booleans as INTEGER `0` / `1` (`available = 1`).
-- =============================================================================

-- Query 1 (BEG-SQL-01):
-- List all available vehicles (`available = 1`) ordered by `daily_rate_inr`
-- descending (`LIMIT 10`). Return columns: `id`, `name`, `category`,
-- `daily_rate_inr`, `transmission`, `seats`.
-- TODO: Replace the placeholder SELECT below with your query.
SELECT 'TODO Query 1' AS status;


-- Query 2 (BEG-SQL-02):
-- Count `rental_bookings` grouped by `status` (`CONFIRMED` vs `CANCELLED`),
-- ordered by `booking_count` descending.
-- Return `status`, `booking_count` (`COUNT(*)`), and `total_billed_inr` (`SUM(total_inr)`).
-- TODO: Write Query 2 here.


-- Query 3 (BEG-SQL-03):
-- Filter `CONFIRMED` rental bookings that used promo code `SAVE10`
-- (`UPPER(TRIM(promo_code)) = 'SAVE10'`).
-- Return `booking_id`, `vehicle_id`, `customer_name`, `days`, `base_fare_inr`,
-- `insurance_fee_inr`, `discount_inr`, `total_inr`.
-- TODO: Write Query 3 here.


-- Query 4 (BEG-SQL-04):
-- List all `AVAILABLE` RealPage properties in `'Noida'` or `'Bengaluru'`
-- (`city IN ('Noida', 'Bengaluru')`), ordered by `monthly_rent_inr` ascending.
-- Return `property_id`, `title`, `city`, `property_type`, `monthly_rent_inr`, `status`.
-- TODO: Write Query 4 here.


-- Query 5 (BEG-SQL-05):
-- Find Banking LCs in `lc_applications` pending KYC verification
-- (`kyc_verified = 0`), returning `lc_id`, `applicant_name`, `beneficiary_name`,
-- `currency`, `amount_minor`, `status`, and `kyc_verified`.
-- TODO: Write Query 5 here.

-- =============================================================================
-- Exam ID: INT-P-06 — Multi-Table SQL Joins & Backend Data Validation (Starter)
-- Role: QA Automation Engineer Practice Exam (Intermediate)
--
-- Objective:
--   Write SQL join and aggregation queries across Car Rental, Banking LC, and
--   RealPage Property Management tables to validate referential integrity,
--   payment reconciliation, RERA agent verification, and lease ledger balances.
--
-- How to run / check:
--   1. Reset database:
--        npm run db:reset
--   2. Run your completed queries:
--        sqlite3 -header -column data/exam_practice.db < practice-starter/intermediate/sql-joins-validation.stub.sql
--   3. Compare with `solutions/sql/intermediate_solutions.sql` and
--      `exam/02_intermediate/ANSWER_KEY.md`.
-- =============================================================================

-- Query 1 (INT-SQL-01 — Car Rental Payment Reconciliation):
-- Join `rental_bookings` (`INNER JOIN` `vehicles`, `LEFT JOIN` `rental_payments`)
-- to reconcile captured revenue. Return:
--   `booking_id`, `vehicle_name` (`v.name`), `category`, `customer_name`,
--   `booking_status` (`rb.status`), `total_inr`, `payment_id`,
--   `payment_method`, `payment_status`, and
--   `reconciliation_diff_inr` (`rb.total_inr - COALESCE(rp.amount_inr, 0)`).
-- Order by `rb.booking_id`.
-- TODO: Replace placeholder SELECT with your query.
SELECT 'TODO Query 1' AS status;


-- Query 2 (INT-SQL-02 — RealPage Tour Schedule & RERA Verification Status):
-- Join `tour_schedules` with `properties` and `property_agents` (`INNER JOIN`)
-- to return: `schedule_id`, `property_id`, `property_title` (`p.title`), `city`,
-- `agent_id`, `agent_name` (`pa.full_name`), `rera_license`,
-- `agent_verified` (`pa.verified`), `prospect_name`, `slot_iso`, and
-- `tour_status` (`ts.status`). Order by `ts.slot_iso` ascending.
-- TODO: Write Query 2 here.


-- Query 3 (INT-SQL-03 — Property-Level Lease Ledger Billing vs Paid vs Outstanding):
-- `INNER JOIN` `properties` and `lease_ledger`, aggregate per property
-- (`GROUP BY p.property_id, p.title, p.city`), filter with
-- `HAVING outstanding_inr > 0`, and order by `outstanding_inr` descending:
--   - `property_id`, `title`, `city`
--   - `invoice_count`    = `COUNT(ll.entry_id)`
--   - `total_billed_inr` = `SUM(ll.rent_inr + ll.maintenance_inr + COALESCE(ll.late_fee_inr, 0))`
--   - `total_paid_inr`   = `SUM(COALESCE(ll.paid_inr, 0))`
--   - `outstanding_inr`  = `SUM((ll.rent_inr + ll.maintenance_inr + COALESCE(ll.late_fee_inr, 0)) - COALESCE(ll.paid_inr, 0))`
-- TODO: Write Query 3 here.


-- Query 4 (INT-SQL-04 — Confirmed Booking vs Captured Payment Integrity Summary):
-- `LEFT JOIN` `rental_bookings` (`WHERE rb.status = 'CONFIRMED'`) with
-- `rental_payments` to return a single summary row verifying zero mismatches
-- in the clean seeded state:
--   - `confirmed_bookings_total`
--   - `matched_payments` (`rp.payment_status = 'CAPTURED' AND rp.amount_inr = rb.total_inr`)
--   - `mismatched_count` (`rp.payment_id IS NULL OR rp.payment_status <> 'CAPTURED' OR rp.amount_inr <> rb.total_inr`)
-- TODO: Write Query 4 here.


-- Query 5 (INT-SQL-05 — Vehicles with Zero Bookings via LEFT JOIN):
-- Use a `LEFT JOIN` from `vehicles` to `rental_bookings` (`GROUP BY v.id, v.name,
-- v.category, v.available` with `HAVING COUNT(rb.booking_id) = 0`) to find
-- vehicles that have zero bookings.
-- Return `vehicle_id` (`v.id`), `name`, `category`, `available`, `total_bookings`.
-- TODO: Write Query 5 here.

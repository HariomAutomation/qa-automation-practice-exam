-- =============================================================================
-- Intermediate SQL Reference Solutions (INT-P-06)
-- Covers: INNER JOIN, LEFT JOIN, GROUP BY/HAVING, COALESCE, Payment & Tour Validation
-- =============================================================================

-- QUERY: INT-SQL-01 - Join rental_bookings, vehicles, and rental_payments to reconcile captured revenue
SELECT
    rb.booking_id,
    v.name AS vehicle_name,
    v.category,
    rb.customer_name,
    rb.status AS booking_status,
    rb.total_inr,
    rp.payment_id,
    rp.payment_method,
    rp.payment_status,
    (rb.total_inr - COALESCE(rp.amount_inr, 0)) AS reconciliation_diff_inr
FROM rental_bookings rb
INNER JOIN vehicles v
    ON rb.vehicle_id = v.id
LEFT JOIN rental_payments rp
    ON rb.booking_id = rp.booking_id
ORDER BY rb.booking_id;

-- QUERY: INT-SQL-02 - RealPage tour schedules joined with properties and RERA verification status
SELECT
    ts.schedule_id,
    p.property_id,
    p.title AS property_title,
    p.city,
    pa.agent_id,
    pa.full_name AS agent_name,
    pa.rera_license,
    pa.verified AS agent_verified,
    ts.prospect_name,
    ts.slot_iso,
    ts.status AS tour_status
FROM tour_schedules ts
INNER JOIN properties p
    ON ts.property_id = p.property_id
INNER JOIN property_agents pa
    ON ts.agent_id = pa.agent_id
ORDER BY ts.slot_iso ASC;

-- QUERY: INT-SQL-03 - Property-level lease ledger billing vs paid vs outstanding (GROUP BY + HAVING)
SELECT
    p.property_id,
    p.title,
    p.city,
    COUNT(ll.entry_id) AS invoice_count,
    SUM(ll.rent_inr + ll.maintenance_inr + COALESCE(ll.late_fee_inr, 0)) AS total_billed_inr,
    SUM(COALESCE(ll.paid_inr, 0)) AS total_paid_inr,
    SUM((ll.rent_inr + ll.maintenance_inr + COALESCE(ll.late_fee_inr, 0)) - COALESCE(ll.paid_inr, 0)) AS outstanding_inr
FROM properties p
INNER JOIN lease_ledger ll
    ON p.property_id = ll.property_id
GROUP BY p.property_id, p.title, p.city
HAVING outstanding_inr > 0
ORDER BY outstanding_inr DESC;

-- QUERY: INT-SQL-04 - Verify every CONFIRMED booking has a matching CAPTURED payment (returns 0 mismatches in clean state; returns summary row)
SELECT
    COUNT(*) AS confirmed_bookings_total,
    SUM(CASE WHEN rp.payment_status = 'CAPTURED' AND rp.amount_inr = rb.total_inr THEN 1 ELSE 0 END) AS matched_payments,
    SUM(CASE WHEN rp.payment_id IS NULL OR rp.payment_status <> 'CAPTURED' OR rp.amount_inr <> rb.total_inr THEN 1 ELSE 0 END) AS mismatched_count
FROM rental_bookings rb
LEFT JOIN rental_payments rp
    ON rb.booking_id = rp.booking_id
WHERE rb.status = 'CONFIRMED';

-- QUERY: INT-SQL-05 - Find vehicles with zero bookings via LEFT JOIN (anti-join pattern)
-- Note: MySQL uses AUTO_INCREMENT for surrogate keys; SQL Server uses IDENTITY(1,1).
SELECT
    v.id AS vehicle_id,
    v.name,
    v.category,
    v.available,
    COUNT(rb.booking_id) AS total_bookings
FROM vehicles v
LEFT JOIN rental_bookings rb
    ON v.id = rb.vehicle_id
GROUP BY v.id, v.name, v.category, v.available
HAVING COUNT(rb.booking_id) = 0;

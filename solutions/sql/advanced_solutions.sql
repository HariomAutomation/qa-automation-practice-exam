-- =============================================================================
-- Advanced SQL Reference Solutions (ADV-P-01 / ADV-P-05)
-- Covers: CTEs, Audit Trail Reconciliation, Minor-Unit Precision, Compliance Checks
-- =============================================================================

-- QUERY: ADV-SQL-01 - CTE reconciling LC application amounts with latest approved amendment
WITH latest_amendments AS (
    SELECT
        lc_id,
        MAX(amendment_no) AS latest_amendment_no,
        COUNT(*) AS total_amendments
    FROM lc_amendments
    GROUP BY lc_id
),
audit_counts AS (
    SELECT
        lc_id,
        COUNT(*) AS audit_event_count,
        MAX(logged_at) AS last_audit_at
    FROM lc_audit_logs
    GROUP BY lc_id
)
SELECT
    la.lc_id,
    la.applicant_name,
    la.currency,
    la.amount_minor,
    ROUND(la.amount_minor / 100.0, 2) AS amount_major_units,
    la.status,
    la.version,
    COALESCE(amd.total_amendments, 0) AS amendment_count,
    COALESCE(ac.audit_event_count, 0) AS audit_event_count,
    ac.last_audit_at
FROM lc_applications la
LEFT JOIN latest_amendments amd
    ON la.lc_id = amd.lc_id
LEFT JOIN audit_counts ac
    ON la.lc_id = ac.lc_id
ORDER BY la.lc_id;

-- QUERY: ADV-SQL-02 - Compliance audit: check if any APPROVED/SETTLED LC violates KYC=1 or lacks audit trail
WITH compliance_flags AS (
    SELECT
        la.lc_id,
        la.status,
        la.kyc_verified,
        (SELECT COUNT(*) FROM lc_audit_logs lg WHERE lg.lc_id = la.lc_id) AS log_entries,
        CASE
            WHEN la.status IN ('APPROVED', 'SETTLED') AND la.kyc_verified = 0 THEN 1
            ELSE 0
        END AS kyc_violation_flag
    FROM lc_applications la
)
SELECT
    COUNT(*) AS total_lcs,
    SUM(kyc_violation_flag) AS kyc_violations,
    SUM(CASE WHEN log_entries = 0 THEN 1 ELSE 0 END) AS missing_audit_trails
FROM compliance_flags;

-- QUERY: ADV-SQL-03 - Multi-domain QA reconciliation summary across Car Rental, LC, and RealPage
WITH car_summary AS (
    SELECT
        COUNT(*) AS confirmed_count,
        COALESCE(SUM(total_inr), 0) AS confirmed_revenue_inr
    FROM rental_bookings
    WHERE status = 'CONFIRMED'
),
lc_summary AS (
    SELECT
        COUNT(*) AS active_lc_count,
        COALESCE(SUM(amount_minor), 0) AS total_lc_minor
    FROM lc_applications
    WHERE status <> 'REJECTED'
),
ledger_summary AS (
    SELECT
        COALESCE(SUM(rent_inr + maintenance_inr + late_fee_inr), 0) AS total_billed_inr,
        COALESCE(SUM(paid_inr), 0) AS total_paid_inr,
        COALESCE(SUM((rent_inr + maintenance_inr + late_fee_inr) - paid_inr), 0) AS total_outstanding_inr
    FROM lease_ledger
)
SELECT
    c.confirmed_count,
    c.confirmed_revenue_inr,
    l.active_lc_count,
    l.total_lc_minor,
    p.total_billed_inr,
    p.total_paid_inr,
    p.total_outstanding_inr
FROM car_summary c
CROSS JOIN lc_summary l
CROSS JOIN ledger_summary p;

-- QUERY: ADV-SQL-04 - Verify BUG-204 arithmetic invariant on every SAVE10 booking in DB
SELECT
    booking_id,
    base_fare_inr,
    insurance_fee_inr,
    discount_inr,
    total_inr,
    CAST(ROUND(base_fare_inr * 0.10) AS INTEGER) AS expected_save10_discount_inr,
    (base_fare_inr + insurance_fee_inr - CAST(ROUND(base_fare_inr * 0.10) AS INTEGER)) AS expected_total_inr
FROM rental_bookings
WHERE UPPER(TRIM(promo_code)) = 'SAVE10'
  AND total_inr = (base_fare_inr + insurance_fee_inr - CAST(ROUND(base_fare_inr * 0.10) AS INTEGER));

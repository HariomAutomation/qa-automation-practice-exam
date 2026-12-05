-- =============================================================================
-- Beginner SQL Reference Solutions (BEG-P-03)
-- Dialect: SQLite (with MySQL / SQL Server portability notes)
-- =============================================================================

-- QUERY: BEG-SQL-01 - List all available vehicles ordered by daily_rate_inr DESC
-- Note: SQLite & MySQL use LIMIT; SQL Server uses SELECT TOP 10 ... ORDER BY ...
SELECT
    id,
    name,
    category,
    daily_rate_inr,
    transmission,
    seats
FROM vehicles
WHERE available = 1
ORDER BY daily_rate_inr DESC
LIMIT 10;

-- QUERY: BEG-SQL-02 - Count bookings by status (CONFIRMED vs CANCELLED)
SELECT
    status,
    COUNT(*) AS booking_count,
    SUM(total_inr) AS total_billed_inr
FROM rental_bookings
GROUP BY status
ORDER BY booking_count DESC;

-- QUERY: BEG-SQL-03 - Filter CONFIRMED rental bookings that used promo code SAVE10
SELECT
    booking_id,
    vehicle_id,
    customer_name,
    days,
    base_fare_inr,
    insurance_fee_inr,
    discount_inr,
    total_inr
FROM rental_bookings
WHERE status = 'CONFIRMED'
  AND UPPER(TRIM(promo_code)) = 'SAVE10';

-- QUERY: BEG-SQL-04 - List available RealPage properties in Noida or Bengaluru
SELECT
    property_id,
    title,
    city,
    property_type,
    monthly_rent_inr,
    status
FROM properties
WHERE status = 'AVAILABLE'
  AND city IN ('Noida', 'Bengaluru')
ORDER BY monthly_rent_inr ASC;

-- QUERY: BEG-SQL-05 - Find Banking LCs pending KYC verification
SELECT
    lc_id,
    applicant_name,
    beneficiary_name,
    currency,
    amount_minor,
    status,
    kyc_verified
FROM lc_applications
WHERE kyc_verified = 0;

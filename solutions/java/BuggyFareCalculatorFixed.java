/**
 * Reference Solution for BEG-P-04 (BUG-204 Fix in Core Java).
 *
 * Policy POL-PROMO-02:
 * - Promo code SAVE10 applies a 10% discount on the BASE RENTAL FARE only.
 * - Zero-depreciation insurance adds a flat Rs. 350 per booking day.
 * - Rental days must be between 1 and 30 inclusive.
 */
public class BuggyFareCalculatorFixed {

    public record FareBreakdown(
            int baseFare,
            int insuranceFee,
            int discountInr,
            int totalInr,
            boolean promoApplied
    ) {}

    public static FareBreakdown calculateFare(
            int dailyRateInr,
            int days,
            boolean includeInsurance,
            String promoCode
    ) {
        if (dailyRateInr <= 0) {
            throw new IllegalArgumentException("dailyRateInr must be positive, got: " + dailyRateInr);
        }
        if (days < 1 || days > 30) {
            throw new IllegalArgumentException("Rental days must be between 1 and 30, got: " + days);
        }

        int baseFare = dailyRateInr * days;
        int insuranceFee = includeInsurance ? 350 * days : 0;
        String normalizedPromo = promoCode == null ? "" : promoCode.trim().toUpperCase();
        int discountInr = "SAVE10".equals(normalizedPromo)
                ? (int) Math.round(baseFare * 0.10)
                : 0;
        int totalInr = baseFare + insuranceFee - discountInr;

        return new FareBreakdown(baseFare, insuranceFee, discountInr, totalInr, discountInr > 0);
    }

    private static void assertEquals(int expected, int actual, String label) {
        if (expected != actual) {
            throw new AssertionError(label + " -> expected " + expected + ", got " + actual);
        }
    }

    private static void assertTrue(boolean condition, String label) {
        if (!condition) {
            throw new AssertionError("Expected true: " + label);
        }
    }

    public static void main(String[] args) {
        // 1. BUG-204 regression: Honda City ZX (2200/day), 5 days, insurance=true, SAVE10
        // base=11000, insurance=1750, discount=1100 (NOT 1275), total=11650 (NOT 11475)
        FareBreakdown bug204Case = calculateFare(2200, 5, true, "SAVE10");
        assertEquals(11000, bug204Case.baseFare(), "BUG-204 baseFare");
        assertEquals(1750, bug204Case.insuranceFee(), "BUG-204 insuranceFee");
        assertEquals(1100, bug204Case.discountInr(), "BUG-204 discountInr");
        assertEquals(11650, bug204Case.totalInr(), "BUG-204 totalInr");
        assertTrue(bug204Case.promoApplied(), "BUG-204 promoApplied");

        // 2. Seeded BK-1001: Sedan 3 days, insurance=true, lowercase padded promo
        FareBreakdown bk1001 = calculateFare(2200, 3, true, " save10 ");
        assertEquals(6990, bk1001.totalInr(), "BK-1001 totalInr");

        // 3. Minimum 1-day boundary without insurance
        FareBreakdown minBoundary = calculateFare(2800, 1, false, "");
        assertEquals(2800, minBoundary.totalInr(), "Min boundary totalInr");

        // 4. Maximum 30-day boundary with SUV + insurance + SAVE10
        FareBreakdown maxBoundary = calculateFare(3600, 30, true, "SAVE10");
        // base=108000, ins=10500, disc=10800, total=107700
        assertEquals(107700, maxBoundary.totalInr(), "Max boundary totalInr");

        // 5. Negative boundary check (days = 0 and days = 31)
        boolean caughtZero = false;
        try {
            calculateFare(2200, 0, false, "");
        } catch (IllegalArgumentException ex) {
            caughtZero = true;
        }
        assertTrue(caughtZero, "Rejects days = 0");

        boolean caughtOverMax = false;
        try {
            calculateFare(2200, 31, false, "");
        } catch (IllegalArgumentException ex) {
            caughtOverMax = true;
        }
        assertTrue(caughtOverMax, "Rejects days = 31");

        System.out.println("PASS: BuggyFareCalculatorFixed verified all 6 assertions (BUG-204 & boundaries).");
    }
}

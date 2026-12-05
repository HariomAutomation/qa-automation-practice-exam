/**
 * Exam ID: BEG-P-04 — Core Java Debugging Task: BUG-204 Fare Calculation
 * Role: QA Automation Engineer Practice Exam (Beginner)
 *
 * Objective:
 *   Diagnose and fix defect BUG-204 in `calculateTotalFareInr(...)`.
 *
 * Defect Summary (BUG-204):
 *   Business Rule (`POL-PROMO-02`):
 *     - baseFare = dailyRateInr * days
 *     - insuranceFee = includeInsurance ? 350 * days : 0
 *     - Promo code "SAVE10" (case-insensitive, trimmed) gives 10% off
 *       **baseFare ONLY** (never off insuranceFee).
 *     - totalInr = baseFare + insuranceFee - discountInr
 *
 *   Current Buggy Behavior:
 *     `calculateTotalFareInr` erroneously applies the 10% SAVE10 discount to
 *     `(baseFare + insuranceFee)` instead of `baseFare` only:
 *       - Honda City ZX (5 days @ Rs. 2200 + 5 * Rs. 350 insurance + SAVE10):
 *           Buggy output   = 11475  (12750 - 1275)
 *           Expected total = 11650  (12750 - 1100)
 *       - Mahindra XUV700 (3 days @ Rs. 3600 + 3 * Rs. 350 insurance + SAVE10):
 *           Buggy output   = 10665  (11850 - 1185)
 *           Expected total = 10770  (11850 - 1080)
 *
 * How to compile & run (pure JDK 21, no Maven required):
 *   javac practice-starter/beginner/BuggyFareCalculator.java
 *   java -cp practice-starter/beginner BuggyFareCalculator
 *
 * Task:
 *   1. Run the class as-is to reproduce BUG-204 failure in `main`.
 *   2. Fix `calculateTotalFareInr` (and add input validation for days 1..30
 *      and dailyRateInr > 0) so all assertions in `main` pass cleanly.
 *   3. Compare your fix with `solutions/java/BuggyFareCalculatorFixed.java`.
 */
public class BuggyFareCalculator {

    private static final int INSURANCE_PER_DAY_INR = 350;

    /**
     * TODO (BUG-204): Fix the discount calculation so SAVE10 applies ONLY to baseFare,
     * and validate that dailyRateInr > 0 and days is between 1 and 30.
     */
    public static int calculateTotalFareInr(
            int dailyRateInr,
            int days,
            boolean includeInsurance,
            String promoCode
    ) {
        int baseFare = dailyRateInr * days;
        int insuranceFee = includeInsurance ? INSURANCE_PER_DAY_INR * days : 0;

        int discountInr = 0;
        if (promoCode != null && promoCode.trim().equalsIgnoreCase("SAVE10")) {
            // BUG-204: Erroneously discounting baseFare + insuranceFee instead of baseFare only!
            discountInr = (int) Math.round((baseFare + insuranceFee) * 0.10);
        }

        return baseFare + insuranceFee - discountInr;
    }

    private static void assertEquals(String label, int expected, int actual) {
        if (expected != actual) {
            throw new AssertionError(
                String.format("[FAIL] %s -> expected=%d, actual=%d (BUG-204 reproduced!)",
                    label, expected, actual)
            );
        }
        System.out.printf("[PASS] %s -> totalInr=%d%n", label, actual);
    }

    public static void main(String[] args) {
        System.out.println("=== BEG-P-04: DriveFlow Fare Calculator (BUG-204 Repro) ===");

        // Case 1: No promo, no insurance (Mahindra XUV700, 2 days @ 3600)
        assertEquals("XUV700 2d no-ins no-promo", 7200,
            calculateTotalFareInr(3600, 2, false, ""));

        // Case 2: Insurance without promo (Tata Nexon EV Max, 1 day @ 2800 + 350)
        assertEquals("Nexon EV 1d with-ins no-promo", 3150,
            calculateTotalFareInr(2800, 1, true, ""));

        // Case 3: BUG-204 canonical repro — Honda City ZX, 5 days @ 2200 + 5*350 ins + SAVE10
        // Buggy returns 11475; Expected is 11650.
        assertEquals("City ZX 5d with-ins SAVE10 (BUG-204)", 11650,
            calculateTotalFareInr(2200, 5, true, "SAVE10"));

        // Case 4: Mahindra XUV700, 3 days @ 3600 + 3*350 ins + SAVE10
        // Buggy returns 10665; Expected is 10770.
        assertEquals("XUV700 3d with-ins SAVE10", 10770,
            calculateTotalFareInr(3600, 3, true, "save10 "));

        System.out.println("All fare calculation checks passed!");
    }
}

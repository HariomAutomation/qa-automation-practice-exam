/**
 * Exam ID: BEG-P-01 — Car Rental UI Smoke Test (Starter Stub)
 * Role: QA Automation Engineer Practice Exam (Beginner)
 *
 * Objective:
 *   Complete the Playwright UI smoke test for the DriveFlow Car Rental panel
 *   against the local sandbox (default http://127.0.0.1:4185).
 *
 * How to run / verify:
 *   1. Ensure the local sandbox is seeded and running:
 *        npm run db:reset
 *        npm run demo:server
 *   2. Implement the TODO steps below using `page.getByTestId(...)` locators.
 *   3. Note on Playwright config: `playwright.config.ts` sets
 *      `testDir: './solutions/tests'`, so running
 *      `npx playwright test practice-starter/...` directly returns
 *      `No tests found`. To execute your completed file, copy it to a
 *      temporary `*.spec.ts` inside `solutions/tests/` (for example,
 *      `solutions/tests/beginner/beg-ui-smoke.spec.ts` or a scratch spec) and
 *      delete any scratch file afterward, or run the matching reference solution:
 *        npx playwright test solutions/tests/beginner/beg-ui-smoke.spec.ts
 *
 * Contract reference (data-testid):
 *   - Navigation: nav-car-rental
 *   - Filters: category-filter, available-only
 *   - Vehicle cards & buttons: vehicle-card-<id>, select-<id>
 *     (veh-sedan-01, veh-suv-02, veh-ev-03, veh-maint-04)
 *   - Form fields: customer-name, rental-days, include-insurance, promo-code
 *   - Summary & submit: selected-vehicle-name, estimated-total, book-btn
 *   - Feedback: booking-confirmation, booking-error
 */

import { test, expect } from '@playwright/test';

test.describe('BEG-P-01: Car Rental UI Smoke (Starter)', () => {
  test('filters available SUVs, blocks maintenance vehicle, and submits a SAVE10 booking', async ({
    page,
  }) => {
    await page.goto('/');

    // Ensure the Car Rental panel is active
    await page.getByTestId('nav-car-rental').click();

    // Verify all 4 seeded vehicles are visible initially
    const vehicleCards = page.locator('[data-testid^="vehicle-card-"]');
    await expect(vehicleCards).toHaveCount(4);

    // TODO 1: Verify the maintenance vehicle ('veh-maint-04') cannot be selected
    // Hint: Check that `select-veh-maint-04` is disabled.

    // TODO 2: Filter category to 'SUV' and check 'available-only', then assert
    // only 1 card ('vehicle-card-veh-suv-02') remains visible.

    // TODO 3: Reset filter to 'ALL' and uncheck 'available-only', then select
    // 'veh-sedan-01' (Honda City ZX, Rs. 2200/day).

    // TODO 4: Fill the booking form (matching BEG-P-01):
    //   - customer-name: "Aarav Sharma"
    //   - rental-days: "3" (baseFare = Rs. 6,600)
    //   - include-insurance: checked (Rs. 350 * 3 = Rs. 1,050)
    //   - promo-code: "SAVE10" (10% off baseFare Rs. 6,600 = Rs. 660)
    // Assert `estimated-total` displays "Rs. 6,990".
    // (Note: BUG-204 with 5 days = Rs. 11,650 is practiced in BEG-P-04 / INT-P-02.)

    // TODO 5: Click `book-btn`, assert `booking-confirmation` becomes visible,
    // and confirm it includes a booking ID matching /BK-\d+/ and "Rs. 6,990".
  });
});

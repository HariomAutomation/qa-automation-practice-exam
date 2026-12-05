/**
 * Exam ID: INT-P-03 — Broken REST API Auth-Chaining & Contract Spec (Debug Task)
 * Role: QA Automation Engineer Practice Exam (Intermediate)
 *
 * Objective:
 *   Identify and fix ALL 4 intentional bugs in this Playwright API test suite.
 *
 * Known Failures / Bugs to Fix:
 *   1. Maintenance vehicle (`veh-maint-04`) booking erroneously asserts HTTP `201`
 *      instead of `409` Conflict.
 *   2. `SAVE10` fare calculation asserts the buggy `BUG-204` total (`11475`)
 *      instead of the correct policy total (`11650`, 10% off baseFare only).
 *   3. Auth token request sends an invalid `apiKey` (`"wrong-api-key"`) instead
 *      of `process.env.DEMO_API_KEY || 'qa-exam-key-2026'`.
 *   4. `DELETE /api/bookings/:bookingId` omits the `Authorization: Bearer <token>`
 *      header (causing HTTP 401 instead of 200) and skips verifying `GET` -> `404`.
 *
 * How to run / verify:
 *   1. Start the sandbox (`npm run db:reset && npm run demo:server`).
 *   2. Note on Playwright config: `playwright.config.ts` sets
 *      `testDir: './solutions/tests'`, so running
 *      `npx playwright test practice-starter/...` directly returns
 *      `No tests found`. Fix all 4 defects below, then copy your completed
 *      file to a temporary `*.spec.ts` inside `solutions/tests/` to execute
 *      (and delete the scratch file afterward), or run the matching reference
 *      solution:
 *        npx playwright test solutions/tests/intermediate/int-api-contracts.spec.ts
 *   3. Compare against `solutions/tests/intermediate/int-api-contracts.spec.ts`.
 */

import { test, expect } from '@playwright/test';

test.describe('INT-P-03: Car Rental API Contract & Bearer Auth Chain (Broken)', () => {
  test('rejects maintenance vehicle booking with 409 Conflict', async ({ request }) => {
    const res = await request.post('/api/bookings', {
      data: {
        vehicleId: 'veh-maint-04',
        customerName: 'Vikram Singh',
        days: 2,
        includeInsurance: false,
      },
    });

    // BUG 1: veh-maint-04 has available=0, so the API returns 409 Conflict, NOT 201!
    expect(res.status()).toBe(201);
  });

  test('computes SAVE10 discount on baseFare only (POL-PROMO-02 / BUG-204 regression)', async ({
    request,
  }) => {
    const res = await request.post('/api/bookings', {
      data: {
        vehicleId: 'veh-sedan-01', // Rs. 2200/day * 5 days = 11000 baseFare
        customerName: 'Priya Nair',
        days: 5,
        includeInsurance: true, // Rs. 350/day * 5 days = 1750 insuranceFee
        promoCode: 'SAVE10', // 10% of 11000 = 1100 discount -> total = 11650
      },
    });

    expect(res.status()).toBe(201);
    const body = await res.json();
    const booking = body.booking;

    // BUG 2: Asserts the buggy BUG-204 amount (11475) instead of 11650!
    expect(booking.totalInr ?? booking.pricing?.totalInr).toBe(11475);
  });

  test('chains Bearer token from POST /api/auth/token to DELETE /api/bookings/:id', async ({
    request,
  }) => {
    // Step 1: Create a booking to delete
    const createRes = await request.post('/api/bookings', {
      data: {
        vehicleId: 'veh-ev-03',
        customerName: 'Kabir Malhotra',
        days: 2,
        includeInsurance: false,
      },
    });
    expect(createRes.status()).toBe(201);
    const created = await createRes.json();
    const bookingId = created.booking.bookingId;

    // Step 2: Obtain Bearer token
    // BUG 3: Uses wrong apiKey instead of process.env.DEMO_API_KEY || 'qa-exam-key-2026'
    const authRes = await request.post('/api/auth/token', {
      data: {
        username: 'qa-automation',
        apiKey: 'wrong-api-key',
      },
    });
    expect(authRes.status()).toBe(200);
    const { token, tokenType } = await authRes.json();
    expect(tokenType).toBe('Bearer');
    expect(token).toMatch(/^qaex_/);

    // Step 3: Delete booking WITH Bearer token
    // BUG 4: Missing `headers: { Authorization: \`Bearer \${token}\` }` causes 401!
    const deleteRes = await request.delete(`/api/bookings/${bookingId}`);
    expect(deleteRes.status()).toBe(200);

    // TODO: Also verify `GET /api/bookings/${bookingId}` returns 404 after deletion.
  });
});

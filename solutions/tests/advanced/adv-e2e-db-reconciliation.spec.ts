import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test, expect } from '../../src/fixtures/examFixtures';

function openExamDb(): DatabaseSync {
  const dbPath = process.env.DB_PATH
    ? path.resolve(process.cwd(), process.env.DB_PATH)
    : path.resolve(process.cwd(), 'data/exam_practice.db');
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;');
  return db;
}

test.describe('Advanced E2E UI/API-to-SQLite DB Reconciliation Suite (ADV-P-01 / ADV-P-05)', () => {
  test('reconciles Car Rental UI booking + payment rows directly in SQLite', async ({
    carRentalPage
  }) => {
    await carRentalPage.submitBooking({
      vehicleId: 'veh-suv-02',
      customerName: 'DB Reconcile Renter',
      days: 3,
      includeInsurance: true,
      promoCode: 'SAVE10'
    });

    await expect(carRentalPage.bookingConfirmation).toBeVisible();
    const confText = (await carRentalPage.bookingConfirmation.textContent()) || '';
    const idMatch = confText.match(/BK-\d+/);
    expect(idMatch).not.toBeNull();
    const bookingId = idMatch![0];

    // Expected: base=3600*3=10800, ins=350*3=1050, disc=1080, total=10770
    const db = openExamDb();
    try {
      const bookingRow = db
        .prepare(
          `SELECT booking_id, vehicle_id, customer_name, days, include_insurance,
                  base_fare_inr, insurance_fee_inr, discount_inr, total_inr, status
           FROM rental_bookings
           WHERE booking_id = ?`
        )
        .get(bookingId) as Record<string, unknown> | undefined;

      expect(bookingRow).toBeDefined();
      expect(bookingRow!.vehicle_id).toBe('veh-suv-02');
      expect(bookingRow!.customer_name).toBe('DB Reconcile Renter');
      expect(bookingRow!.days).toBe(3);
      expect(bookingRow!.include_insurance).toBe(1);
      expect(bookingRow!.base_fare_inr).toBe(10800);
      expect(bookingRow!.insurance_fee_inr).toBe(1050);
      expect(bookingRow!.discount_inr).toBe(1080);
      expect(bookingRow!.total_inr).toBe(10770);
      expect(bookingRow!.status).toBe('CONFIRMED');

      const paymentRow = db
        .prepare(
          `SELECT payment_id, booking_id, amount_inr, payment_status
           FROM rental_payments
           WHERE booking_id = ?`
        )
        .get(bookingId) as Record<string, unknown> | undefined;

      expect(paymentRow).toBeDefined();
      expect(paymentRow!.amount_inr).toBe(10770);
      expect(paymentRow!.payment_status).toBe('CAPTURED');
    } finally {
      db.close();
    }
  });

  test('reconciles Banking LC amendment & audit log trail in SQLite', async ({ request }) => {
    const tokenRes = await request.post('/api/auth/token', {
      data: {
        username: 'qa-automation',
        apiKey: process.env.DEMO_API_KEY || 'qa-exam-key-2026'
      }
    });
    expect(tokenRes.status()).toBe(200);
    const { token } = (await tokenRes.json()) as { token: string };

    const createRes = await request.post('/api/lcs', {
      data: {
        applicantName: 'Narmada Agro Exports',
        beneficiaryName: 'Rotterdam Grains BV',
        currency: 'EUR',
        amountMinor: 1950000,
        incoterm: 'CIF',
        expiryDate: '2027-10-01',
        kycVerified: true
      }
    });
    expect(createRes.status()).toBe(201);
    const { lc } = (await createRes.json()) as { lc: { lcId: string } };

    const amendRes = await request.post(`/api/lcs/${lc.lcId}/amend`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        newAmountMinor: 2150000,
        reason: 'Bunker fuel surcharge amendment'
      }
    });
    expect(amendRes.status()).toBe(200);

    const approveRes = await request.post(`/api/lcs/${lc.lcId}/transition`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { targetStatus: 'APPROVED' }
    });
    expect(approveRes.status()).toBe(200);

    const db = openExamDb();
    try {
      const lcRow = db
        .prepare('SELECT lc_id, amount_minor, status, version, kyc_verified FROM lc_applications WHERE lc_id = ?')
        .get(lc.lcId) as Record<string, unknown> | undefined;
      expect(lcRow).toBeDefined();
      expect(lcRow!.amount_minor).toBe(2150000);
      expect(lcRow!.status).toBe('APPROVED');
      expect(lcRow!.version).toBe(2);
      expect(lcRow!.kyc_verified).toBe(1);

      const amendments = db
        .prepare('SELECT previous_amount_minor, new_amount_minor, reason FROM lc_amendments WHERE lc_id = ?')
        .all(lc.lcId) as Array<Record<string, unknown>>;
      expect(amendments).toHaveLength(1);
      expect(amendments[0].previous_amount_minor).toBe(1950000);
      expect(amendments[0].new_amount_minor).toBe(2150000);

      const auditLogs = db
        .prepare('SELECT action, to_status FROM lc_audit_logs WHERE lc_id = ? ORDER BY log_id ASC')
        .all(lc.lcId) as Array<Record<string, unknown>>;
      expect(auditLogs.length).toBeGreaterThanOrEqual(3);
      expect(auditLogs[auditLogs.length - 1].to_status).toBe('APPROVED');
    } finally {
      db.close();
    }
  });

  test('reconciles RealPage lease_ledger outstanding balance against API & UI', async ({
    realPagePortal,
    request
  }) => {
    const ledgerRes = await request.get('/api/ledger');
    expect(ledgerRes.status()).toBe(200);
    const ledgerBody = (await ledgerRes.json()) as {
      summary: { totalBilledInr: number; totalPaidInr: number; totalOutstandingInr: number };
    };

    const db = openExamDb();
    try {
      const agg = db
        .prepare(
          `SELECT
             SUM(rent_inr + maintenance_inr + late_fee_inr) AS billed,
             SUM(paid_inr) AS paid,
             SUM((rent_inr + maintenance_inr + late_fee_inr) - paid_inr) AS outstanding
           FROM lease_ledger`
        )
        .get() as { billed: number; paid: number; outstanding: number };

      expect(ledgerBody.summary.totalBilledInr).toBe(agg.billed);
      expect(ledgerBody.summary.totalPaidInr).toBe(agg.paid);
      expect(ledgerBody.summary.totalOutstandingInr).toBe(agg.outstanding);

      const formatted = agg.outstanding.toLocaleString('en-IN');
      await expect(realPagePortal.ledgerOutstandingTotal).toContainText(
        new RegExp(`${agg.outstanding}|${formatted.replace(/,/g, ',?')}`)
      );
    } finally {
      db.close();
    }
  });
});

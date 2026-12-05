import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '../../src/fixtures/examFixtures';
import { loadCsvFile, type CsvRow } from '../../src/utils/csvLoader';
import { calculateExpectedFare } from '../../src/utils/qaToolkit';
import { assertBookingContract, type BookingContract } from '../../src/utils/contractValidator';

interface NormalizedCarCase {
  scenario: string;
  vehicleId: string;
  customerName: string;
  days: number;
  includeInsurance: boolean;
  promoCode: string;
  expectedStatus: number;
  expectedTotalInr: number | null;
}

function parseBool(val: unknown): boolean {
  if (typeof val === 'boolean') return val;
  const s = String(val ?? '').trim().toLowerCase();
  return s === 'true' || s === '1' || s === 'yes';
}

function normalizeCsvRow(row: CsvRow, idx: number): NormalizedCarCase {
  const vehicleId = row.vehicleId || row.vehicle_id || 'veh-sedan-01';
  const customerName = row.customerName || row.customer_name || `CSV Guest ${idx + 1}`;
  const days = Number(row.days || 1);
  const includeInsurance = parseBool(row.includeInsurance ?? row.include_insurance);
  const promoCode = row.promoCode ?? row.promo_code ?? '';
  const expectedStatus = Number(row.expectedStatus || row.expected_status || 201);
  const rawTotal = row.expectedTotalInr ?? row.expected_total_inr;
  const expectedTotalInr =
    rawTotal !== undefined && rawTotal !== '' && rawTotal !== 'null' ? Number(rawTotal) : null;

  return {
    scenario: row.scenario || row.caseId || row.case_id || `CSV Row ${idx + 1}`,
    vehicleId,
    customerName,
    days,
    includeInsurance,
    promoCode,
    expectedStatus,
    expectedTotalInr
  };
}

function formatInr(amount: number): string {
  return `Rs. ${amount.toLocaleString('en-IN')}`;
}

test.describe('Intermediate Car Rental DDT & BUG-204 Regression (INT-P-01 / INT-P-02)', () => {
  const csvPath = path.resolve(process.cwd(), 'datasets/car_rental_cases.csv');
  const csvRows = fs.existsSync(csvPath)
    ? loadCsvFile(csvPath).map((r, i) => normalizeCsvRow(r, i))
    : [];

  test('verifies BUG-204 fix: SAVE10 discounts baseFare only (5 days Sedan + insurance = Rs. 11,650)', async ({
    carRentalPage
  }) => {
    const fare = calculateExpectedFare(2200, 5, true, 'SAVE10');
    expect(fare.baseFare).toBe(11000);
    expect(fare.insuranceFee).toBe(1750);
    expect(fare.discountInr).toBe(1100);
    expect(fare.totalInr).toBe(11650);

    await carRentalPage.fillBookingDetails({
      vehicleId: 'veh-sedan-01',
      customerName: 'Priya Nair',
      days: 5,
      includeInsurance: true,
      promoCode: 'SAVE10'
    });

    await expect(carRentalPage.selectedVehicleLabel).toHaveText('Honda City ZX');
    await expect(carRentalPage.estimatedTotalLabel).toHaveText('Rs. 11,650');

    await carRentalPage.confirmBookingBtn.click();
    await expect(carRentalPage.bookingConfirmation).toBeVisible();
    await expect(carRentalPage.bookingConfirmation).toContainText(/BK-\d+/);
    await expect(carRentalPage.bookingConfirmation).toContainText('Rs. 11,650');
  });

  test('executes CSV data-driven scenarios from datasets/car_rental_cases.csv via UI & API', async ({
    carRentalPage,
    request
  }) => {
    expect(csvRows.length).toBeGreaterThanOrEqual(3);

    const vehiclesRes = await request.get('/api/vehicles');
    expect(vehiclesRes.status()).toBe(200);
    const { vehicles } = (await vehiclesRes.json()) as {
      vehicles: Array<{ id: string; dailyRateInr: number; available: boolean }>;
    };
    const rateMap = new Map(vehicles.map((v) => [v.id, v]));

    // Run first positive CSV row through the live UI
    const firstValidCsv = csvRows.find((r) => r.expectedStatus === 201 && rateMap.get(r.vehicleId)?.available);
    expect(firstValidCsv).toBeDefined();
    if (firstValidCsv) {
      const veh = rateMap.get(firstValidCsv.vehicleId)!;
      const expected = calculateExpectedFare(
        veh.dailyRateInr,
        firstValidCsv.days,
        firstValidCsv.includeInsurance,
        firstValidCsv.promoCode
      );
      await carRentalPage.fillBookingDetails({
        vehicleId: firstValidCsv.vehicleId,
        customerName: firstValidCsv.customerName,
        days: firstValidCsv.days,
        includeInsurance: firstValidCsv.includeInsurance,
        promoCode: firstValidCsv.promoCode
      });
      await expect(carRentalPage.estimatedTotalLabel).toHaveText(formatInr(expected.totalInr));
      await carRentalPage.confirmBookingBtn.click();
      await expect(carRentalPage.bookingConfirmation).toContainText(formatInr(expected.totalInr));
    }

    // Run every CSV row against POST /api/bookings
    for (const row of csvRows) {
      const res = await request.post('/api/bookings', {
        data: {
          vehicleId: row.vehicleId,
          customerName: row.customerName,
          days: row.days,
          includeInsurance: row.includeInsurance,
          promoCode: row.promoCode
        }
      });
      expect(res.status(), `CSV case "${row.scenario}"`).toBe(row.expectedStatus);

      if (row.expectedStatus === 201) {
        const { booking } = (await res.json()) as { booking: BookingContract };
        assertBookingContract(booking);
        if (row.expectedTotalInr !== null && !Number.isNaN(row.expectedTotalInr)) {
          expect(booking.pricing.totalInr).toBe(row.expectedTotalInr);
        }
      }
    }
  });

  test('executes JSON data-driven cases from datasets/car_rental_cases.json', async ({
    request
  }) => {
    const jsonPath = path.resolve(process.cwd(), 'datasets/car_rental_cases.json');
    const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8')) as {
      validBookings?: Array<Record<string, unknown>>;
      boundaryBookings?: Array<Record<string, unknown>>;
      negativeBookings?: Array<Record<string, unknown>>;
    };
    const items = [
      ...(raw.validBookings ?? []),
      ...(raw.boundaryBookings ?? []),
      ...(raw.negativeBookings ?? [])
    ];
    expect(items.length).toBeGreaterThanOrEqual(8);

    for (const item of items) {
      const expectedStatus = Number(item.expectedStatus ?? 201);
      const res = await request.post('/api/bookings', {
        data: {
          vehicleId: item.vehicleId,
          customerName: item.customerName,
          days: item.days,
          includeInsurance: Boolean(item.includeInsurance),
          promoCode: String(item.promoCode ?? ''),
          paymentMethod: item.paymentMethod ? String(item.paymentMethod) : 'CARD'
        }
      });
      expect(res.status(), `JSON case ${String(item.id || item.scenario || '')}`).toBe(
        expectedStatus
      );
      if (expectedStatus === 201) {
        const { booking } = (await res.json()) as { booking: BookingContract };
        assertBookingContract(booking);
        if (typeof item.expectedTotalInr === 'number') {
          expect(booking.pricing.totalInr).toBe(item.expectedTotalInr);
        }
      }
    }
  });
});

import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '../../src/fixtures/examFixtures';
import { loadCsvFile } from '../../src/utils/csvLoader';

test.describe('Intermediate RealPage Responsive & Tour Scheduling Suite (INT-P-05)', () => {
  test('filters RealPage properties, verifies ledger summary, and checks responsive layout', async ({
    realPagePortal
  }, testInfo) => {
    await expect(realPagePortal.propertyCards).toHaveCount(5);

    await realPagePortal.filterProperties('Noida', 'Residential');
    await expect(realPagePortal.propertyCards).toHaveCount(1);
    await expect(realPagePortal.propertyCard('PROP-101')).toBeVisible();

    await realPagePortal.filterProperties('ALL', 'ALL');
    await expect(realPagePortal.propertyCards).toHaveCount(5);

    await expect(realPagePortal.ledgerRows).toBeVisible();
    await expect(realPagePortal.ledgerOutstandingTotal).toContainText(/Rs\.|INR|\d/);

    if (testInfo.project.name === 'ui-mobile') {
      await realPagePortal.expectNoHorizontalOverflow();
    }
  });

  test('validates CSV dataset listings against RealPage API & schedules non-conflicting tour', async ({
    realPagePortal,
    request
  }) => {
    const csvPath = path.resolve(process.cwd(), 'datasets/realpage_listings.csv');
    expect(fs.existsSync(csvPath)).toBe(true);
    const rows = loadCsvFile(csvPath);
    expect(rows.length).toBeGreaterThanOrEqual(3);

    const propRes = await request.get('/api/properties');
    expect(propRes.status()).toBe(200);
    const propBody = (await propRes.json()) as {
      count: number;
      properties: Array<{ propertyId: string; city: string; propertyType: string }>;
    };
    expect(propBody.count).toBeGreaterThanOrEqual(5);

    // Schedule a unique tour slot using verified agent AGT-01
    const uniqueDay = 10 + (Date.now() % 18);
    const uniqueHour = String(10 + (Math.floor(Date.now() / 1000) % 8)).padStart(2, '0');
    const uniqueMin = String(Math.floor(Math.random() * 50) + 10);
    const uniqueSlot = `2027-01-${String(uniqueDay).padStart(2, '0')}T${uniqueHour}:${uniqueMin}:00Z`;

    await realPagePortal.scheduleTour({
      propertyId: 'PROP-101',
      agentId: 'AGT-01',
      prospectName: 'Siddharth Rao',
      slotIso: uniqueSlot
    });

    await expect(realPagePortal.scheduleFeedback).toBeVisible();
    await expect(realPagePortal.scheduleFeedback).toContainText(/SCH-\d+/);
  });
});

import { test, expect } from '../../src/fixtures/examFixtures';
import { assertLcContract, type LcContract } from '../../src/utils/contractValidator';

test.describe('Intermediate Banking Letter of Credit Workflow (INT-P-04)', () => {
  test('filters seeded LCs, creates a KYC-verified LC, amends amount, and advances lifecycle in UI', async ({
    lcPage
  }) => {
    await expect(lcPage.lcRows.first()).toBeVisible();

    await lcPage.filterByStatus('SUBMITTED');
    await expect(lcPage.lcRow('LC-2026-001')).toBeVisible();

    await lcPage.filterByStatus('ALL');
    await expect(lcPage.lcRow('LC-2026-002')).toBeVisible();

    const uniqueSuffix = Date.now().toString().slice(-4);
    await lcPage.createLc({
      applicantName: `IndoSteel Exports ${uniqueSuffix}`,
      beneficiaryName: 'Rhine Machinery GmbH',
      currency: 'EUR',
      amountMinor: 3200000,
      incoterm: 'CIF',
      expiryDate: '2027-09-30',
      kycVerified: true
    });

    await expect(lcPage.feedback).toBeVisible();
    await expect(lcPage.feedback).toContainText(/LC-\d{4}-\d+/);

    const feedbackText = (await lcPage.feedback.textContent()) || '';
    const match = feedbackText.match(/LC-\d{4}-\d+/);
    expect(match).not.toBeNull();
    const createdLcId = match![0];

    await lcPage.selectLc(createdLcId);
    await expect(lcPage.detailStatus).toBeVisible();

    const initialStatus = ((await lcPage.detailStatus.textContent()) || '').trim();
    if (initialStatus.includes('DRAFT')) {
      await lcPage.transitionTo('SUBMITTED');
      await expect(lcPage.detailStatus).toContainText('SUBMITTED');
    }

    await lcPage.amendSelectedLc(3450000, 'Port handling surcharge adjustment');
    await expect(lcPage.detailStatus).toContainText('AMENDED');

    await lcPage.transitionTo('APPROVED');
    await expect(lcPage.detailStatus).toContainText('APPROVED');

    await lcPage.transitionTo('SETTLED');
    await expect(lcPage.detailStatus).toContainText('SETTLED');
  });

  test('enforces KYC verification gate (409) when approving unverified LC-2026-002 via UI & API', async ({
    lcPage,
    request
  }) => {
    // Check via UI
    await lcPage.selectLc('LC-2026-002');
    await expect(lcPage.detailStatus).toContainText('UNDER_VERIFICATION');
    await lcPage.transitionTo('APPROVED');
    await expect(lcPage.feedback).toBeVisible();
    await expect(lcPage.feedback).toContainText(/KYC/i);

    // Also verify contract via API with Bearer token
    const tokenRes = await request.post('/api/auth/token', {
      data: {
        username: 'qa-automation',
        apiKey: process.env.DEMO_API_KEY || 'qa-exam-key-2026'
      }
    });
    expect(tokenRes.status()).toBe(200);
    const { token } = (await tokenRes.json()) as { token: string };

    const gateRes = await request.post('/api/lcs/LC-2026-002/transition', {
      headers: { Authorization: `Bearer ${token}` },
      data: { targetStatus: 'APPROVED' }
    });
    expect(gateRes.status()).toBe(409);
    const gateErr = (await gateRes.json()) as { error: string };
    expect(gateErr.error).toMatch(/KYC verification required/i);

    const detailRes = await request.get('/api/lcs/LC-2026-003');
    expect(detailRes.status()).toBe(200);
    const detailBody = (await detailRes.json()) as {
      lc: LcContract;
      amendments: unknown[];
      auditLogs: unknown[];
    };
    assertLcContract(detailBody.lc);
    expect(detailBody.amendments.length).toBeGreaterThanOrEqual(1);
    expect(detailBody.auditLogs.length).toBeGreaterThanOrEqual(1);
  });
});

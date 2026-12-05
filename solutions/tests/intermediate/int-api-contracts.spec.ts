import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import {
  assertAgentContract,
  assertBookingContract,
  assertLcContract,
  assertPropertyContract,
  assertVehicleContract,
  type AgentContract,
  type BookingContract,
  type LcContract,
  type PropertyContract,
  type VehicleContract
} from '../../src/utils/contractValidator';

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (!addr || typeof addr === 'string') {
        srv.close(() => reject(new Error('Failed to acquire free port')));
        return;
      }
      const { port } = addr;
      srv.close(() => resolve(port));
    });
  });
}

async function waitForHealth(baseUrl: string): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return;
    } catch {
      // retry until server listens
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for isolated server at ${baseUrl}`);
}

test.describe('Intermediate Multi-Domain REST API & Contract Suite (INT-P-03 / INT-P-08)', () => {
  test('chains Bearer token auth from POST /api/auth/token to DELETE /api/bookings/:id', async ({
    request
  }) => {
    const badAuth = await request.post('/api/auth/token', {
      data: { username: 'qa-automation', apiKey: 'invalid-secret' }
    });
    expect(badAuth.status()).toBe(401);

    const createRes = await request.post('/api/bookings', {
      data: {
        vehicleId: 'veh-ev-03',
        customerName: 'Kabir Malhotra',
        days: 2,
        includeInsurance: false,
        paymentMethod: 'UPI'
      }
    });
    expect(createRes.status()).toBe(201);
    const { booking } = (await createRes.json()) as { booking: BookingContract };
    assertBookingContract(booking);

    const unauthDelete = await request.delete(`/api/bookings/${booking.bookingId}`);
    expect(unauthDelete.status()).toBe(401);

    const authRes = await request.post('/api/auth/token', {
      data: {
        username: 'qa-automation',
        apiKey: process.env.DEMO_API_KEY || 'qa-exam-key-2026'
      }
    });
    expect(authRes.status()).toBe(200);
    const authBody = (await authRes.json()) as {
      token: string;
      tokenType: string;
      expiresInSec: number;
      scope: string;
    };
    expect(authBody.tokenType).toBe('Bearer');
    expect(authBody.token).toMatch(/^qaex_/);

    const deleteRes = await request.delete(`/api/bookings/${booking.bookingId}`, {
      headers: { Authorization: `Bearer ${authBody.token}` }
    });
    expect(deleteRes.status()).toBe(200);
    const delBody = (await deleteRes.json()) as { deleted: boolean; bookingId: string };
    expect(delBody.deleted).toBe(true);
    expect(delBody.bookingId).toBe(booking.bookingId);

    const verifyGone = await request.get(`/api/bookings/${booking.bookingId}`);
    expect(verifyGone.status()).toBe(404);
  });

  test('validates Car Rental vehicles, 409 maintenance conflict, and 400 validation errors', async ({
    request
  }) => {
    const vehiclesRes = await request.get('/api/vehicles');
    expect(vehiclesRes.status()).toBe(200);
    const { vehicles } = (await vehiclesRes.json()) as { vehicles: VehicleContract[] };
    expect(vehicles.length).toBe(4);
    for (const v of vehicles) assertVehicleContract(v);

    const conflictRes = await request.post('/api/bookings', {
      data: {
        vehicleId: 'veh-maint-04',
        customerName: 'Vikram Singh',
        days: 2,
        includeInsurance: false
      }
    });
    expect(conflictRes.status()).toBe(409);

    const badDaysRes = await request.post('/api/bookings', {
      data: {
        vehicleId: 'veh-sedan-01',
        customerName: 'Vikram Singh',
        days: 31,
        includeInsurance: false
      }
    });
    expect(badDaysRes.status()).toBe(400);
  });

  test('validates Banking LC contracts, transitions, amendments, and 401/409 guards', async ({
    request
  }) => {
    const listRes = await request.get('/api/lcs');
    expect(listRes.status()).toBe(200);
    const listBody = (await listRes.json()) as { count: number; lcs: LcContract[] };
    expect(listBody.count).toBeGreaterThanOrEqual(4);
    for (const lc of listBody.lcs) assertLcContract(lc);

    const tokenRes = await request.post('/api/auth/token', {
      data: {
        username: 'qa-automation',
        apiKey: process.env.DEMO_API_KEY || 'qa-exam-key-2026'
      }
    });
    const { token } = (await tokenRes.json()) as { token: string };

    // Unauthenticated amend must return 401
    const unauthAmend = await request.post('/api/lcs/LC-2026-001/amend', {
      data: { newAmountMinor: 2600000, reason: 'Unauthenticated test' }
    });
    expect(unauthAmend.status()).toBe(401);

    // Settled LC-2026-004 cannot be amended (409)
    const settledAmend = await request.post('/api/lcs/LC-2026-004/amend', {
      headers: { Authorization: `Bearer ${token}` },
      data: { newAmountMinor: 126000000, reason: 'Post settlement edit attempt' }
    });
    expect(settledAmend.status()).toBe(409);

    // Calendar-invalid ISO date must return 400
    const invalidDateLcRes = await request.post('/api/lcs', {
      data: {
        applicantName: 'Kaveri Precision Tools',
        beneficiaryName: 'Alpine Bearings AG',
        currency: 'USD',
        amountMinor: 4200000,
        incoterm: 'FOB',
        expiryDate: '2026-02-31',
        kycVerified: true
      }
    });
    expect(invalidDateLcRes.status()).toBe(400);

    // Create fresh LC and validate transition + amendment
    const createLcRes = await request.post('/api/lcs', {
      data: {
        applicantName: 'Kaveri Precision Tools',
        beneficiaryName: 'Alpine Bearings AG',
        currency: 'USD',
        amountMinor: 4200000,
        incoterm: 'FOB',
        expiryDate: '2027-11-15',
        kycVerified: true
      }
    });
    expect(createLcRes.status()).toBe(201);
    const { lc } = (await createLcRes.json()) as { lc: LcContract };
    assertLcContract(lc);

    // Cannot jump straight from DRAFT/SUBMITTED to SETTLED (409)
    const illegalJump = await request.post(`/api/lcs/${lc.lcId}/transition`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { targetStatus: 'SETTLED' }
    });
    expect(illegalJump.status()).toBe(409);
  });

  test('validates RealPage properties, agents, tour conflict rules, and ledger summary math', async ({
    request
  }) => {
    const propsRes = await request.get('/api/properties?city=Noida');
    expect(propsRes.status()).toBe(200);
    const propsBody = (await propsRes.json()) as { count: number; properties: PropertyContract[] };
    expect(propsBody.count).toBeGreaterThanOrEqual(2);
    for (const p of propsBody.properties) assertPropertyContract(p);

    const agentsRes = await request.get('/api/agents');
    expect(agentsRes.status()).toBe(200);
    const agentsBody = (await agentsRes.json()) as { count: number; agents: AgentContract[] };
    expect(agentsBody.count).toBeGreaterThanOrEqual(3);
    for (const a of agentsBody.agents) assertAgentContract(a);

    // Unverified agent AGT-03 must fail with 409
    const unverifiedTour = await request.post('/api/schedules', {
      data: {
        propertyId: 'PROP-101',
        agentId: 'AGT-03',
        prospectName: 'Ritu Sen',
        slotIso: '2027-02-10T10:00:00Z'
      }
    });
    expect(unverifiedTour.status()).toBe(409);

    // Duplicate slot (PROP-101, 2026-12-20T10:00:00Z) must fail with 409
    const dupSlot = await request.post('/api/schedules', {
      data: {
        propertyId: 'PROP-101',
        agentId: 'AGT-01',
        prospectName: 'Ritu Sen',
        slotIso: '2026-12-20T10:00:00Z'
      }
    });
    expect(dupSlot.status()).toBe(409);

    // Calendar-invalid ISO date-time slot must return 400
    const invalidDateScheduleRes = await request.post('/api/schedules', {
      data: {
        propertyId: 'PROP-101',
        agentId: 'AGT-01',
        prospectName: 'Ritu Sen',
        slotIso: '2026-02-31T10:00:00Z'
      }
    });
    expect(invalidDateScheduleRes.status()).toBe(400);

    const ledgerRes = await request.get('/api/ledger');
    expect(ledgerRes.status()).toBe(200);
    const ledgerBody = (await ledgerRes.json()) as {
      count: number;
      entries: Array<{
        rentInr: number;
        maintenanceInr: number;
        lateFeeInr: number;
        paidInr: number;
      }>;
      summary: {
        totalBilledInr: number;
        totalPaidInr: number;
        totalOutstandingInr: number;
      };
    };
    expect(ledgerBody.count).toBeGreaterThanOrEqual(4);
    expect(ledgerBody.summary.totalOutstandingInr).toBe(
      ledgerBody.summary.totalBilledInr - ledgerBody.summary.totalPaidInr
    );
  });

  test('verifies POST /api/admin/reset against an isolated temp server and temp DB without mutating shared webServer DB', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-exam-reset-'));
    const tempDbPath = path.join(tempDir, 'isolated_exam.db');
    const port = await getFreePort();
    const baseUrl = `http://127.0.0.1:${port}`;

    const child = spawn(process.execPath, ['app/server.mjs'], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        PORT: String(port),
        HOST: '127.0.0.1',
        DB_PATH: tempDbPath
      },
      stdio: 'pipe'
    });

    try {
      await waitForHealth(baseUrl);

      // Mutate isolated DB by creating a booking
      const createRes = await fetch(`${baseUrl}/api/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vehicleId: 'veh-sedan-01',
          customerName: 'Isolated Reset Test',
          days: 1,
          includeInsurance: false
        })
      });
      expect(createRes.status).toBe(201);
      const { booking } = (await createRes.json()) as { booking: BookingContract };

      // Unauthenticated reset must return 401
      const unauthReset = await fetch(`${baseUrl}/api/admin/reset`, { method: 'POST' });
      expect(unauthReset.status).toBe(401);

      // Authenticated reset restores seeded rows and removes transient booking
      const authRes = await fetch(`${baseUrl}/api/auth/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: 'qa-automation',
          apiKey: process.env.DEMO_API_KEY || 'qa-exam-key-2026'
        })
      });
      const { token } = (await authRes.json()) as { token: string };

      const resetRes = await fetch(`${baseUrl}/api/admin/reset`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      expect(resetRes.status).toBe(200);
      const resetBody = (await resetRes.json()) as { reset: boolean };
      expect(resetBody.reset).toBe(true);

      const checkTransient = await fetch(`${baseUrl}/api/bookings/${booking.bookingId}`);
      expect(checkTransient.status).toBe(404);
    } finally {
      child.kill('SIGTERM');
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});

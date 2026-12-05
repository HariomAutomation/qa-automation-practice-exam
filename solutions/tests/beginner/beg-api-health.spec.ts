import { test, expect } from '@playwright/test';
import {
  assertVehicleContract,
  type VehicleContract
} from '../../src/utils/contractValidator';

test.describe('Beginner REST API Health & Read Suite (BEG-P-02)', () => {
  test('GET /api/health returns service readiness and dbReady true', async ({ request }) => {
    const res = await request.get('/api/health');
    expect(res.status()).toBe(200);

    const body = (await res.json()) as {
      status: string;
      service: string;
      dbReady: boolean;
    };
    expect(body.status).toBe('ok');
    expect(body.service).toBe('qa-automation-exam-sandbox');
    expect(body.dbReady).toBe(true);
  });

  test('GET /api/vehicles returns 4 seeded vehicles and supports query filters', async ({
    request
  }) => {
    const res = await request.get('/api/vehicles');
    expect(res.status()).toBe(200);

    const body = (await res.json()) as { count: number; vehicles: VehicleContract[] };
    expect(body.count).toBe(4);
    expect(body.vehicles).toHaveLength(4);
    for (const vehicle of body.vehicles) {
      assertVehicleContract(vehicle);
    }

    const evRes = await request.get('/api/vehicles?category=EV&available=true');
    expect(evRes.status()).toBe(200);
    const evBody = (await evRes.json()) as { count: number; vehicles: VehicleContract[] };
    expect(evBody.count).toBe(1);
    expect(evBody.vehicles[0].id).toBe('veh-ev-03');
  });

  test('GET /api/bookings/:id returns seeded BK-1001 and 404 for unknown ID', async ({
    request
  }) => {
    const okRes = await request.get('/api/bookings/BK-1001');
    expect(okRes.status()).toBe(200);

    const notFoundRes = await request.get('/api/bookings/BK-999999');
    expect(notFoundRes.status()).toBe(404);
  });
});

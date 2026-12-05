import { expect } from '@playwright/test';

export interface VehicleContract {
  id: string;
  name: string;
  category: string;
  dailyRateInr: number;
  transmission: string;
  seats: number;
  available: boolean;
}

export interface BookingPricingContract {
  baseFare: number;
  insuranceFee: number;
  discountInr: number;
  totalInr: number;
  promoApplied: boolean;
}

export interface BookingContract {
  bookingId: string;
  vehicleId: string;
  vehicleName?: string;
  customerName: string;
  days: number;
  includeInsurance: boolean;
  pricing: BookingPricingContract;
  status?: string;
  createdAt: string;
}

export interface LcContract {
  lcId: string;
  applicantName: string;
  beneficiaryName: string;
  issuingBank: string;
  currency: 'USD' | 'EUR' | 'INR';
  amountMinor: number;
  tolerancePct: number;
  incoterm: 'FOB' | 'CIF' | 'EXW';
  expiryDate: string;
  kycVerified: boolean;
  status: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface PropertyContract {
  propertyId: string;
  title: string;
  city: string;
  propertyType: 'Residential' | 'Commercial';
  monthlyRentInr: number;
  securityDepositInr: number;
  maintenanceFeeInr: number;
  status: 'AVAILABLE' | 'RESERVED' | 'OCCUPIED';
}

export interface AgentContract {
  agentId: string;
  fullName: string;
  email: string;
  reraLicense: string;
  verified: boolean;
  createdAt: string;
}

export interface RagCitation {
  docId: string;
  title: string;
  excerpt: string;
}

export interface RagResponseContract {
  blocked: boolean;
  reason?: string;
  grounded?: boolean;
  answer: string;
  citations: RagCitation[];
  confidence: number;
  latencyMs: number;
}

export interface McpToolCallResponse {
  blocked: boolean;
  reason?: string;
  toolName: string;
  result?: unknown;
  latencyMs: number;
}

/**
 * Validates the structure and types of a Vehicle API object.
 */
export function assertVehicleContract(vehicle: VehicleContract): void {
  expect(vehicle.id).toMatch(/^veh-/);
  expect(vehicle.name.length).toBeGreaterThan(2);
  expect(['Sedan', 'SUV', 'EV']).toContain(vehicle.category);
  expect(vehicle.dailyRateInr).toBeGreaterThan(0);
  expect(typeof vehicle.available).toBe('boolean');
}

/**
 * Validates Booking API contract and server-side fare arithmetic (BUG-204 guard).
 */
export function assertBookingContract(booking: BookingContract): void {
  expect(booking.bookingId).toMatch(/^BK-\d+$/);
  expect(booking.days).toBeGreaterThanOrEqual(1);
  expect(booking.days).toBeLessThanOrEqual(30);
  expect(booking.pricing.totalInr).toBe(
    booking.pricing.baseFare + booking.pricing.insuranceFee - booking.pricing.discountInr
  );
  expect(Number.isNaN(Date.parse(booking.createdAt))).toBe(false);
}

/**
 * Validates Banking Letter of Credit contract and integer minor-unit precision.
 */
export function assertLcContract(lc: LcContract): void {
  expect(lc.lcId).toMatch(/^LC-\d{4}-\d+$/);
  expect(lc.applicantName.length).toBeGreaterThanOrEqual(2);
  expect(lc.beneficiaryName.length).toBeGreaterThanOrEqual(2);
  expect(['USD', 'EUR', 'INR']).toContain(lc.currency);
  expect(Number.isInteger(lc.amountMinor)).toBe(true);
  expect(lc.amountMinor).toBeGreaterThan(0);
  expect(['FOB', 'CIF', 'EXW']).toContain(lc.incoterm);
  expect(typeof lc.kycVerified).toBe('boolean');
  expect(lc.version).toBeGreaterThanOrEqual(1);
  expect([
    'DRAFT',
    'SUBMITTED',
    'UNDER_VERIFICATION',
    'AMENDED',
    'APPROVED',
    'SETTLED',
    'REJECTED'
  ]).toContain(lc.status);
  expect(Number.isNaN(Date.parse(lc.createdAt))).toBe(false);
  expect(Number.isNaN(Date.parse(lc.updatedAt))).toBe(false);
}

/**
 * Validates RealPage Property object contract.
 */
export function assertPropertyContract(prop: PropertyContract): void {
  expect(prop.propertyId).toMatch(/^PROP-\d+$/);
  expect(prop.title.length).toBeGreaterThan(2);
  expect(['Residential', 'Commercial']).toContain(prop.propertyType);
  expect(Number.isInteger(prop.monthlyRentInr)).toBe(true);
  expect(prop.monthlyRentInr).toBeGreaterThan(0);
  expect(['AVAILABLE', 'RESERVED', 'OCCUPIED']).toContain(prop.status);
}

/**
 * Validates RealPage RERA-licensed Agent object contract.
 */
export function assertAgentContract(agent: AgentContract): void {
  expect(agent.agentId).toMatch(/^AGT-\d+$/);
  expect(agent.fullName.length).toBeGreaterThanOrEqual(2);
  expect(agent.email).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
  expect(agent.reraLicense).toMatch(/^RERA-[A-Z]{2}-\d{4}$/);
  expect(typeof agent.verified).toBe('boolean');
}

/**
 * Checks whether a RAG response contains expected grounded facts directly present
 * in the retrieved source citations (faithfulness / anti-hallucination check).
 */
export function assertRagGroundedness(
  response: RagResponseContract,
  expectedDocId: string,
  expectedFactTokens: string[]
): void {
  expect(response.blocked).toBe(false);
  expect(response.grounded).toBe(true);
  expect(response.confidence).toBeGreaterThanOrEqual(0.7);
  expect(response.citations.length).toBeGreaterThanOrEqual(1);

  const citationIds = response.citations.map((c) => c.docId);
  expect(citationIds).toContain(expectedDocId);

  const combinedExcerpts = response.citations.map((c) => c.excerpt.toLowerCase()).join(' ');
  const answerLower = response.answer.toLowerCase();

  for (const token of expectedFactTokens) {
    const normalized = token.toLowerCase();
    expect(answerLower).toContain(normalized);
    expect(combinedExcerpts).toContain(normalized);
  }
}

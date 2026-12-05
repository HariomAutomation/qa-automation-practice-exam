/**
 * Exam ID: INT-P-01 — Page Object Model (POM) Implementation (Starter Stub)
 * Role: QA Automation Engineer Practice Exam (Intermediate)
 *
 * Objective:
 *   Complete the `BookingPage` Page Object Model class using Playwright's
 *   `getByTestId` locators and clean, reusable interaction methods.
 *
 * How to verify:
 *   1. Implement all TODO locators and methods below.
 *   2. Import `BookingPage` in a test (or compare with
 *      `solutions/src/pages/CarRentalPage.ts`) and run:
 *        npm run typecheck
 *        npm run test:ui
 *
 * Contract reference (SPEC.md Section 4.3 — Car Rental `panel-car-rental`):
 *   - nav-car-rental
 *   - category-filter, available-only
 *   - vehicle-card-<id>, select-<id>
 *   - customer-name, rental-days, promo-code, include-insurance
 *   - selected-vehicle-name, estimated-total, book-btn
 *   - booking-confirmation, booking-error
 */

import { Locator, Page, expect } from '@playwright/test';

export interface BookingInput {
  vehicleId: string;
  customerName: string;
  days: number;
  includeInsurance: boolean;
  promoCode?: string;
}

export class BookingPage {
  readonly page: Page;
  readonly navCarRentalTab: Locator;
  readonly categoryFilter: Locator;
  readonly availableOnlyCheckbox: Locator;
  readonly vehicleCards: Locator;
  readonly customerNameInput: Locator;
  readonly rentalDaysInput: Locator;
  readonly promoCodeInput: Locator;
  readonly insuranceCheckbox: Locator;
  readonly selectedVehicleLabel: Locator;
  readonly estimatedTotalLabel: Locator;
  readonly bookButton: Locator;
  readonly bookingConfirmation: Locator;
  readonly bookingError: Locator;

  constructor(page: Page) {
    this.page = page;
    this.navCarRentalTab = page.getByTestId('nav-car-rental');
    this.categoryFilter = page.getByTestId('category-filter');
    this.availableOnlyCheckbox = page.getByTestId('available-only');
    this.vehicleCards = page.locator('[data-testid^="vehicle-card-"]');
    this.customerNameInput = page.getByTestId('customer-name');
    this.rentalDaysInput = page.getByTestId('rental-days');
    this.promoCodeInput = page.getByTestId('promo-code');
    this.insuranceCheckbox = page.getByTestId('include-insurance');
    this.selectedVehicleLabel = page.getByTestId('selected-vehicle-name');
    this.estimatedTotalLabel = page.getByTestId('estimated-total');
    this.bookButton = page.getByTestId('book-btn');

    // TODO 1: Initialize `bookingConfirmation` and `bookingError` using getByTestId.
    this.bookingConfirmation = page.locator('TODO_BOOKING_CONFIRMATION');
    this.bookingError = page.locator('TODO_BOOKING_ERROR');
  }

  /**
   * Opens `/` and ensures the Car Rental panel and vehicle cards are visible.
   */
  async open(): Promise<void> {
    await this.page.goto('/', { waitUntil: 'domcontentloaded' });
    await this.navCarRentalTab.click();
    await expect(this.vehicleCards.first()).toBeVisible();
  }

  /**
   * Returns the locator for a specific vehicle card (`vehicle-card-<id>`).
   */
  vehicleCard(vehicleId: string): Locator {
    // TODO 2: Return `this.page.getByTestId(...)` for `vehicle-card-${vehicleId}`.
    throw new Error(`TODO: Implement vehicleCard(${vehicleId})`);
  }

  /**
   * Returns the locator for a vehicle's Select button (`select-<id>`).
   */
  selectButton(vehicleId: string): Locator {
    // TODO 3: Return `this.page.getByTestId(...)` for `select-${vehicleId}`.
    throw new Error(`TODO: Implement selectButton(${vehicleId})`);
  }

  /**
   * Filters vehicles by category ('ALL' | 'Sedan' | 'SUV' | 'EV') and availability.
   */
  async filterVehicles(
    category: 'ALL' | 'Sedan' | 'SUV' | 'EV',
    availableOnly = false
  ): Promise<void> {
    // TODO 4: Use `selectOption` on `categoryFilter` and `setChecked` on `availableOnlyCheckbox`.
    throw new Error(`TODO: Implement filterVehicles(${category}, ${availableOnly})`);
  }

  /**
   * Selects a vehicle, fills customer/days/insurance/promo fields without submitting.
   */
  async fillBookingDetails(input: BookingInput): Promise<void> {
    // TODO 5: Click `this.selectButton(input.vehicleId)`, fill customerName, days,
    // setChecked on insuranceCheckbox, and fill promoCode (`input.promoCode ?? ''`).
    throw new Error(`TODO: Implement fillBookingDetails(${input.vehicleId})`);
  }

  /**
   * Fills booking fields and clicks the submit button (`book-btn`).
   */
  async submitBooking(input: BookingInput): Promise<void> {
    await this.fillBookingDetails(input);
    await this.bookButton.click();
  }

  /**
   * Reads the currently displayed estimated total text from `estimated-total`.
   */
  async getEstimatedTotalText(): Promise<string> {
    return (await this.estimatedTotalLabel.textContent())?.trim() ?? '';
  }
}

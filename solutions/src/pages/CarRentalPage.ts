import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from './BasePage';

export interface BookingFormInput {
  vehicleId: string;
  customerName: string;
  days: number;
  includeInsurance: boolean;
  promoCode?: string;
}

/**
 * Page Object Model for Domain 1: DriveFlow Car Rental System (panel-car-rental).
 */
export class CarRentalPage extends BasePage {
  readonly panel: Locator;
  readonly categoryFilter: Locator;
  readonly availableOnlyCheckbox: Locator;
  readonly vehicleList: Locator;
  readonly vehicleCards: Locator;
  readonly customerNameInput: Locator;
  readonly rentalDaysInput: Locator;
  readonly promoCodeInput: Locator;
  readonly insuranceCheckbox: Locator;
  readonly selectedVehicleLabel: Locator;
  readonly estimatedTotalLabel: Locator;
  readonly confirmBookingBtn: Locator;
  readonly bookingConfirmation: Locator;
  readonly bookingError: Locator;

  constructor(page: Page) {
    super(page);
    this.panel = page.getByTestId('panel-car-rental');
    this.categoryFilter = page.getByTestId('category-filter');
    this.availableOnlyCheckbox = page.getByTestId('available-only');
    this.vehicleList = page.getByTestId('vehicle-list');
    this.vehicleCards = page.locator('[data-testid^="vehicle-card-"]');
    this.customerNameInput = page.getByTestId('customer-name');
    this.rentalDaysInput = page.getByTestId('rental-days');
    this.promoCodeInput = page.getByTestId('promo-code');
    this.insuranceCheckbox = page.getByTestId('include-insurance');
    this.selectedVehicleLabel = page.getByTestId('selected-vehicle-name');
    this.estimatedTotalLabel = page.getByTestId('estimated-total');
    this.confirmBookingBtn = page.getByTestId('book-btn');
    this.bookingConfirmation = page.getByTestId('booking-confirmation');
    this.bookingError = page.getByTestId('booking-error');
  }

  async open(): Promise<void> {
    await this.navigateTo('/');
    await this.openTab('nav-car-rental');
    await expect(this.panel).toBeVisible();
    await expect(this.vehicleCards.first()).toBeVisible();
  }

  async filterVehicles(
    category: 'ALL' | 'Sedan' | 'SUV' | 'EV',
    availableOnly = false
  ): Promise<void> {
    await this.categoryFilter.selectOption(category);
    await this.availableOnlyCheckbox.setChecked(availableOnly);
  }

  vehicleCard(vehicleId: string): Locator {
    return this.page.getByTestId(`vehicle-card-${vehicleId}`);
  }

  selectButton(vehicleId: string): Locator {
    return this.page.getByTestId(`select-${vehicleId}`);
  }

  async selectVehicle(vehicleId: string): Promise<void> {
    await this.selectButton(vehicleId).click();
  }

  async fillBookingDetails(input: BookingFormInput): Promise<void> {
    await this.selectVehicle(input.vehicleId);
    await this.customerNameInput.fill(input.customerName);
    await this.rentalDaysInput.fill(String(input.days));
    await this.insuranceCheckbox.setChecked(input.includeInsurance);
    await this.promoCodeInput.fill(input.promoCode ?? '');
  }

  async submitBooking(input: BookingFormInput): Promise<void> {
    await this.fillBookingDetails(input);
    await this.confirmBookingBtn.click();
  }
}

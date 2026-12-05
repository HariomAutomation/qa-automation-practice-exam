import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from './BasePage';

export interface TourScheduleInput {
  propertyId: string;
  agentId: string;
  prospectName: string;
  slotIso: string;
}

/**
 * Page Object Model for Domain 3: RealPage Property Management Portal (panel-realpage).
 */
export class RealPagePortalPage extends BasePage {
  readonly panel: Locator;
  readonly cityFilter: Locator;
  readonly typeFilter: Locator;
  readonly propertyList: Locator;
  readonly propertyCards: Locator;
  readonly agentSelect: Locator;
  readonly prospectNameInput: Locator;
  readonly tourSlotInput: Locator;
  readonly scheduleTourBtn: Locator;
  readonly scheduleFeedback: Locator;
  readonly ledgerRows: Locator;
  readonly ledgerOutstandingTotal: Locator;

  constructor(page: Page) {
    super(page);
    this.panel = page.getByTestId('panel-realpage');
    this.cityFilter = page.getByTestId('prop-city-filter');
    this.typeFilter = page.getByTestId('prop-type-filter');
    this.propertyList = page.getByTestId('prop-list');
    this.propertyCards = page.locator('[data-testid^="prop-card-"]');
    this.agentSelect = page.getByTestId('agent-select');
    this.prospectNameInput = page.getByTestId('prospect-name-input');
    this.tourSlotInput = page.getByTestId('tour-slot-input');
    this.scheduleTourBtn = page.getByTestId('schedule-tour-btn');
    this.scheduleFeedback = page.getByTestId('schedule-feedback');
    this.ledgerRows = page.getByTestId('ledger-rows');
    this.ledgerOutstandingTotal = page.getByTestId('ledger-outstanding-total');
  }

  async open(): Promise<void> {
    await this.navigateTo('/');
    await this.openTab('nav-realpage');
    await expect(this.panel).toBeVisible();
    await expect(this.propertyCards.first()).toBeVisible();
  }

  propertyCard(propertyId: string): Locator {
    return this.page.getByTestId(`prop-card-${propertyId}`);
  }

  selectPropertyButton(propertyId: string): Locator {
    return this.page.getByTestId(`select-prop-${propertyId}`);
  }

  async filterProperties(city: string, propertyType: string): Promise<void> {
    await this.cityFilter.selectOption(city);
    await this.typeFilter.selectOption(propertyType);
  }

  async scheduleTour(input: TourScheduleInput): Promise<void> {
    await this.selectPropertyButton(input.propertyId).click();
    await this.agentSelect.selectOption(input.agentId);
    await this.prospectNameInput.fill(input.prospectName);
    await this.tourSlotInput.fill(input.slotIso);
    await this.scheduleTourBtn.click();
  }
}

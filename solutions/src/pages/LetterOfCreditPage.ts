import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from './BasePage';

export interface CreateLcFormInput {
  applicantName: string;
  beneficiaryName: string;
  currency: 'USD' | 'EUR' | 'INR';
  amountMinor: number;
  incoterm: 'FOB' | 'CIF' | 'EXW';
  expiryDate: string;
  kycVerified: boolean;
}

/**
 * Page Object Model for Domain 2: Federal Bank Letter of Credit Workflow (panel-banking-lc).
 */
export class LetterOfCreditPage extends BasePage {
  readonly panel: Locator;
  readonly statusFilter: Locator;
  readonly lcList: Locator;
  readonly lcRows: Locator;
  readonly applicantInput: Locator;
  readonly beneficiaryInput: Locator;
  readonly currencySelect: Locator;
  readonly amountInput: Locator;
  readonly incotermSelect: Locator;
  readonly expiryInput: Locator;
  readonly kycCheckbox: Locator;
  readonly createBtn: Locator;
  readonly feedback: Locator;
  readonly detailStatus: Locator;
  readonly targetStatusSelect: Locator;
  readonly advanceBtn: Locator;
  readonly amendAmountInput: Locator;
  readonly amendReasonInput: Locator;
  readonly amendBtn: Locator;

  constructor(page: Page) {
    super(page);
    this.panel = page.getByTestId('panel-banking-lc');
    this.statusFilter = page.getByTestId('lc-status-filter');
    this.lcList = page.getByTestId('lc-list');
    this.lcRows = page.locator('[data-testid^="lc-row-"]');
    this.applicantInput = page.getByTestId('lc-applicant-input');
    this.beneficiaryInput = page.getByTestId('lc-beneficiary-input');
    this.currencySelect = page.getByTestId('lc-currency-select');
    this.amountInput = page.getByTestId('lc-amount-input');
    this.incotermSelect = page.getByTestId('lc-incoterm-select');
    this.expiryInput = page.getByTestId('lc-expiry-input');
    this.kycCheckbox = page.getByTestId('lc-kyc-checkbox');
    this.createBtn = page.getByTestId('lc-create-btn');
    this.feedback = page.getByTestId('lc-feedback');
    this.detailStatus = page.getByTestId('lc-detail-status');
    this.targetStatusSelect = page.getByTestId('lc-target-status-select');
    this.advanceBtn = page.getByTestId('lc-advance-btn');
    this.amendAmountInput = page.getByTestId('lc-amend-amount-input');
    this.amendReasonInput = page.getByTestId('lc-amend-reason-input');
    this.amendBtn = page.getByTestId('lc-amend-btn');
  }

  async open(): Promise<void> {
    await this.navigateTo('/');
    await this.openTab('nav-banking-lc');
    await expect(this.panel).toBeVisible();
    await expect(this.lcRows.first()).toBeVisible();
  }

  lcRow(lcId: string): Locator {
    return this.page.getByTestId(`lc-row-${lcId}`);
  }

  selectLcButton(lcId: string): Locator {
    return this.page.getByTestId(`select-lc-${lcId}`);
  }

  async selectLc(lcId: string): Promise<void> {
    await this.selectLcButton(lcId).click();
  }

  async filterByStatus(status: string): Promise<void> {
    await this.statusFilter.selectOption(status);
  }

  async createLc(input: CreateLcFormInput): Promise<void> {
    await this.applicantInput.fill(input.applicantName);
    await this.beneficiaryInput.fill(input.beneficiaryName);
    await this.currencySelect.selectOption(input.currency);
    await this.amountInput.fill(String(input.amountMinor));
    await this.incotermSelect.selectOption(input.incoterm);
    await this.expiryInput.fill(input.expiryDate);
    await this.kycCheckbox.setChecked(input.kycVerified);
    await this.createBtn.click();
  }

  async transitionTo(targetStatus: string): Promise<void> {
    await this.targetStatusSelect.selectOption(targetStatus);
    await this.advanceBtn.click();
  }

  async amendSelectedLc(newAmountMinor: number, reason: string): Promise<void> {
    await this.amendAmountInput.fill(String(newAmountMinor));
    await this.amendReasonInput.fill(reason);
    await this.amendBtn.click();
  }
}

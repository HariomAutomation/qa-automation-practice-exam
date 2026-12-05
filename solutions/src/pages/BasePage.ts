import { Locator, Page, expect } from '@playwright/test';

export type NavTabTestId =
  | 'nav-car-rental'
  | 'nav-banking-lc'
  | 'nav-realpage'
  | 'nav-ai-mcp';

/**
 * Shared base Page Object providing navigation, responsive drawer handling,
 * and common page assertions across all QA Automation Engineer exam domains.
 */
export class BasePage {
  protected readonly page: Page;
  readonly mobileMenuBtn: Locator;

  constructor(page: Page) {
    this.page = page;
    this.mobileMenuBtn = page.getByTestId('mobile-menu-btn');
  }

  /**
   * Navigates to a route relative to baseURL and waits for DOM readiness.
   */
  async navigateTo(path = '/'): Promise<void> {
    await this.page.goto(path, { waitUntil: 'domcontentloaded' });
  }

  /**
   * Verifies the expected page title substring.
   */
  async expectTitleContains(expected: string): Promise<void> {
    await expect(this.page).toHaveTitle(new RegExp(expected, 'i'));
  }

  /**
   * Switches to a domain tab, automatically opening the mobile drawer if visible.
   */
  async openTab(tabTestId: NavTabTestId): Promise<void> {
    const tab = this.page.getByTestId(tabTestId);
    const isMenuBtnVisible = await this.mobileMenuBtn.isVisible().catch(() => false);
    if (isMenuBtnVisible) {
      const expanded = await this.mobileMenuBtn.getAttribute('aria-expanded');
      const isTabVisible = await tab.isVisible().catch(() => false);
      if (expanded !== 'true' && !isTabVisible) {
        await this.mobileMenuBtn.click();
      }
    }
    await expect(tab).toBeVisible();
    await tab.click();
  }

  /**
   * Asserts that the viewport has zero horizontal overflow (scrollWidth <= innerWidth).
   */
  async expectNoHorizontalOverflow(): Promise<void> {
    const hasOverflow = await this.page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflow).toBe(false);
  }
}

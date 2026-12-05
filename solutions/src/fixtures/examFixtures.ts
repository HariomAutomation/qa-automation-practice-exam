import { test as base } from '@playwright/test';
import { AiAssistantPage } from '../pages/AiAssistantPage';
import { CarRentalPage } from '../pages/CarRentalPage';
import { LetterOfCreditPage } from '../pages/LetterOfCreditPage';
import { RealPagePortalPage } from '../pages/RealPagePortalPage';

export interface ExamFixtures {
  carRentalPage: CarRentalPage;
  lcPage: LetterOfCreditPage;
  realPagePortal: RealPagePortalPage;
  aiAssistantPage: AiAssistantPage;
}

/**
 * Custom Playwright fixtures injecting ready-to-use domain Page Objects into tests.
 */
export const test = base.extend<ExamFixtures>({
  carRentalPage: async ({ page }, use) => {
    const carRentalPage = new CarRentalPage(page);
    await carRentalPage.open();
    await use(carRentalPage);
  },
  lcPage: async ({ page }, use) => {
    const lcPage = new LetterOfCreditPage(page);
    await lcPage.open();
    await use(lcPage);
  },
  realPagePortal: async ({ page }, use) => {
    const realPagePortal = new RealPagePortalPage(page);
    await realPagePortal.open();
    await use(realPagePortal);
  },
  aiAssistantPage: async ({ page }, use) => {
    const aiAssistantPage = new AiAssistantPage(page);
    await aiAssistantPage.open();
    await use(aiAssistantPage);
  }
});

export { expect } from '@playwright/test';

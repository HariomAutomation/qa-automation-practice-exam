import { test, expect } from '../../src/fixtures/examFixtures';
import { BasePage } from '../../src/pages/BasePage';

test.describe('Beginner UI Smoke Suite (BEG-P-01)', () => {
  test('renders Car Rental catalog, filters vehicles, and disables maintenance unit', async ({
    carRentalPage
  }, testInfo) => {
    await expect(carRentalPage.vehicleCards).toHaveCount(4);

    await carRentalPage.filterVehicles('SUV', false);
    await expect(carRentalPage.vehicleCards).toHaveCount(2);

    await carRentalPage.filterVehicles('SUV', true);
    await expect(carRentalPage.vehicleCards).toHaveCount(1);
    await expect(carRentalPage.vehicleCard('veh-suv-02')).toBeVisible();

    await carRentalPage.filterVehicles('ALL', false);
    await expect(carRentalPage.selectButton('veh-maint-04')).toBeDisabled();

    if (testInfo.project.name === 'ui-mobile') {
      await carRentalPage.expectNoHorizontalOverflow();
    }
  });

  test('shows validation error when submitting blank customer name', async ({
    carRentalPage
  }) => {
    await carRentalPage.submitBooking({
      vehicleId: 'veh-sedan-01',
      customerName: '   ',
      days: 2,
      includeInsurance: true
    });

    await expect(carRentalPage.bookingError).toBeVisible();
    await expect(carRentalPage.bookingError).toContainText(/customer name/i);
  });

  test('completes BEG-P-01 SAVE10 booking workflow and verifies confirmation', async ({
    carRentalPage
  }) => {
    await carRentalPage.fillBookingDetails({
      vehicleId: 'veh-sedan-01',
      customerName: 'Aarav Sharma',
      days: 3,
      includeInsurance: true,
      promoCode: 'SAVE10'
    });

    await expect(carRentalPage.estimatedTotalLabel).toHaveText('Rs. 6,990');
    await carRentalPage.confirmBookingBtn.click();

    await expect(carRentalPage.bookingConfirmation).toBeVisible();
    await expect(carRentalPage.bookingConfirmation).toContainText(/BK-\d+/);
    await expect(carRentalPage.bookingConfirmation).toContainText('Rs. 6,990');
  });

  test('navigates cleanly across all domain tabs on desktop and mobile viewports', async ({
    page
  }, testInfo) => {
    const basePage = new BasePage(page);
    await basePage.navigateTo('/');
    await basePage.expectTitleContains('QA');

    await basePage.openTab('nav-banking-lc');
    await expect(page.getByTestId('panel-banking-lc')).toBeVisible();

    await basePage.openTab('nav-realpage');
    await expect(page.getByTestId('panel-realpage')).toBeVisible();

    await basePage.openTab('nav-ai-mcp');
    await expect(page.getByTestId('panel-ai-mcp')).toBeVisible();

    await basePage.openTab('nav-car-rental');
    await expect(page.getByTestId('panel-car-rental')).toBeVisible();

    if (testInfo.project.name === 'ui-mobile') {
      await basePage.expectNoHorizontalOverflow();
    }
  });
});

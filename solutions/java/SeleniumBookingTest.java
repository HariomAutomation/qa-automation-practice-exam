import java.time.Duration;
import selenium_mock.By;
import selenium_mock.MockWebDriver;
import selenium_mock.WebDriver;
import selenium_mock.WebDriverWait;
import selenium_mock.WebElement;

/**
 * Reference Solution for INT-P-07 (Foundational Selenium WebDriver POM + Explicit Wait).
 */
public class SeleniumBookingTest {

    static class CarRentalSeleniumPage {
        private final WebDriver driver;
        private final WebDriverWait wait;

        private final By customerNameInput = By.dataTestId("customer-name");
        private final By rentalDaysInput = By.dataTestId("rental-days");
        private final By promoCodeInput = By.dataTestId("promo-code");
        private final By insuranceCheckbox = By.dataTestId("include-insurance");
        private final By estimatedTotalLabel = By.dataTestId("estimated-total");
        private final By bookBtn = By.dataTestId("book-btn");
        private final By confirmationAlert = By.dataTestId("booking-confirmation");
        private final By errorAlert = By.dataTestId("booking-error");

        CarRentalSeleniumPage(WebDriver driver) {
            this.driver = driver;
            this.wait = new WebDriverWait(driver, Duration.ofSeconds(3));
        }

        void open() {
            driver.get("http://127.0.0.1:4185/");
            wait.until(d -> d.findElement(bookBtn).isDisplayed());
        }

        void selectVehicle(String vehicleId) {
            driver.findElement(By.dataTestId("select-" + vehicleId)).click();
        }

        boolean isVehicleSelectEnabled(String vehicleId) {
            return driver.findElement(By.dataTestId("select-" + vehicleId)).isEnabled();
        }

        void setInsurance(boolean checked) {
            WebElement el = driver.findElement(insuranceCheckbox);
            if (el.isSelected() != checked) {
                el.click();
            }
        }

        void submitBooking(String vehicleId, String customerName, int days, boolean insurance, String promo) {
            selectVehicle(vehicleId);
            WebElement nameEl = driver.findElement(customerNameInput);
            nameEl.clear();
            nameEl.sendKeys(customerName);

            WebElement daysEl = driver.findElement(rentalDaysInput);
            daysEl.clear();
            daysEl.sendKeys(String.valueOf(days));

            setInsurance(insurance);

            WebElement promoEl = driver.findElement(promoCodeInput);
            promoEl.clear();
            promoEl.sendKeys(promo);

            driver.findElement(bookBtn).click();
        }

        String getEstimatedTotal() {
            return driver.findElement(estimatedTotalLabel).getText();
        }

        String waitForConfirmationText() {
            WebElement el = wait.until(d -> {
                WebElement candidate = d.findElement(confirmationAlert);
                return candidate.isDisplayed() ? candidate : null;
            });
            return el.getText();
        }

        String waitForErrorText() {
            WebElement el = wait.until(d -> {
                WebElement candidate = d.findElement(errorAlert);
                return candidate.isDisplayed() ? candidate : null;
            });
            return el.getText();
        }
    }

    private static void assertCondition(boolean condition, String message) {
        if (!condition) {
            throw new AssertionError("Assertion failed: " + message);
        }
    }

    public static void main(String[] args) {
        WebDriver driver = new MockWebDriver();
        try {
            CarRentalSeleniumPage page = new CarRentalSeleniumPage(driver);
            page.open();

            // 1. Maintenance vehicle must be disabled
            assertCondition(
                    !page.isVehicleSelectEnabled("veh-maint-04"),
                    "Maintenance vehicle veh-maint-04 must be disabled"
            );

            // 2. Positive BUG-204 checkout flow with Explicit Wait
            page.submitBooking("veh-sedan-01", "Priya Nair", 5, true, "SAVE10");
            assertCondition(
                    "Rs. 11,650".equals(page.getEstimatedTotal()),
                    "Estimated total should be Rs. 11,650, got: " + page.getEstimatedTotal()
            );

            String confirmation = page.waitForConfirmationText();
            assertCondition(
                    confirmation.contains("BK-") && confirmation.contains("Rs. 11,650"),
                    "Confirmation should contain BK-* and Rs. 11,650, got: " + confirmation
            );

            // 3. Negative validation for blank customer name
            page.submitBooking("veh-suv-02", "   ", 2, false, "");
            String errText = page.waitForErrorText();
            assertCondition(
                    errText.toLowerCase().contains("customer name"),
                    "Error alert should mention customer name, got: " + errText
            );

            System.out.println("PASS: SeleniumBookingTest verified POM, Explicit Wait, and booking flows.");
        } finally {
            driver.quit();
        }
    }
}

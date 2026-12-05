/**
 * Exam ID: INT-P-07 — Foundational Selenium WebDriver & Explicit Wait Exercise
 * Role: QA Automation Engineer Practice Exam (Intermediate)
 *
 * Objective:
 *   Practice Selenium WebDriver locator strategies (`By`), Page Object Model
 *   methods, and Explicit Waits (`WebDriverWait`) vs Implicit Wait pitfalls using
 *   the pure-JDK `selenium_mock` package in `solutions/java/selenium_mock/`.
 *
 * Why Explicit Wait > Implicit Wait + Thread.sleep:
 *   - `Thread.sleep(...)` introduces brittle fixed delays (slowing suites or
 *     failing under CI load).
 *   - Mixing global Implicit Waits with Explicit Waits causes unpredictable
 *     cumulative timeout behavior in Selenium WebDriver.
 *   - `WebDriverWait` polls a targeted expected condition only as long as needed.
 *
 * How to compile & run (pure JDK 21, zero Maven/JARs required):
 *   javac -cp solutions/java practice-starter/intermediate/SeleniumLocatorExercise.java
 *   java -cp solutions/java:practice-starter/intermediate SeleniumLocatorExercise
 *
 * Reference Solution:
 *   `solutions/java/SeleniumBookingTest.java`
 */

import java.time.Duration;
import selenium_mock.By;
import selenium_mock.MockWebDriver;
import selenium_mock.WebDriver;
import selenium_mock.WebDriverWait;
import selenium_mock.WebElement;

public class SeleniumLocatorExercise {

    // Exact data-testid locators matching solutions/java/selenium_mock/By.java
    private static final By CATEGORY_FILTER = By.dataTestId("category-filter");
    private static final By AVAILABLE_ONLY = By.dataTestId("available-only");
    private static final By SEDAN_CARD = By.dataTestId("vehicle-card-veh-sedan-01");
    private static final By SEDAN_SELECT_BTN = By.dataTestId("select-veh-sedan-01");
    private static final By CUSTOMER_NAME = By.dataTestId("customer-name");
    private static final By RENTAL_DAYS = By.dataTestId("rental-days");
    private static final By PROMO_CODE = By.dataTestId("promo-code");
    private static final By BOOK_BTN = By.dataTestId("book-btn");
    private static final By BOOKING_CONFIRMATION = By.dataTestId("booking-confirmation");

    private final WebDriver driver;
    private final WebDriverWait wait;

    public SeleniumLocatorExercise(WebDriver driver) {
        this.driver = driver;
        // Explicit wait configured with 5-second timeout (avoid mixing with implicit wait)
        this.wait = new WebDriverWait(driver, Duration.ofSeconds(5));
    }

    /**
     * TODO 1: Filter vehicles to "Sedan", wait for `vehicle-card-veh-sedan-01`,
     * and select `veh-sedan-01`.
     * Hint: Use `driver.findElement(...)` with `CATEGORY_FILTER`, `AVAILABLE_ONLY`,
     * `SEDAN_CARD`, and `SEDAN_SELECT_BTN` (aligned with `MockWebDriver`).
     */
    public void selectAvailableSedan() {
        // TODO: Replace with Selenium WebDriver actions:
        //   driver.findElement(CATEGORY_FILTER).sendKeys("Sedan");
        //   driver.findElement(AVAILABLE_ONLY).click();
        //   wait.until(d -> d.findElement(SEDAN_CARD).isDisplayed());
        //   driver.findElement(SEDAN_SELECT_BTN).click();
        throw new UnsupportedOperationException("TODO 1: Implement selectAvailableSedan()");
    }

    /**
     * TODO 2: Fill customer details, apply promo code, submit booking, and wait
     * explicitly until `BOOKING_CONFIRMATION` is displayed before returning its text.
     * Note: Always call `.clear()` before `sendKeys(...)` on pre-populated inputs
     * such as `rental-days` (which `MockWebDriver` pre-populates with `"3"` —
     * omitting `.clear()` produces `"35"` and triggers a validation error).
     */
    public String submitBookingAndWaitForConfirmation(String customerName, int days, String promoCode) {
        // TODO: Replace Thread.sleep anti-pattern with WebDriverWait.until(...)
        //   WebElement nameEl = driver.findElement(CUSTOMER_NAME);
        //   nameEl.clear();
        //   nameEl.sendKeys(customerName);
        //   WebElement daysEl = driver.findElement(RENTAL_DAYS);
        //   daysEl.clear();
        //   daysEl.sendKeys(String.valueOf(days));
        //   WebElement promoEl = driver.findElement(PROMO_CODE);
        //   promoEl.clear();
        //   promoEl.sendKeys(promoCode);
        //   driver.findElement(BOOK_BTN).click();
        //   WebElement confirmation = wait.until(d -> {
        //       WebElement el = d.findElement(BOOKING_CONFIRMATION);
        //       return el.isDisplayed() ? el : null;
        //   });
        //   return confirmation.getText();
        throw new UnsupportedOperationException("TODO 2: Implement submitBookingAndWaitForConfirmation()");
    }

    public static void main(String[] args) {
        WebDriver driver = new MockWebDriver();
        try {
            driver.get("http://127.0.0.1:4185/");

            SeleniumLocatorExercise exercise = new SeleniumLocatorExercise(driver);
            exercise.selectAvailableSedan();
            String confirmationText = exercise.submitBookingAndWaitForConfirmation("Aarav Sharma", 5, "SAVE10");

            if (confirmationText == null || !confirmationText.contains("BK-")) {
                throw new AssertionError("Expected booking confirmation with BK- ID, got: " + confirmationText);
            }
            System.out.println("[PASS] INT-P-07 Selenium confirmation: " + confirmationText);
        } finally {
            driver.quit();
        }
    }
}

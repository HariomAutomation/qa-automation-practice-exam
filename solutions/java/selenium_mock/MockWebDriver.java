package selenium_mock;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;

/**
 * Deterministic in-memory mock WebDriver simulating the DriveFlow Car Rental UI
 * for pure-JDK Core Java + Selenium WebDriver practice and verification.
 */
public class MockWebDriver implements WebDriver {
    private String currentUrl = "about:blank";
    private String title = "";
    private final Map<String, MockElement> elementsByTestId = new LinkedHashMap<>();
    private String selectedVehicleId = "veh-sedan-01";
    private int bookingCounter = 1003;
    private long confirmationReadyAtMs = 0L;
    private String pendingConfirmationText = "";

    private static final class MockElement implements WebElement {
        private final String testId;
        private String text;
        private String value;
        private boolean displayed;
        private boolean enabled;
        private boolean selected;
        private final Runnable onClick;
        private final Runnable onChange;

        MockElement(
                String testId,
                String text,
                String value,
                boolean displayed,
                boolean enabled,
                boolean selected,
                Runnable onClick,
                Runnable onChange
        ) {
            this.testId = testId;
            this.text = text;
            this.value = value;
            this.displayed = displayed;
            this.enabled = enabled;
            this.selected = selected;
            this.onClick = onClick;
            this.onChange = onChange;
        }

        @Override
        public void click() {
            if (!displayed) {
                throw new IllegalStateException("Element not visible: " + testId);
            }
            if (!enabled) {
                throw new IllegalStateException("Element is disabled: " + testId);
            }
            if (onClick != null) {
                onClick.run();
            }
        }

        @Override
        public void sendKeys(CharSequence... keysToSend) {
            if (!enabled) {
                throw new IllegalStateException("Element is disabled: " + testId);
            }
            StringBuilder incoming = new StringBuilder();
            for (CharSequence seq : keysToSend) {
                incoming.append(seq);
            }
            String incomingStr = incoming.toString();
            if ("category-filter".equals(testId)
                    && ("ALL".equalsIgnoreCase(incomingStr)
                    || "Sedan".equalsIgnoreCase(incomingStr)
                    || "SUV".equalsIgnoreCase(incomingStr)
                    || "EV".equalsIgnoreCase(incomingStr))) {
                this.value = incomingStr;
            } else {
                StringBuilder sb = new StringBuilder(value == null ? "" : value);
                sb.append(incomingStr);
                this.value = sb.toString();
            }
            if (onChange != null) {
                onChange.run();
            }
        }

        @Override
        public void clear() {
            this.value = "";
            if (onChange != null) {
                onChange.run();
            }
        }

        @Override
        public String getText() {
            return text == null ? "" : text;
        }

        @Override
        public String getAttribute(String name) {
            if ("value".equalsIgnoreCase(name)) return value;
            if ("data-testid".equalsIgnoreCase(name)) return testId;
            if ("disabled".equalsIgnoreCase(name)) return enabled ? null : "true";
            return null;
        }

        @Override
        public boolean isDisplayed() {
            return displayed;
        }

        @Override
        public boolean isEnabled() {
            return enabled;
        }

        @Override
        public boolean isSelected() {
            return selected;
        }
    }

    @Override
    public void get(String url) {
        this.currentUrl = url;
        this.title = "QA Automation Engineer Practice Sandbox";
        initCarRentalDom();
    }

    private void initCarRentalDom() {
        elementsByTestId.clear();

        register("category-filter", "", "ALL", true, true, false, null, this::updateVehicleFilterVisibility);
        register("available-only", "", "false", true, true, false, () -> {
            MockElement avail = elementsByTestId.get("available-only");
            avail.selected = !avail.selected;
            avail.value = String.valueOf(avail.selected);
            updateVehicleFilterVisibility();
        }, this::updateVehicleFilterVisibility);

        register("vehicle-card-veh-sedan-01", "Honda City ZX", "", true, true, false, null, null);
        register("vehicle-card-veh-suv-02", "Mahindra XUV700", "", true, true, false, null, null);
        register("vehicle-card-veh-ev-03", "Tata Nexon EV Max", "", true, true, false, null, null);
        register("vehicle-card-veh-maint-04", "Toyota Innova Hycross", "", true, true, false, null, null);

        register("select-veh-sedan-01", "Selected", "", true, true, false, () -> {
            selectedVehicleId = "veh-sedan-01";
            recalculatePreview();
        }, null);

        register("select-veh-suv-02", "Select", "", true, true, false, () -> {
            selectedVehicleId = "veh-suv-02";
            recalculatePreview();
        }, null);

        register("select-veh-ev-03", "Select", "", true, true, false, () -> {
            selectedVehicleId = "veh-ev-03";
            recalculatePreview();
        }, null);

        register("select-veh-maint-04", "Select", "", true, false, false, null, null);

        register("customer-name", "", "", true, true, false, null, null);
        register("rental-days", "", "3", true, true, false, null, this::recalculatePreview);
        register("promo-code", "", "", true, true, false, null, this::recalculatePreview);
        register("include-insurance", "", "true", true, true, true, () -> {
            MockElement ins = elementsByTestId.get("include-insurance");
            ins.selected = !ins.selected;
            recalculatePreview();
        }, this::recalculatePreview);

        register("selected-vehicle-name", "Honda City ZX", "", true, true, false, null, null);
        register("estimated-total", "Rs. 7,650", "", true, true, false, null, null);

        register("book-btn", "Confirm Booking", "", true, true, false, this::submitBooking, null);
        register("booking-confirmation", "", "", false, true, false, null, null);
        register("booking-error", "", "", false, true, false, null, null);

        recalculatePreview();
        updateVehicleFilterVisibility();
    }

    private void updateVehicleFilterVisibility() {
        MockElement catEl = elementsByTestId.get("category-filter");
        MockElement availEl = elementsByTestId.get("available-only");
        String cat = catEl == null || catEl.value == null || catEl.value.isBlank()
                ? "ALL"
                : catEl.value.trim();
        boolean availOnly = availEl != null && availEl.selected;

        updateCardVisibility("vehicle-card-veh-sedan-01", "Sedan", true, cat, availOnly);
        updateCardVisibility("vehicle-card-veh-suv-02", "SUV", true, cat, availOnly);
        updateCardVisibility("vehicle-card-veh-ev-03", "EV", true, cat, availOnly);
        updateCardVisibility("vehicle-card-veh-maint-04", "SUV", false, cat, availOnly);
    }

    private void updateCardVisibility(
            String cardTestId,
            String cardCategory,
            boolean cardAvailable,
            String selectedCategory,
            boolean availOnly
    ) {
        MockElement card = elementsByTestId.get(cardTestId);
        if (card == null) {
            return;
        }
        boolean matchesCategory = "ALL".equalsIgnoreCase(selectedCategory)
                || cardCategory.equalsIgnoreCase(selectedCategory);
        boolean matchesAvailability = !availOnly || cardAvailable;
        card.displayed = matchesCategory && matchesAvailability;
    }

    private void register(
            String testId,
            String text,
            String value,
            boolean displayed,
            boolean enabled,
            boolean selected,
            Runnable onClick,
            Runnable onChange
    ) {
        elementsByTestId.put(
                testId,
                new MockElement(testId, text, value, displayed, enabled, selected, onClick, onChange)
        );
    }

    private int dailyRateFor(String vehicleId) {
        return switch (vehicleId) {
            case "veh-sedan-01" -> 2200;
            case "veh-suv-02" -> 3600;
            case "veh-ev-03" -> 2800;
            default -> 4100;
        };
    }

    private String vehicleNameFor(String vehicleId) {
        return switch (vehicleId) {
            case "veh-sedan-01" -> "Honda City ZX";
            case "veh-suv-02" -> "Mahindra XUV700";
            case "veh-ev-03" -> "Tata Nexon EV Max";
            default -> "Toyota Innova Hycross";
        };
    }

    private void recalculatePreview() {
        MockElement daysEl = elementsByTestId.get("rental-days");
        MockElement promoEl = elementsByTestId.get("promo-code");
        MockElement insEl = elementsByTestId.get("include-insurance");
        MockElement vehLabel = elementsByTestId.get("selected-vehicle-name");
        MockElement totalLabel = elementsByTestId.get("estimated-total");

        int days;
        try {
            days = Integer.parseInt(daysEl.value.trim());
        } catch (NumberFormatException ex) {
            days = 0;
        }
        int base = dailyRateFor(selectedVehicleId) * Math.max(0, days);
        int insFee = insEl.selected ? 350 * Math.max(0, days) : 0;
        String promo = promoEl.value == null ? "" : promoEl.value.trim().toUpperCase();
        int discount = "SAVE10".equals(promo) ? (int) Math.round(base * 0.10) : 0;
        int total = Math.max(0, base + insFee - discount);

        vehLabel.text = vehicleNameFor(selectedVehicleId);
        totalLabel.text = formatInr(total);
    }

    private void submitBooking() {
        MockElement nameEl = elementsByTestId.get("customer-name");
        MockElement daysEl = elementsByTestId.get("rental-days");
        MockElement confEl = elementsByTestId.get("booking-confirmation");
        MockElement errEl = elementsByTestId.get("booking-error");

        confEl.displayed = false;
        errEl.displayed = false;

        String customer = nameEl.value == null ? "" : nameEl.value.trim();
        if (customer.length() < 2) {
            errEl.text = "Customer name must be at least 2 characters";
            errEl.displayed = true;
            return;
        }

        int days;
        try {
            days = Integer.parseInt(daysEl.value.trim());
        } catch (NumberFormatException ex) {
            days = -1;
        }
        if (days < 1 || days > 30) {
            errEl.text = "Rental days must be an integer between 1 and 30";
            errEl.displayed = true;
            return;
        }

        recalculatePreview();
        bookingCounter += 1;
        String totalText = elementsByTestId.get("estimated-total").text;
        pendingConfirmationText =
                "Booking Confirmed! ID: BK-" + bookingCounter + " | Total: " + totalText;
        // Simulate realistic async API response latency (~60ms) so WebDriverWait exercises polling
        confirmationReadyAtMs = System.currentTimeMillis() + 60L;
    }

    private void syncAsyncState() {
        if (confirmationReadyAtMs > 0L && System.currentTimeMillis() >= confirmationReadyAtMs) {
            MockElement confEl = elementsByTestId.get("booking-confirmation");
            confEl.text = pendingConfirmationText;
            confEl.displayed = true;
            confirmationReadyAtMs = 0L;
        }
    }

    private static String formatInr(int amount) {
        String digits = String.valueOf(amount);
        if (digits.length() <= 3) {
            return "Rs. " + digits;
        }
        String lastThree = digits.substring(digits.length() - 3);
        String rest = digits.substring(0, digits.length() - 3);
        StringBuilder sb = new StringBuilder();
        while (rest.length() > 2) {
            sb.insert(0, "," + rest.substring(rest.length() - 2));
            rest = rest.substring(0, rest.length() - 2);
        }
        sb.insert(0, rest);
        return "Rs. " + sb + "," + lastThree;
    }

    private String resolveKey(By by) {
        String val = by.getValue();
        if ("testid".equals(by.getStrategy()) || "id".equals(by.getStrategy())) {
            return val;
        }
        if ("css".equals(by.getStrategy()) && val.startsWith("[data-testid='") && val.endsWith("']")) {
            return val.substring("[data-testid='".length(), val.length() - 2);
        }
        return val;
    }

    @Override
    public String getCurrentUrl() {
        return currentUrl;
    }

    @Override
    public String getTitle() {
        return title;
    }

    @Override
    public WebElement findElement(By by) {
        syncAsyncState();
        String key = resolveKey(by);
        MockElement el = elementsByTestId.get(key);
        if (el == null) {
            throw new NoSuchElementException("Unable to locate element: " + by);
        }
        return el;
    }

    @Override
    public List<WebElement> findElements(By by) {
        syncAsyncState();
        List<WebElement> matches = new ArrayList<>();
        String key = resolveKey(by);
        MockElement exact = elementsByTestId.get(key);
        if (exact != null) {
            matches.add(exact);
            return matches;
        }
        for (Map.Entry<String, MockElement> entry : elementsByTestId.entrySet()) {
            if (entry.getKey().startsWith(key)) {
                matches.add(entry.getValue());
            }
        }
        return matches;
    }

    @Override
    public void quit() {
        elementsByTestId.clear();
    }
}

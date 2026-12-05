package selenium_mock;

import java.util.Objects;

/**
 * Lightweight pure-JDK locator abstraction mirroring Selenium's By API
 * so QA Automation Engineer Java exercises run without Maven or external JARs.
 */
public final class By {
    private final String strategy;
    private final String value;

    private By(String strategy, String value) {
        this.strategy = Objects.requireNonNull(strategy, "strategy must not be null");
        this.value = Objects.requireNonNull(value, "value must not be null");
    }

    public static By id(String id) {
        return new By("id", id);
    }

    public static By cssSelector(String selector) {
        return new By("css", selector);
    }

    public static By xpath(String xpathExpression) {
        return new By("xpath", xpathExpression);
    }

    public static By dataTestId(String testId) {
        return new By("testid", testId);
    }

    public String getStrategy() {
        return strategy;
    }

    public String getValue() {
        return value;
    }

    @Override
    public String toString() {
        return "By." + strategy + "(" + value + ")";
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof By other)) return false;
        return strategy.equals(other.strategy) && value.equals(other.value);
    }

    @Override
    public int hashCode() {
        return Objects.hash(strategy, value);
    }
}

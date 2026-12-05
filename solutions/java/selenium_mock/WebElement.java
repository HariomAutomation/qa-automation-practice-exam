package selenium_mock;

/**
 * Lightweight WebElement contract mirroring core Selenium WebDriver methods.
 */
public interface WebElement {
    void click();

    void sendKeys(CharSequence... keysToSend);

    void clear();

    String getText();

    String getAttribute(String name);

    boolean isDisplayed();

    boolean isEnabled();

    boolean isSelected();
}

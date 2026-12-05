package selenium_mock;

import java.util.List;

/**
 * Lightweight WebDriver contract mirroring core Selenium WebDriver navigation & lookup APIs.
 */
public interface WebDriver {
    void get(String url);

    String getCurrentUrl();

    String getTitle();

    WebElement findElement(By by);

    List<WebElement> findElements(By by);

    void quit();
}

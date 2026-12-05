package selenium_mock;

import java.time.Duration;
import java.util.NoSuchElementException;
import java.util.function.Function;

/**
 * Lightweight Explicit Wait helper mirroring Selenium's WebDriverWait.
 * Demonstrates Explicit Wait polling without brittle fixed Thread.sleep calls.
 */
public class WebDriverWait {
    private final WebDriver driver;
    private final Duration timeout;
    private final long pollIntervalMs;

    public WebDriverWait(WebDriver driver, Duration timeout) {
        this(driver, timeout, 25L);
    }

    public WebDriverWait(WebDriver driver, long timeoutSeconds) {
        this(driver, Duration.ofSeconds(timeoutSeconds), 25L);
    }

    public WebDriverWait(WebDriver driver, Duration timeout, long pollIntervalMs) {
        this.driver = driver;
        this.timeout = timeout;
        this.pollIntervalMs = pollIntervalMs;
    }

    public <T> T until(Function<WebDriver, T> condition) {
        long deadlineNanos = System.nanoTime() + timeout.toNanos();
        RuntimeException lastError = null;

        while (System.nanoTime() <= deadlineNanos) {
            try {
                T result = condition.apply(driver);
                if (result instanceof Boolean bool) {
                    if (Boolean.TRUE.equals(bool)) {
                        return result;
                    }
                } else if (result != null) {
                    return result;
                }
            } catch (NoSuchElementException | IllegalStateException ex) {
                lastError = ex;
            }

            try {
                Thread.sleep(pollIntervalMs);
            } catch (InterruptedException ie) {
                Thread.currentThread().interrupt();
                throw new RuntimeException("Interrupted while waiting in WebDriverWait", ie);
            }
        }

        String msg = "Timed out after " + timeout.toMillis() + " ms waiting for condition";
        if (lastError != null) {
            throw new RuntimeException(msg + ": " + lastError.getMessage(), lastError);
        }
        throw new RuntimeException(msg);
    }
}

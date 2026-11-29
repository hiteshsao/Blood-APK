package com.lifedrop.service;

import com.lifedrop.exception.RateLimitException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Brute-force protection for password login.
 * <ul>
 *   <li>Per account: {@code maxFailures} wrong passwords within {@code lockMinutes} locks that email for the rest of the window.</li>
 *   <li>Per IP: at most {@code maxPerIp} login attempts per 10 minutes (stops one machine spraying many emails).</li>
 * </ul>
 * In-memory: fine for a single backend instance (Render free/starter). Use Redis when scaling out.
 */
@Component
public class LoginAttemptLimiter {

    private static final long IP_WINDOW_SECONDS = 600;

    private final Clock clock;
    private final int maxFailures;
    private final long lockSeconds;
    private final int maxPerIp;
    private final Map<String, Deque<Instant>> failuresByEmail = new ConcurrentHashMap<>();
    private final Map<String, Deque<Instant>> attemptsByIp = new ConcurrentHashMap<>();

    public LoginAttemptLimiter(
            Clock clock,
            @Value("${app.login.max-failures:5}") int maxFailures,
            @Value("${app.login.lock-minutes:15}") int lockMinutes,
            @Value("${app.login.max-per-ip:30}") int maxPerIp
    ) {
        this.clock = clock;
        this.maxFailures = maxFailures;
        this.lockSeconds = lockMinutes * 60L;
        this.maxPerIp = maxPerIp;
    }

    /** Call before checking the password. Throws 429 when the account or IP is locked. */
    public void checkAllowed(String email, String clientIp) {
        Instant now = Instant.now(clock);
        if (clientIp != null && !clientIp.isBlank()) {
            attemptsByIp.compute(clientIp, (k, q) -> {
                q = prune(q, now.minusSeconds(IP_WINDOW_SECONDS));
                if (q.size() >= maxPerIp) {
                    throw new RateLimitException("Too many login attempts from this network. Please try again in a few minutes.");
                }
                q.addLast(now);
                return q;
            });
        }
        if (email == null) {
            return;
        }
        Deque<Instant> q = failuresByEmail.computeIfPresent(email, (k, d) -> prune(d, now.minusSeconds(lockSeconds)));
        if (q != null && q.size() >= maxFailures) {
            Instant unlock = q.peekFirst().plusSeconds(lockSeconds);
            long minutes = Math.max(1, Duration.between(now, unlock).toMinutes() + 1);
            throw new RateLimitException("Too many wrong passwords. Account locked for " + minutes
                    + " minute(s). Use \"Forgot password\" or login with an email code.");
        }
    }

    public void recordFailure(String email) {
        if (email == null) {
            return;
        }
        Instant now = Instant.now(clock);
        failuresByEmail.compute(email, (k, q) -> {
            q = prune(q, now.minusSeconds(lockSeconds));
            q.addLast(now);
            return q;
        });
    }

    public void recordSuccess(String email) {
        if (email != null) {
            failuresByEmail.remove(email);
        }
    }

    public void reset() {
        failuresByEmail.clear();
        attemptsByIp.clear();
    }

    private static Deque<Instant> prune(Deque<Instant> q, Instant cutoff) {
        if (q == null) {
            q = new ArrayDeque<>();
        }
        while (!q.isEmpty() && q.peekFirst().isBefore(cutoff)) {
            q.pollFirst();
        }
        return q;
    }
}

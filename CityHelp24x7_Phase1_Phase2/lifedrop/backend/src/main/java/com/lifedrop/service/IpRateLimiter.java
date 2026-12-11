package com.lifedrop.service;

import com.lifedrop.exception.RateLimitException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Thread-safe sliding window rate limiter per client IP address.
 * Limits OTP send/verify requests per IP in a 10 minute window (app.otp.ip-max-requests, default 100).
 * Mobile networks in India put many users behind one IP (CGNAT), so this is set well above one
 * person's needs; per-email cooldown, hourly cap and attempt limits stop abuse of a single account.
 */
@Component
public class IpRateLimiter {

    private static final int DEFAULT_MAX_REQUESTS = 20;
    private static final long WINDOW_SECONDS = 600; // 10 minutes

    private final Clock clock;
    private final int maxRequests;
    private final Map<String, Deque<Instant>> ipWindows = new ConcurrentHashMap<>();

    public IpRateLimiter(Clock clock) {
        this(clock, DEFAULT_MAX_REQUESTS);
    }

    @Autowired
    public IpRateLimiter(Clock clock, @Value("${app.otp.ip-max-requests:100}") int maxRequests) {
        this.clock = clock;
        this.maxRequests = Math.max(1, maxRequests);
    }

    /**
     * Checks if the given IP address has exceeded the request threshold.
     *
     * @param clientIp client IP address string
     * @throws RateLimitException if IP exceeds the limit within 10 minutes
     */
    public void checkRateLimit(String clientIp) {
        if (clientIp == null || clientIp.isBlank()) {
            return;
        }

        Instant now = Instant.now(clock);
        Instant cutoff = now.minusSeconds(WINDOW_SECONDS);

        ipWindows.compute(clientIp, (ip, deque) -> {
            if (deque == null) {
                deque = new ArrayDeque<>();
            }

            // Remove expired timestamps outside the 10-minute sliding window
            while (!deque.isEmpty() && deque.peekFirst().isBefore(cutoff)) {
                deque.pollFirst();
            }

            if (deque.size() >= maxRequests) {
                throw new RateLimitException("Too many requests from this IP address. Please try again later.");
            }

            deque.addLast(now);
            return deque;
        });
    }

    /**
     * Clear all recorded IP windows (useful for testing).
     */
    public void reset() {
        ipWindows.clear();
    }
}

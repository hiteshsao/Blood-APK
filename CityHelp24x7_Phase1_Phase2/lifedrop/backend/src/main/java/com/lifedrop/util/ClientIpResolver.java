package com.lifedrop.util;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Finds the real client IP behind reverse proxies, in a way the client cannot fake.
 *
 * <p>Each proxy appends the address it received the request from to the right end of
 * {@code X-Forwarded-For}. The client can put anything on the left, so we count
 * {@code trustedHops} entries from the right instead of taking the first one.
 * Render: 1 (default). Render behind Cloudflare: 2. No proxy at all: 0.
 */
@Component
public class ClientIpResolver {

    private final int trustedHops;

    public ClientIpResolver(@Value("${app.proxy.trusted-hops:1}") int trustedHops) {
        this.trustedHops = Math.max(0, trustedHops);
    }

    public String resolve(HttpServletRequest request) {
        if (request == null) {
            return "127.0.0.1";
        }
        String xff = request.getHeader("X-Forwarded-For");
        if (trustedHops > 0 && xff != null && !xff.isBlank()) {
            String[] parts = xff.split(",");
            int index = Math.max(0, parts.length - trustedHops);
            String ip = parts[index].trim();
            if (!ip.isEmpty()) {
                return ip;
            }
        }
        return request.getRemoteAddr();
    }
}

package com.lifedrop.admin;

import com.lifedrop.security.UserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Records every successful admin change (any non-GET call under /api/admin) in the activity log,
 * so new admin endpoints are logged without extra code. A controller can add a detail line with
 * {@code request.setAttribute(AdminActivityInterceptor.DETAIL, "...")}.
 */
@Slf4j
@Component
public class AdminActivityInterceptor implements HandlerInterceptor {

    public static final String DETAIL = "adminActivity.detail";

    private record Label(Pattern pattern, String text) {
    }

    /** First match wins; {1} is the id from the path. */
    private static final List<Label> LABELS = List.of(
            label("PUT", "/api/admin/business/submissions/(\\d+)/approve", "Approved business submission #{1}"),
            label("PUT", "/api/admin/business/submissions/(\\d+)/reject", "Rejected business submission #{1}"),
            label("PUT", "/api/admin/users/(\\d+)/block", "Blocked user #{1}"),
            label("PUT", "/api/admin/users/(\\d+)/unblock", "Unblocked user #{1}"),
            label("PUT", "/api/admin/blood-requests/(\\d+)/close", "Closed blood request #{1}"),
            label("POST", "/api/admin/directory/listings", "Added a directory listing"),
            label("PUT", "/api/admin/directory/listings/(\\d+)", "Edited directory listing #{1}"),
            label("PUT", "/api/admin/directory/listings/(\\d+)/hide", "Hid directory listing #{1}"),
            label("PUT", "/api/admin/directory/listings/(\\d+)/show", "Showed directory listing #{1}"),
            label("PUT", "/api/admin/directory/listings/(\\d+)/feature", "Featured directory listing #{1}"),
            label("PUT", "/api/admin/directory/listings/(\\d+)/unfeature", "Unfeatured directory listing #{1}"),
            label("POST", "/api/admin/broadcast", "Sent a broadcast")
    );

    private static Label label(String method, String regex, String text) {
        return new Label(Pattern.compile(method + " " + regex), text);
    }

    private final AdminActivityRepository repository;

    public AdminActivityInterceptor(AdminActivityRepository repository) {
        this.repository = repository;
    }

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex) {
        String method = request.getMethod();
        String path = request.getRequestURI();
        if ("GET".equals(method) || "OPTIONS".equals(method) || "HEAD".equals(method)
                || ex != null || response.getStatus() >= 400 || !path.startsWith("/api/admin")
                || path.endsWith("/preview")) { // previews change nothing
            return;
        }
        try {
            Long adminId = null;
            String adminEmail = null;
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth != null && auth.getPrincipal() instanceof UserPrincipal p) {
                adminId = p.getId();
                adminEmail = p.getEmail();
            }
            Object detail = request.getAttribute(DETAIL);
            repository.save(AdminActivity.builder()
                    .adminId(adminId)
                    .adminEmail(adminEmail)
                    .action(describe(method, path))
                    .method(method)
                    .path(cut(path, 200))
                    .details(detail == null ? null : cut(detail.toString(), 500))
                    .ip(cut(clientIp(request), 64))
                    .build());
        } catch (Exception e) {
            log.warn("Could not write admin activity for {} {}: {}", method, path, e.getMessage());
        }
    }

    static String describe(String method, String path) {
        String key = method + " " + path;
        for (Label l : LABELS) {
            Matcher m = l.pattern().matcher(key);
            if (m.matches()) {
                return m.groupCount() > 0 ? l.text().replace("{1}", m.group(1)) : l.text();
            }
        }
        return method + " " + path;
    }

    private static String clientIp(HttpServletRequest request) {
        String xff = request.getHeader("X-Forwarded-For");
        return xff != null && !xff.isBlank() ? xff.split(",")[0].trim() : request.getRemoteAddr();
    }

    private static String cut(String s, int max) {
        return s == null || s.length() <= max ? s : s.substring(0, max);
    }
}

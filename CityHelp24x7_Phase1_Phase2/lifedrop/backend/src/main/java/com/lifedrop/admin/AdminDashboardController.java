package com.lifedrop.admin;

import com.lifedrop.dto.ApiResponse;
import com.lifedrop.dto.ExpoPushMessageDto;
import com.lifedrop.entity.BloodRequest;
import com.lifedrop.entity.Notification;
import com.lifedrop.entity.User;
import com.lifedrop.enums.BloodGroup;
import com.lifedrop.enums.RequestStatus;
import com.lifedrop.enums.ResponseStatus;
import com.lifedrop.enums.Urgency;
import com.lifedrop.repository.NotificationRepository;
import com.lifedrop.service.ExpoNotificationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.persistence.EntityManager;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;

/**
 * Phase 4 admin dashboard: charts data, live SOS board, broadcast, activity log and CSV export.
 * Admin has no role in matching blood; these screens only watch, inform and moderate.
 */
@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin dashboard", description = "Charts, live SOS, broadcast, activity log, CSV export")
public class AdminDashboardController {

    private static final int MAX_DAYS = 365;

    private final EntityManager em;
    private final NotificationRepository notificationRepository;
    private final ExpoNotificationService pushService;
    private final AdminActivityRepository activityRepository;

    public AdminDashboardController(EntityManager em,
                                    NotificationRepository notificationRepository,
                                    ExpoNotificationService pushService,
                                    AdminActivityRepository activityRepository) {
        this.em = em;
        this.notificationRepository = notificationRepository;
        this.pushService = pushService;
        this.activityRepository = activityRepository;
    }

    // ------------------------------------------------------------------ charts

    @GetMapping("/insights")
    @Operation(summary = "Daily sign-ups and requests, donors by blood group, busiest mohallas, response speed")
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<Map<String, Object>>> insights(@RequestParam(defaultValue = "30") int days) {
        days = Math.max(7, Math.min(MAX_DAYS, days));
        LocalDate today = LocalDate.now();
        LocalDate first = today.minusDays(days - 1L);
        LocalDateTime from = first.atStartOfDay();

        Map<LocalDate, long[]> perDay = new LinkedHashMap<>(); // users, requests, sos, completed
        for (LocalDate d = first; !d.isAfter(today); d = d.plusDays(1)) {
            perDay.put(d, new long[4]);
        }
        List<LocalDateTime> signups = em.createQuery(
                        "select u.createdAt from User u where u.createdAt >= :from", LocalDateTime.class)
                .setParameter("from", from).getResultList();
        signups.forEach(t -> bump(perDay, t, 0));

        List<BloodRequest> requests = em.createQuery(
                        "select r from BloodRequest r where r.createdAt >= :from", BloodRequest.class)
                .setParameter("from", from).getResultList();
        long helped = 0;
        Map<String, Long> mohallas = new HashMap<>();
        for (BloodRequest r : requests) {
            bump(perDay, r.getCreatedAt(), 1);
            if (r.getUrgency() == Urgency.URGENT) {
                bump(perDay, r.getCreatedAt(), 2);
            }
            // "Blood arranged" requests are closed as COMPLETED without a donor: not counted as help from the app
            boolean donated = r.getStatus() == RequestStatus.COMPLETED && r.getAcceptedDonor() != null;
            if (donated) {
                bump(perDay, r.getCreatedAt(), 3);
            }
            if (r.getStatus() == RequestStatus.ACCEPTED || donated) {
                helped++;
            }
            if (r.getMohalla() != null && !r.getMohalla().isBlank()) {
                mohallas.merge(r.getMohalla().trim(), 1L, Long::sum);
            }
        }

        List<Map<String, Object>> series = new ArrayList<>();
        perDay.forEach((d, v) -> {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("date", d.toString());
            row.put("users", v[0]);
            row.put("requests", v[1]);
            row.put("sos", v[2]);
            row.put("completed", v[3]);
            series.add(row);
        });

        // Donors ready to give, and open requests, per blood group
        Map<BloodGroup, long[]> groups = new LinkedHashMap<>();
        for (BloodGroup g : BloodGroup.values()) {
            groups.put(g, new long[2]);
        }
        em.createQuery("select u.bloodGroup, count(u) from User u where u.donorEnabled = true and u.active = true "
                        + "and u.bloodGroup is not null group by u.bloodGroup", Object[].class)
                .getResultList()
                .forEach(row -> groups.get((BloodGroup) row[0])[0] = (Long) row[1]);
        em.createQuery("select r.bloodGroup, count(r) from BloodRequest r where r.status in :open "
                        + "and r.bloodGroup is not null group by r.bloodGroup", Object[].class)
                .setParameter("open", EnumSet.of(RequestStatus.PENDING, RequestStatus.ACCEPTED))
                .getResultList()
                .forEach(row -> groups.get((BloodGroup) row[0])[1] = (Long) row[1]);
        List<Map<String, Object>> byGroup = new ArrayList<>();
        groups.forEach((g, v) -> byGroup.add(Map.of("group", g.getLabel(), "donors", v[0], "openRequests", v[1])));

        List<Map<String, Object>> topMohallas = mohallas.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .limit(8)
                .map(e -> Map.<String, Object>of("name", e.getKey(), "requests", e.getValue()))
                .toList();

        // How fast a donor accepts (minutes from request to accept)
        List<Object[]> accepts = em.createQuery("select rr.respondedAt, rr.request.createdAt from RequestResponse rr "
                        + "where rr.status = :accepted and rr.respondedAt is not null and rr.request.createdAt >= :from",
                        Object[].class)
                .setParameter("accepted", ResponseStatus.ACCEPTED)
                .setParameter("from", from)
                .getResultList();
        Long medianAcceptMinutes = null;
        if (!accepts.isEmpty()) {
            List<Long> mins = accepts.stream()
                    .map(a -> Math.max(0, Duration.between((LocalDateTime) a[1], (LocalDateTime) a[0]).toMinutes()))
                    .sorted().toList();
            medianAcceptMinutes = mins.get(mins.size() / 2);
        }

        Map<String, Object> totals = new LinkedHashMap<>();
        totals.put("signups", (long) signups.size());
        totals.put("requests", (long) requests.size());
        totals.put("sos", requests.stream().filter(r -> r.getUrgency() == Urgency.URGENT).count());
        totals.put("helped", helped);
        totals.put("helpedPercent", requests.isEmpty() ? null : Math.round(helped * 100.0 / requests.size()));
        totals.put("medianAcceptMinutes", medianAcceptMinutes);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("days", days);
        out.put("series", series);
        out.put("totals", totals);
        out.put("byBloodGroup", byGroup);
        out.put("topMohallas", topMohallas);
        return ResponseEntity.ok(ApiResponse.success("Insights", out));
    }

    private static void bump(Map<LocalDate, long[]> perDay, LocalDateTime t, int idx) {
        if (t == null) {
            return;
        }
        long[] v = perDay.get(t.toLocalDate());
        if (v != null) {
            v[idx]++;
        }
    }

    // ---------------------------------------------------------------- live SOS

    @GetMapping("/sos/live")
    @Operation(summary = "Open SOS alerts with how many donors were alerted, declined or accepted")
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> liveSos() {
        List<BloodRequest> open = em.createQuery("select r from BloodRequest r left join fetch r.recipient "
                        + "left join fetch r.acceptedDonor where r.urgency = :urgent and r.status in :open "
                        + "order by r.createdAt desc", BloodRequest.class)
                .setParameter("urgent", Urgency.URGENT)
                .setParameter("open", EnumSet.of(RequestStatus.PENDING, RequestStatus.ACCEPTED))
                .setMaxResults(100)
                .getResultList();

        Map<Long, Map<String, Long>> counts = new HashMap<>();
        if (!open.isEmpty()) {
            em.createQuery("select rr.request.id, rr.status, count(rr) from RequestResponse rr "
                            + "where rr.request.id in :ids group by rr.request.id, rr.status", Object[].class)
                    .setParameter("ids", open.stream().map(BloodRequest::getId).toList())
                    .getResultList()
                    .forEach(row -> counts.computeIfAbsent((Long) row[0], k -> new HashMap<>())
                            .put(((ResponseStatus) row[1]).name(), (Long) row[2]));
        }

        LocalDateTime now = LocalDateTime.now();
        List<Map<String, Object>> rows = new ArrayList<>();
        for (BloodRequest r : open) {
            Map<String, Long> c = counts.getOrDefault(r.getId(), Map.of());
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", r.getId());
            row.put("bloodGroup", r.getBloodGroup() == null ? null : r.getBloodGroup().getLabel());
            row.put("requestType", r.getRequestType() == null ? "BLOOD" : r.getRequestType().name());
            row.put("patientName", r.getPatientName());
            row.put("hospital", r.getHospital());
            row.put("mohalla", r.getMohalla());
            row.put("status", r.getStatus().name());
            row.put("requesterId", r.getRecipient() == null ? null : r.getRecipient().getId());
            row.put("requesterName", r.getRecipient() == null ? null : r.getRecipient().getName());
            row.put("requesterPhone", r.getRecipient() == null ? null : r.getRecipient().getPhone());
            row.put("donorName", r.getAcceptedDonor() == null ? null : r.getAcceptedDonor().getName());
            row.put("donorPhone", r.getAcceptedDonor() == null ? null : r.getAcceptedDonor().getPhone());
            row.put("alerted", c.values().stream().mapToLong(Long::longValue).sum());
            row.put("declined", c.getOrDefault(ResponseStatus.REJECTED.name(), 0L));
            row.put("minutesOpen", r.getCreatedAt() == null ? null : Duration.between(r.getCreatedAt(), now).toMinutes());
            row.put("createdAt", r.getCreatedAt());
            rows.add(row);
        }
        return ResponseEntity.ok(ApiResponse.success(rows.size() + " open SOS", rows));
    }

    // --------------------------------------------------------------- broadcast

    public record BroadcastRequest(
            @NotBlank @Size(max = 80) String title,
            @NotBlank @Size(max = 500) String body,
            /** ALL, DONORS or GROUP */
            @NotBlank String audience,
            BloodGroup bloodGroup) {
    }

    @PostMapping("/broadcast/preview")
    @Operation(summary = "How many people a broadcast would reach (nothing is sent)")
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<Map<String, Long>>> broadcastPreview(@RequestBody BroadcastRequest req) {
        List<User> users = audience(req.audience(), req.bloodGroup());
        long withPush = users.stream().filter(u -> u.getPushToken() != null && !u.getPushToken().isBlank()).count();
        return ResponseEntity.ok(ApiResponse.success("Preview", Map.of("people", (long) users.size(), "phones", withPush)));
    }

    @PostMapping("/broadcast")
    @Operation(summary = "Send an announcement to everyone, all donors, or donors of one blood group")
    @Transactional
    public ResponseEntity<ApiResponse<Map<String, Long>>> broadcast(@Valid @RequestBody BroadcastRequest req,
                                                                    HttpServletRequest http) {
        List<User> users = audience(req.audience(), req.bloodGroup());
        String title = req.title().trim();
        String body = req.body().trim();

        List<Notification> inApp = new ArrayList<>();
        List<ExpoPushMessageDto> pushes = new ArrayList<>();
        for (User u : users) {
            inApp.add(Notification.builder().user(u).title(title).body(body).type("BROADCAST").read(false).build());
            if (u.getPushToken() != null && !u.getPushToken().isBlank()) {
                pushes.add(ExpoPushMessageDto.builder()
                        .to(u.getPushToken().trim()).title(title).body(body).sound("default")
                        .data(Map.of("type", "BROADCAST")).priority("default").build());
            }
        }
        notificationRepository.saveAll(inApp);
        if (!pushes.isEmpty()) {
            CompletableFuture.runAsync(() -> pushService.sendBatch(pushes));
        }

        String who = switch (audienceKey(req.audience())) {
            case "DONORS" -> "all donors";
            case "GROUP" -> req.bloodGroup() == null ? "donors" : req.bloodGroup().getLabel() + " donors";
            default -> "everyone";
        };
        http.setAttribute(AdminActivityInterceptor.DETAIL,
                "\"" + title + "\" to " + who + ": " + users.size() + " people, " + pushes.size() + " phones");
        return ResponseEntity.ok(ApiResponse.success("Broadcast sent",
                Map.of("people", (long) users.size(), "phones", (long) pushes.size())));
    }

    private static String audienceKey(String audience) {
        return audience == null ? "ALL" : audience.trim().toUpperCase();
    }

    private List<User> audience(String audience, BloodGroup group) {
        String key = audienceKey(audience);
        if ("GROUP".equals(key) && group == null) {
            throw new com.lifedrop.exception.BadRequestException("Choose a blood group for this broadcast.");
        }
        String jpql = switch (key) {
            case "DONORS" -> "select u from User u where u.active = true and u.donorEnabled = true";
            case "GROUP" -> "select u from User u where u.active = true and u.donorEnabled = true and u.bloodGroup = :g";
            case "ALL" -> "select u from User u where u.active = true";
            default -> throw new com.lifedrop.exception.BadRequestException("Audience must be ALL, DONORS or GROUP.");
        };
        var q = em.createQuery(jpql, User.class);
        if ("GROUP".equals(key)) {
            q.setParameter("g", group);
        }
        return q.getResultList();
    }

    // ------------------------------------------------------------ activity log

    @GetMapping("/activity")
    @Operation(summary = "Admin activity log, newest first")
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<Map<String, Object>>> activity(@RequestParam(defaultValue = "0") int page,
                                                                     @RequestParam(defaultValue = "50") int size) {
        var p = activityRepository.findAllByOrderByCreatedAtDesc(
                PageRequest.of(Math.max(0, page), Math.max(1, Math.min(200, size))));
        List<Map<String, Object>> items = p.getContent().stream().map(a -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", a.getId());
            m.put("action", a.getAction());
            m.put("details", a.getDetails());
            m.put("adminEmail", a.getAdminEmail());
            m.put("createdAt", a.getCreatedAt());
            return m;
        }).toList();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("content", items);
        out.put("page", p.getNumber());
        out.put("totalPages", p.getTotalPages());
        out.put("totalElements", p.getTotalElements());
        return ResponseEntity.ok(ApiResponse.success("Activity", out));
    }

    // -------------------------------------------------------------- CSV export

    private static final DateTimeFormatter TS = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

    @GetMapping(value = "/export/{kind}.csv", produces = "text/csv")
    @Operation(summary = "Download users, blood requests or businesses as CSV (opens in Excel)")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> export(@PathVariable String kind, HttpServletRequest http) {
        StringBuilder csv = new StringBuilder("﻿"); // BOM so Excel shows Hindi names correctly
        switch (kind) {
            case "users" -> {
                line(csv, "ID", "Name", "Email", "Phone", "Role", "Donor", "Blood group", "Platelets", "Area name",
                        "City", "Active", "Email verified", "Joined");
                for (User u : em.createQuery("select u from User u order by u.id", User.class).getResultList()) {
                    line(csv, u.getId(), u.getName(), u.getEmail(), u.getPhone(), u.getRole(),
                            yes(u.getDonorEnabled()), u.getBloodGroup() == null ? "" : u.getBloodGroup().getLabel(),
                            yes(u.getCanDonatePlatelets()), u.getMohalla(), u.getCity(), yes(u.getActive()),
                            yes(u.isEmailVerified()), ts(u.getCreatedAt()));
                }
            }
            case "requests" -> {
                line(csv, "ID", "Created", "Type", "Blood group", "Units", "Urgency", "Status", "Patient",
                        "Hospital", "Area name", "Requester", "Requester phone", "Donor", "Donor phone");
                for (BloodRequest r : em.createQuery("select r from BloodRequest r left join fetch r.recipient "
                        + "left join fetch r.acceptedDonor order by r.id", BloodRequest.class).getResultList()) {
                    line(csv, r.getId(), ts(r.getCreatedAt()), r.getRequestType(),
                            r.getBloodGroup() == null ? "" : r.getBloodGroup().getLabel(), r.getUnitsNeeded(),
                            r.getUrgency(), r.getStatus(), r.getPatientName(), r.getHospital(), r.getMohalla(),
                            name(r.getRecipient()), phone(r.getRecipient()),
                            name(r.getAcceptedDonor()), phone(r.getAcceptedDonor()));
                }
            }
            case "businesses" -> {
                line(csv, "ID", "Name", "Phone", "WhatsApp", "Area name", "Address", "Owner user ID", "Source",
                        "Verified", "Visible", "Featured", "Added");
                for (var l : em.createQuery("select l from DirectoryListing l order by l.id",
                        com.lifedrop.directory.entity.DirectoryListing.class).getResultList()) {
                    line(csv, l.getId(), l.getName(), l.getPhone(), l.getWhatsapp(), l.getMohalla(), l.getAddress(),
                            l.getOwnerId(), l.getSource(), yes(l.getVerified()), yes(l.getActive()),
                            yes(l.getFeatured()), ts(l.getCreatedAt()));
                }
            }
            default -> throw new com.lifedrop.exception.ResourceNotFoundException("Unknown export: " + kind);
        }
        String file = "mycityzone-" + kind + "-" + LocalDate.now() + ".csv";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + file + "\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(csv.toString().getBytes(StandardCharsets.UTF_8));
    }

    private static String yes(Boolean b) {
        return Boolean.TRUE.equals(b) ? "Yes" : "No";
    }

    private static String ts(LocalDateTime t) {
        return t == null ? "" : t.format(TS);
    }

    private static String name(User u) {
        return u == null ? "" : u.getName();
    }

    private static String phone(User u) {
        return u == null ? "" : u.getPhone();
    }

    private static void line(StringBuilder sb, Object... cells) {
        for (int i = 0; i < cells.length; i++) {
            if (i > 0) {
                sb.append(',');
            }
            sb.append(cell(cells[i]));
        }
        sb.append("\r\n");
    }

    /** Quotes the value and defuses spreadsheet formulas (=, +, -, @) typed by users. */
    static String cell(Object value) {
        String s = value == null ? "" : value.toString();
        if (!s.isEmpty() && "=+-@\t\r".indexOf(s.charAt(0)) >= 0) {
            s = "'" + s;
        }
        return "\"" + s.replace("\"", "\"\"") + "\"";
    }
}

package com.lifedrop.controller;

import com.lifedrop.dto.ApiResponse;
import com.lifedrop.entity.BloodRequest;
import com.lifedrop.entity.Report;
import com.lifedrop.entity.User;
import com.lifedrop.enums.RequestStatus;
import com.lifedrop.enums.Role;
import com.lifedrop.exception.BadRequestException;
import com.lifedrop.exception.ResourceNotFoundException;
import com.lifedrop.repository.BloodRequestRepository;
import com.lifedrop.repository.ReportRepository;
import com.lifedrop.repository.RequestResponseRepository;
import com.lifedrop.entity.RequestResponse;
import com.lifedrop.enums.ResponseStatus;
import com.lifedrop.repository.UserRepository;
import com.lifedrop.security.UserPrincipal;
import com.lifedrop.services.entity.ServiceProvider;
import com.lifedrop.services.entity.ServiceReport;
import com.lifedrop.services.enums.BookingStatus;
import com.lifedrop.services.enums.VerificationStatus;
import com.lifedrop.services.repository.BookingRepository;
import com.lifedrop.services.repository.ServiceProviderRepository;
import com.lifedrop.services.repository.ServiceReportRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Admin console API: platform overview, user moderation, blood request oversight and abuse reports.
 * Provider verification lives in {@code AdminServiceProviderController}; facilities in {@code AdminFacilityController}.
 */
@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin", description = "Admin console")
public class AdminController {

    private final UserRepository userRepository;
    private final BloodRequestRepository bloodRequestRepository;
    private final ReportRepository reportRepository;
    private final ServiceProviderRepository providerRepository;
    private final BookingRepository bookingRepository;
    private final ServiceReportRepository serviceReportRepository;
    private final RequestResponseRepository requestResponseRepository;
    private final com.lifedrop.service.NotificationService notificationService;
    private final com.lifedrop.directory.repository.DirectoryListingRepository listingRepository;
    private final com.lifedrop.directory.repository.BusinessSubmissionRepository submissionRepository;

    public AdminController(UserRepository userRepository,
                           BloodRequestRepository bloodRequestRepository,
                           ReportRepository reportRepository,
                           ServiceProviderRepository providerRepository,
                           BookingRepository bookingRepository,
                           ServiceReportRepository serviceReportRepository,
                           com.lifedrop.directory.repository.DirectoryListingRepository listingRepository,
                           com.lifedrop.directory.repository.BusinessSubmissionRepository submissionRepository,
                           RequestResponseRepository requestResponseRepository,
                           com.lifedrop.service.NotificationService notificationService) {
        this.userRepository = userRepository;
        this.bloodRequestRepository = bloodRequestRepository;
        this.reportRepository = reportRepository;
        this.providerRepository = providerRepository;
        this.bookingRepository = bookingRepository;
        this.serviceReportRepository = serviceReportRepository;
        this.listingRepository = listingRepository;
        this.submissionRepository = submissionRepository;
        this.requestResponseRepository = requestResponseRepository;
        this.notificationService = notificationService;
    }

    public record UserRow(Long id, String name, String email, String phone, String role, boolean donor,
                          String bloodGroup, String city, boolean active, LocalDateTime createdAt) {
        static UserRow of(User u) {
            return new UserRow(u.getId(), u.getName(), u.getEmail(), u.getPhone(),
                    u.getRole() == null ? null : u.getRole().name(), Boolean.TRUE.equals(u.getDonorEnabled()),
                    u.getBloodGroup() == null ? null : u.getBloodGroup().name(), u.getCity(),
                    Boolean.TRUE.equals(u.getActive()), u.getCreatedAt());
        }
    }

    public record RequestRow(Long id, String patientName, String bloodGroup, Integer units, String urgency,
                             String city, String status, String requesterName, String requesterPhone,
                             String donorName, long reports, LocalDateTime createdAt) {
    }

    public record ReportRow(String kind, Long id, Long targetId, String targetLabel, String targetStatus,
                            Long reporterId, String reason, LocalDateTime createdAt) {
    }

    @GetMapping("/overview")
    @Operation(summary = "Platform counters for the admin dashboard")
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<Map<String, Object>>> overview() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("users", userRepository.count());
        m.put("donors", userRepository.countByDonorEnabledTrue());
        m.put("blockedUsers", userRepository.countByActiveFalse());
        Map<String, Long> req = new LinkedHashMap<>();
        for (RequestStatus s : RequestStatus.values()) {
            req.put(s.name(), bloodRequestRepository.countByStatus(s));
        }
        m.put("bloodRequests", req);
        Map<String, Long> prov = new LinkedHashMap<>();
        for (VerificationStatus s : VerificationStatus.values()) {
            prov.put(s.name(), (long) providerRepository.findByVerificationStatus(s).size());
        }
        m.put("providers", prov);
        Map<String, Long> book = new LinkedHashMap<>();
        for (BookingStatus s : BookingStatus.values()) {
            book.put(s.name(), bookingRepository.countByStatus(s));
        }
        m.put("bookings", book);
        m.put("reports", reportRepository.count() + serviceReportRepository.count());
        m.put("listings", listingRepository.count());
        m.put("ownerBusinesses", listingRepository.countByOwnerIdIsNotNull());
        m.put("pendingBusinesses", submissionRepository.countByStatus(
                com.lifedrop.directory.entity.BusinessSubmission.Status.PENDING));
        return ResponseEntity.ok(ApiResponse.success("Overview", m));
    }

    @GetMapping("/users")
    @Operation(summary = "Search users by name, email or phone")
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<Map<String, Object>>> users(
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        Page<User> p = userRepository.adminSearch(q == null ? "" : q.trim(),
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), Sort.by(Sort.Direction.DESC, "id")));
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("content", p.getContent().stream().map(UserRow::of).toList());
        body.put("page", p.getNumber());
        body.put("totalPages", p.getTotalPages());
        body.put("totalElements", p.getTotalElements());
        return ResponseEntity.ok(ApiResponse.success("Users", body));
    }

    @PutMapping("/users/{id}/block")
    @Operation(summary = "Block a user: login disabled and every session signed out")
    @Transactional
    public ResponseEntity<ApiResponse<UserRow>> block(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal me) {
        User u = userRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("User", "id", id));
        if (me != null && u.getId().equals(me.getId())) {
            throw new BadRequestException("You cannot block your own account");
        }
        if (u.getRole() == Role.ADMIN) {
            throw new BadRequestException("Admins cannot be blocked from the console");
        }
        u.setActive(false);
        u.setAvailable(false);
        u.setTokenVersion(u.currentTokenVersion() + 1);
        providerRepository.findByUserId(u.getId()).ifPresent(p -> {
            if (p.getVerificationStatus() == VerificationStatus.VERIFIED) {
                p.setVerificationStatus(VerificationStatus.SUSPENDED);
                p.setStatusReason("Account blocked by admin");
                providerRepository.save(p);
            }
        });
        return ResponseEntity.ok(ApiResponse.success("User blocked", UserRow.of(userRepository.save(u))));
    }

    @PutMapping("/users/{id}/unblock")
    @Operation(summary = "Unblock a user (a suspended provider profile stays suspended until reinstated)")
    @Transactional
    public ResponseEntity<ApiResponse<UserRow>> unblock(@PathVariable Long id) {
        User u = userRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("User", "id", id));
        if (u.getEmail() != null && u.getEmail().endsWith("@anonymized.local")) {
            throw new BadRequestException("Deleted accounts cannot be restored");
        }
        u.setActive(true);
        return ResponseEntity.ok(ApiResponse.success("User unblocked", UserRow.of(userRepository.save(u))));
    }

    @GetMapping("/blood-requests")
    @Operation(summary = "Latest blood requests, optionally filtered by status")
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<List<RequestRow>>> bloodRequests(@RequestParam(required = false) RequestStatus status) {
        List<BloodRequest> list = status != null
                ? bloodRequestRepository.findByStatusOrderByCreatedAtDesc(status)
                : bloodRequestRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt"));
        List<RequestRow> rows = list.stream().limit(200).map(r -> new RequestRow(
                r.getId(), r.getPatientName(),
                r.getBloodGroup() == null ? null : r.getBloodGroup().name(), r.getUnitsNeeded(),
                r.getUrgency() == null ? null : r.getUrgency().name(), r.getCity(),
                r.getStatus() == null ? null : r.getStatus().name(),
                r.getRecipient() == null ? null : r.getRecipient().getName(),
                r.getRecipient() == null ? null : r.getRecipient().getPhone(),
                r.getAcceptedDonor() == null ? null : r.getAcceptedDonor().getName(),
                reportRepository.countByRequestId(r.getId()), r.getCreatedAt())).toList();
        return ResponseEntity.ok(ApiResponse.success("Blood requests", rows));
    }

    @PutMapping("/blood-requests/{id}/close")
    @Operation(summary = "Close a fake or abusive blood request (marks it CANCELLED)")
    @Transactional
    public ResponseEntity<ApiResponse<Void>> closeRequest(@PathVariable Long id) {
        BloodRequest r = bloodRequestRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("BloodRequest", "id", id));
        if (r.getStatus() == RequestStatus.COMPLETED) {
            throw new BadRequestException("Completed requests cannot be closed");
        }
        r.setStatus(RequestStatus.CANCELLED);
        bloodRequestRepository.save(r);
        // Donors still waiting on it stop seeing the closed request
        List<RequestResponse> waiting = requestResponseRepository.findByRequestIdAndStatus(id, ResponseStatus.PENDING);
        for (RequestResponse rr : waiting) {
            rr.setStatus(ResponseStatus.EXPIRED);
            rr.setRespondedAt(LocalDateTime.now());
        }
        requestResponseRepository.saveAll(waiting);
        if (!waiting.isEmpty()) {
            notificationService.notifyRequestNoLongerNeeded(r,
                    waiting.stream().map(RequestResponse::getDonor).toList(), "it was closed by the MyCityZone team");
        }
        notificationService.closeBroadcastsFor(id);
        return ResponseEntity.ok(ApiResponse.success("Request closed", null));
    }

    @GetMapping("/reports")
    @Operation(summary = "Abuse reports on blood requests and service providers, newest first")
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<List<ReportRow>>> reports() {
        List<ReportRow> rows = new ArrayList<>();
        for (Report r : reportRepository.findAll()) {
            BloodRequest br = r.getRequest();
            rows.add(new ReportRow("BLOOD_REQUEST", r.getId(), br == null ? null : br.getId(),
                    br == null ? "-" : br.getPatientName() + " (" + br.getBloodGroup() + ", " + br.getCity() + ")",
                    br == null || br.getStatus() == null ? null : br.getStatus().name(),
                    r.getReporter() == null ? null : r.getReporter().getId(), r.getReason(), r.getCreatedAt()));
        }
        for (ServiceReport r : serviceReportRepository.findAll()) {
            String label = providerRepository.findById(r.getProviderId())
                    .map(ServiceProvider::getDisplayName).orElse("-");
            rows.add(new ReportRow("SERVICE_PROVIDER", r.getId(), r.getProviderId(), label, null, r.getReporterId(),
                    r.getReason(), r.getCreatedAt()));
        }
        rows.sort(Comparator.comparing(ReportRow::createdAt, Comparator.nullsLast(Comparator.reverseOrder())));
        return ResponseEntity.ok(ApiResponse.success("Reports", rows));
    }

    @DeleteMapping("/reports/{kind}/{id}")
    @Operation(summary = "Dismiss a report after checking it (BLOOD_REQUEST or SERVICE_PROVIDER)")
    @Transactional
    public ResponseEntity<ApiResponse<Void>> dismissReport(@PathVariable String kind, @PathVariable Long id) {
        if ("BLOOD_REQUEST".equals(kind)) {
            if (!reportRepository.existsById(id)) throw new ResourceNotFoundException("Report", "id", id);
            reportRepository.deleteById(id);
        } else if ("SERVICE_PROVIDER".equals(kind)) {
            if (!serviceReportRepository.existsById(id)) throw new ResourceNotFoundException("Report", "id", id);
            serviceReportRepository.deleteById(id);
        } else {
            throw new BadRequestException("Unknown report kind: " + kind);
        }
        return ResponseEntity.ok(ApiResponse.success("Report dismissed", null));
    }
}

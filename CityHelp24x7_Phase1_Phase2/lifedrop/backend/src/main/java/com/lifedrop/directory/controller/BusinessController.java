package com.lifedrop.directory.controller;

import com.lifedrop.directory.entity.BusinessSubmission.Status;
import com.lifedrop.directory.service.BusinessService;
import com.lifedrop.directory.service.BusinessService.AdminSubmissionDto;
import com.lifedrop.directory.service.BusinessService.BusinessRequest;
import com.lifedrop.directory.service.BusinessService.DecisionRequest;
import com.lifedrop.directory.service.BusinessService.MyBusinessDto;
import com.lifedrop.directory.service.BusinessService.SubmissionDto;
import com.lifedrop.directory.service.DirectoryService.ListingDto;
import com.lifedrop.dto.ApiResponse;
import com.lifedrop.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

/** "Launch your business" for owners, and the approval queue for admins. */
@RestController
@Tag(name = "Business", description = "Business owners: register, claim, dashboard; admin approvals")
public class BusinessController {

    private final BusinessService service;

    public BusinessController(BusinessService service) {
        this.service = service;
    }

    @GetMapping("/api/business/me")
    @Operation(summary = "My business: approval status, live listing and stats (dashboard opens after approval)")
    public ResponseEntity<ApiResponse<MyBusinessDto>> me(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success("My business", service.me(principal.getId())));
    }

    @PostMapping("/api/business")
    @Operation(summary = "Send a new business, or changes to my live business, for admin approval")
    public ResponseEntity<ApiResponse<SubmissionDto>> submit(@AuthenticationPrincipal UserPrincipal principal,
                                                             @Valid @RequestBody BusinessRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Sent for approval", service.submit(principal.getId(), request)));
    }

    @PostMapping("/api/business/claim/{listingId}")
    @Operation(summary = "Claim an existing directory listing as my business (admin checks it)")
    public ResponseEntity<ApiResponse<SubmissionDto>> claim(@AuthenticationPrincipal UserPrincipal principal,
                                                            @PathVariable Long listingId,
                                                            @Valid @RequestBody BusinessRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Claim sent for approval", service.claim(principal.getId(), listingId, request)));
    }

    @PutMapping("/api/business/me/open")
    @Operation(summary = "Open now / closed switch")
    public ResponseEntity<ApiResponse<ListingDto>> open(@AuthenticationPrincipal UserPrincipal principal,
                                                        @RequestBody Map<String, Boolean> body) {
        boolean open = !Boolean.FALSE.equals(body.get("open"));
        return ResponseEntity.ok(ApiResponse.success(open ? "Marked open" : "Marked closed", service.setOpen(principal.getId(), open)));
    }

    @GetMapping("/api/business/me/leads")
    @Operation(summary = "Customer enquiries for my business (marks them seen)")
    public ResponseEntity<ApiResponse<java.util.List<BusinessService.LeadDto>>> leads(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success("Leads", service.leads(principal.getId())));
    }

    @PutMapping("/api/business/me/offer")
    @Operation(summary = "Set or clear my offer line (live immediately)")
    public ResponseEntity<ApiResponse<ListingDto>> offer(@AuthenticationPrincipal UserPrincipal principal,
                                                         @Valid @RequestBody BusinessService.OfferRequest request) {
        ListingDto dto = service.setOffer(principal.getId(), request.offer());
        return ResponseEntity.ok(ApiResponse.success(dto.offer() == null ? "Offer removed" : "Offer is live", dto));
    }

    @PutMapping("/api/business/me/links")
    @Operation(summary = "Set my WhatsApp, Instagram and website (live immediately; blank removes)")
    public ResponseEntity<ApiResponse<ListingDto>> links(@AuthenticationPrincipal UserPrincipal principal,
                                                         @Valid @RequestBody BusinessService.LinksRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Links saved", service.setLinks(principal.getId(), request)));
    }

    // ------------------------------------------------------------------ admin

    @GetMapping("/api/admin/business/submissions")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Approval queue (status = PENDING, APPROVED or REJECTED; empty = latest 100)")
    public ResponseEntity<ApiResponse<List<AdminSubmissionDto>>> list(@RequestParam(required = false) Status status) {
        return ResponseEntity.ok(ApiResponse.success("Requests", service.adminList(status)));
    }

    @PutMapping("/api/admin/business/submissions/{id}/approve")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Approve: the business goes live and the owner's dashboard opens")
    public ResponseEntity<ApiResponse<SubmissionDto>> approve(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.success("Approved", service.approve(id, principal.getId())));
    }

    @PutMapping("/api/admin/business/submissions/{id}/reject")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Reject with a reason the owner will see")
    public ResponseEntity<ApiResponse<SubmissionDto>> reject(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id,
                                                             @Valid @RequestBody DecisionRequest body) {
        return ResponseEntity.ok(ApiResponse.success("Rejected", service.reject(id, principal.getId(), body.reason())));
    }
}

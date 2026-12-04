package com.lifedrop.directory.controller;

import com.lifedrop.directory.service.DirectoryEngagementService;
import com.lifedrop.directory.service.DirectoryEngagementService.EnquiryDto;
import com.lifedrop.directory.service.DirectoryEngagementService.EnquiryRequest;
import com.lifedrop.directory.service.DirectoryEngagementService.ListingMeDto;
import com.lifedrop.directory.service.DirectoryEngagementService.ReviewDto;
import com.lifedrop.directory.service.DirectoryEngagementService.ReviewRequest;
import com.lifedrop.directory.service.DirectoryEngagementService.ReviewsDto;
import com.lifedrop.directory.service.DirectoryService.ListingDto;
import com.lifedrop.dto.ApiResponse;
import com.lifedrop.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

/** Ratings and reviews, saved businesses, and "get best price" enquiries (all for signed-in users). */
@RestController
@Tag(name = "City Directory", description = "Local businesses and professionals")
public class DirectoryEngagementController {

    private final DirectoryEngagementService service;

    public DirectoryEngagementController(DirectoryEngagementService service) {
        this.service = service;
    }

    @GetMapping("/api/directory/listings/{id}/reviews")
    @Operation(summary = "Rating summary and reviews of a listing, newest first")
    public ResponseEntity<ApiResponse<ReviewsDto>> reviews(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id,
                                                           @RequestParam(defaultValue = "0") int page,
                                                           @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(ApiResponse.success("Reviews", service.reviews(id, principal == null ? null : principal.getId(), page, size)));
    }

    @PutMapping("/api/directory/listings/{id}/review")
    @Operation(summary = "Add or update my rating and review")
    public ResponseEntity<ApiResponse<ReviewDto>> saveReview(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id,
                                                             @Valid @RequestBody ReviewRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Thanks for your review", service.saveReview(principal.getId(), id, request)));
    }

    @DeleteMapping("/api/directory/listings/{id}/review")
    @Operation(summary = "Delete my review")
    public ResponseEntity<ApiResponse<Void>> deleteReview(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id) {
        service.deleteReview(principal.getId(), id);
        return ResponseEntity.ok(ApiResponse.success("Review deleted", null));
    }

    @GetMapping("/api/directory/listings/{id}/me")
    @Operation(summary = "Is this listing saved by me, is it mine, and my review")
    public ResponseEntity<ApiResponse<ListingMeDto>> me(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.success("Listing", service.me(principal.getId(), id)));
    }

    @PutMapping("/api/directory/listings/{id}/favorite")
    @Operation(summary = "Save or unsave a listing ({\"favorite\": true|false})")
    public ResponseEntity<ApiResponse<Map<String, Boolean>>> favorite(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id,
                                                                      @RequestBody Map<String, Boolean> body) {
        boolean fav = service.setFavorite(principal.getId(), id, !Boolean.FALSE.equals(body.get("favorite")));
        return ResponseEntity.ok(ApiResponse.success(fav ? "Saved" : "Removed", Map.of("favorite", fav)));
    }

    @GetMapping("/api/directory/favorites")
    @Operation(summary = "My saved businesses")
    public ResponseEntity<ApiResponse<List<ListingDto>>> favorites(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success("Saved", service.favorites(principal.getId())));
    }

    @PostMapping("/api/directory/enquiries")
    @Operation(summary = "Get best price: send what I need to one business or to the businesses of a category")
    public ResponseEntity<ApiResponse<EnquiryDto>> enquire(@AuthenticationPrincipal UserPrincipal principal,
                                                           @Valid @RequestBody EnquiryRequest request) {
        EnquiryDto dto = service.enquire(principal.getId(), request);
        String msg = dto.sentTo() == 1 ? "Sent. The business will call you back." : "Sent to " + dto.sentTo() + " businesses. They will call you back.";
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(msg, dto));
    }

    @GetMapping("/api/directory/enquiries/mine")
    @Operation(summary = "Enquiries I sent")
    public ResponseEntity<ApiResponse<List<EnquiryDto>>> mine(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success("My enquiries", service.myEnquiries(principal.getId())));
    }
}

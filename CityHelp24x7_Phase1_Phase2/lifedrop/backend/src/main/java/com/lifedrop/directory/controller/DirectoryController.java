package com.lifedrop.directory.controller;

import com.lifedrop.directory.service.DirectoryService;
import com.lifedrop.directory.service.DirectoryService.CategoryDto;
import com.lifedrop.directory.service.DirectoryService.ListingDto;
import com.lifedrop.directory.service.DirectoryService.ListingRequest;
import com.lifedrop.dto.ApiResponse;
import com.lifedrop.dto.PageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * City directory API. Categories (with counts) are public so visitors can see what is available;
 * listings with phone numbers need a signed-in account (keeps the numbers from being scraped).
 */
@RestController
@Tag(name = "City Directory", description = "Local businesses and professionals")
public class DirectoryController {

    private final DirectoryService service;

    public DirectoryController(DirectoryService service) {
        this.service = service;
    }

    @GetMapping("/api/directory/categories")
    @Operation(summary = "Directory categories that have listings, with counts (public)")
    public ResponseEntity<ApiResponse<List<CategoryDto>>> categories(@RequestParam(required = false) Long cityId) {
        return ResponseEntity.ok(ApiResponse.success("Categories", service.categories(cityId, false)));
    }

    @GetMapping("/api/directory/listings")
    @Operation(summary = "Search listings by category and/or text (signed-in users)")
    public ResponseEntity<ApiResponse<PageResponse<ListingDto>>> listings(
            @RequestParam(required = false) Long cityId,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "30") int size) {
        return ResponseEntity.ok(ApiResponse.success("Listings", service.search(cityId, categoryId, q, page, size, false)));
    }

    @GetMapping("/api/directory/listings/{id}")
    @Operation(summary = "One listing")
    public ResponseEntity<ApiResponse<ListingDto>> listing(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.success("Listing", service.get(id)));
    }

    // ------------------------------------------------------------------ admin

    @GetMapping("/api/admin/directory/categories")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "All categories incl. empty ones (admin)")
    public ResponseEntity<ApiResponse<List<CategoryDto>>> adminCategories() {
        return ResponseEntity.ok(ApiResponse.success("Categories", service.categories(null, true)));
    }

    @GetMapping("/api/admin/directory/listings")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Search listings incl. hidden ones (admin)")
    public ResponseEntity<ApiResponse<PageResponse<ListingDto>>> adminListings(
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "30") int size) {
        return ResponseEntity.ok(ApiResponse.success("Listings", service.search(null, categoryId, q, page, size, true)));
    }

    @PostMapping("/api/admin/directory/listings")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Add a listing (admin)")
    public ResponseEntity<ApiResponse<ListingDto>> create(@Valid @RequestBody ListingRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success("Listing added", service.create(request)));
    }

    @PutMapping("/api/admin/directory/listings/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Edit a listing (admin)")
    public ResponseEntity<ApiResponse<ListingDto>> update(@PathVariable Long id, @Valid @RequestBody ListingRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Listing updated", service.update(id, request)));
    }

    @PutMapping("/api/admin/directory/listings/{id}/hide")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<ListingDto>> hide(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.success("Listing hidden", service.setActive(id, false)));
    }

    @PutMapping("/api/admin/directory/listings/{id}/show")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<ListingDto>> show(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.success("Listing visible", service.setActive(id, true)));
    }
}

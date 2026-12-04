package com.lifedrop.directory.controller;

import com.lifedrop.directory.service.DirectoryService;
import com.lifedrop.directory.service.DirectoryService.CategoryDto;
import com.lifedrop.directory.service.DirectoryService.ListingDto;
import com.lifedrop.directory.service.DirectoryService.ListingRequest;
import com.lifedrop.directory.service.DirectoryService.LocalityDto;
import com.lifedrop.directory.service.DirectoryService.LocalityRequest;
import com.lifedrop.directory.service.DirectoryService.TrackType;
import com.lifedrop.directory.service.DirectoryService.SearchFilters;
import com.lifedrop.directory.service.DirectoryService.Suggestions;
import com.lifedrop.security.UserPrincipal;
import com.lifedrop.dto.ApiResponse;
import com.lifedrop.dto.PageResponse;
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
    @Operation(summary = "Directory categories with counts (public). all=true includes empty ones, for the business form.")
    public ResponseEntity<ApiResponse<List<CategoryDto>>> categories(@RequestParam(required = false) Long cityId,
                                                                     @RequestParam(defaultValue = "false") boolean all) {
        return ResponseEntity.ok(ApiResponse.success("Categories", service.categories(cityId, all)));
    }

    @GetMapping("/api/directory/localities")
    @Operation(summary = "Mohallas / areas of the city (public)")
    public ResponseEntity<ApiResponse<List<LocalityDto>>> localities(@RequestParam(required = false) Long cityId) {
        return ResponseEntity.ok(ApiResponse.success("Areas", service.localities(cityId, false)));
    }

    @GetMapping("/api/directory/listings")
    @Operation(summary = "Search listings by category, area and/or text (signed-in users)")
    public ResponseEntity<ApiResponse<PageResponse<ListingDto>>> listings(
            @RequestParam(required = false) Long cityId,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String mohalla,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Double lat,
            @RequestParam(required = false) Double lng,
            @RequestParam(defaultValue = "false") boolean openNow,
            @RequestParam(defaultValue = "false") boolean verified,
            @RequestParam(required = false) Double minRating,
            @RequestParam(required = false) String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "30") int size) {
        return ResponseEntity.ok(ApiResponse.success("Listings", service.browse(cityId, categoryId, mohalla, q,
                new SearchFilters(lat, lng, openNow, verified, minRating, sort), page, size)));
    }

    @GetMapping("/api/directory/suggest")
    @Operation(summary = "Search-box suggestions: matching categories, businesses and areas")
    public ResponseEntity<ApiResponse<Suggestions>> suggest(@RequestParam(required = false) Long cityId,
                                                            @RequestParam(required = false) String q) {
        return ResponseEntity.ok(ApiResponse.success("Suggestions", service.suggest(cityId, q)));
    }

    @GetMapping("/api/directory/listings/{id}")
    @Operation(summary = "One listing (counts a profile view)")
    public ResponseEntity<ApiResponse<ListingDto>> listing(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.success("Listing", service.get(id, principal == null ? null : principal.getId())));
    }

    @PostMapping("/api/directory/listings/{id}/track")
    @Operation(summary = "Record a Call / WhatsApp / Share tap (type = CALL, WHATSAPP or SHARE)")
    public ResponseEntity<ApiResponse<Void>> track(@PathVariable Long id, @RequestParam TrackType type) {
        if (type == TrackType.VIEW) {
            return ResponseEntity.badRequest().body(ApiResponse.error("Views are counted automatically"));
        }
        service.track(id, type);
        return ResponseEntity.ok(ApiResponse.success("Recorded", null));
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
            @RequestParam(required = false) String mohalla,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "30") int size) {
        return ResponseEntity.ok(ApiResponse.success("Listings", service.search(null, categoryId, mohalla, q, page, size, true)));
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

    @PutMapping("/api/admin/directory/listings/{id}/feature")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Pin a listing to the top of its category (admin)")
    public ResponseEntity<ApiResponse<ListingDto>> feature(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.success("Listing featured", service.setFeatured(id, true)));
    }

    @PutMapping("/api/admin/directory/listings/{id}/unfeature")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<ListingDto>> unfeature(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.success("Listing no longer featured", service.setFeatured(id, false)));
    }

    @GetMapping("/api/admin/directory/localities")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "All areas incl. hidden ones (admin)")
    public ResponseEntity<ApiResponse<List<LocalityDto>>> adminLocalities() {
        return ResponseEntity.ok(ApiResponse.success("Areas", service.localities(null, true)));
    }

    @PostMapping("/api/admin/directory/localities")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Add a mohalla / area (admin)")
    public ResponseEntity<ApiResponse<LocalityDto>> addLocality(@Valid @RequestBody LocalityRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success("Area added", service.addLocality(request)));
    }

    @PutMapping("/api/admin/directory/localities/{id}/hide")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<LocalityDto>> hideLocality(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.success("Area hidden", service.setLocalityActive(id, false)));
    }

    @PutMapping("/api/admin/directory/localities/{id}/show")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<LocalityDto>> showLocality(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.success("Area visible", service.setLocalityActive(id, true)));
    }
}

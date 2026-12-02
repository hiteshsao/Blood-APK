package com.lifedrop.media;

import com.lifedrop.dto.ApiResponse;
import com.lifedrop.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.time.Duration;
import java.util.Map;

@RestController
@Tag(name = "Media", description = "Photo upload and download")
public class MediaController {

    private final MediaService service;

    public MediaController(MediaService service) {
        this.service = service;
    }

    @PostMapping(value = "/api/media", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload a photo (JPG/PNG/WebP, max 3 MB). Returns its id and url.")
    public ResponseEntity<ApiResponse<Map<String, String>>> upload(@AuthenticationPrincipal UserPrincipal principal,
                                                                   @RequestParam("file") MultipartFile file) {
        MediaFile f = service.upload(principal.getId(), file);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Photo uploaded", Map.of("id", f.getId(), "url", MediaService.url(f.getId()))));
    }

    @GetMapping("/api/media/{id}")
    @Operation(summary = "Download a photo (public; ids are random and never change)")
    public ResponseEntity<byte[]> get(@PathVariable String id) {
        MediaFile f = service.get(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(f.getContentType()))
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable())
                .header("X-Content-Type-Options", "nosniff")
                .body(f.getData());
    }
}

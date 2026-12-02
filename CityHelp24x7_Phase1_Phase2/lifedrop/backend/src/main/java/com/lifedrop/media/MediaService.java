package com.lifedrop.media;

import com.lifedrop.exception.BadRequestException;
import com.lifedrop.exception.RateLimitException;
import com.lifedrop.exception.ResourceNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.HexFormat;
import java.util.List;
import java.util.Objects;

/** Upload and serve images. Only real JPEG, PNG or WebP files (checked by their first bytes) up to 3 MB. */
@Service
public class MediaService {

    public static final int MAX_BYTES = 3 * 1024 * 1024;
    public static final int MAX_UPLOADS_PER_DAY = 60;
    public static final String URL_PREFIX = "/api/media/";

    private static final SecureRandom RANDOM = new SecureRandom();

    private final MediaFileRepository repository;

    public MediaService(MediaFileRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public MediaFile upload(Long userId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Choose a photo to upload");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new BadRequestException("Photo is too large (max 3 MB)");
        }
        if (repository.countByOwnerIdAndCreatedAtAfter(userId, LocalDateTime.now().minusDays(1)) >= MAX_UPLOADS_PER_DAY) {
            throw new RateLimitException("Too many photos uploaded today. Please try again tomorrow.");
        }
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new BadRequestException("Could not read the photo");
        }
        String type = detectType(bytes);
        if (type == null) {
            throw new BadRequestException("Only JPG, PNG or WebP photos are allowed");
        }
        byte[] idBytes = new byte[16];
        RANDOM.nextBytes(idBytes);
        return repository.save(MediaFile.builder()
                .id(HexFormat.of().formatHex(idBytes))
                .ownerId(userId).contentType(type).sizeBytes(bytes.length).data(bytes)
                .build());
    }

    @Transactional(readOnly = true)
    public MediaFile get(String id) {
        if (id == null || !id.matches("[0-9a-f]{32}")) {
            throw new ResourceNotFoundException("Photo not found");
        }
        return repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Photo not found"));
    }

    /**
     * Checks that every id is a photo uploaded by this user, or one of the already-allowed ids
     * (for example photos already on the listing). Returns the cleaned, de-duplicated list.
     */
    @Transactional(readOnly = true)
    public List<String> requireOwned(Long userId, Collection<String> ids, Collection<String> alreadyAllowed) {
        if (ids == null) {
            return List.of();
        }
        List<String> clean = ids.stream().filter(Objects::nonNull).map(String::trim).filter(s -> !s.isEmpty())
                .distinct().toList();
        for (String id : clean) {
            if (alreadyAllowed != null && alreadyAllowed.contains(id)) {
                continue;
            }
            MediaFile f;
            try {
                f = get(id);
            } catch (ResourceNotFoundException e) {
                throw new BadRequestException("A photo is missing. Upload it again and retry.");
            }
            if (!f.getOwnerId().equals(userId)) {
                throw new BadRequestException("A photo is missing. Upload it again and retry.");
            }
        }
        return clean;
    }

    public static String url(String id) {
        return id == null || id.isBlank() ? null : URL_PREFIX + id;
    }

    static String detectType(byte[] b) {
        if (b.length >= 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) {
            return "image/jpeg";
        }
        if (b.length >= 8 && (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') {
            return "image/png";
        }
        if (b.length >= 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') {
            return "image/webp";
        }
        return null;
    }
}

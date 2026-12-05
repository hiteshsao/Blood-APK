package com.lifedrop.directory.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * A business / professional in the city directory. Information only: no account, no bookings.
 * Imported from the city directory sheets; admins can edit, hide or add entries.
 */
@Entity
@Table(name = "directory_listings", indexes = {
        @Index(name = "idx_dir_listing_city_cat", columnList = "city_id, category_id"),
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@EqualsAndHashCode(of = "id")
public class DirectoryListing {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "category_id", nullable = false)
    private Long categoryId;

    @Column(name = "city_id", nullable = false)
    private Long cityId;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(length = 255)
    private String address;

    /** Primary dialable number (10-digit mobile or 0-prefixed landline). */
    @Column(length = 20)
    private String phone;

    /** All numbers for display, comma-separated. */
    @Column(length = 120)
    private String phones;

    /** True once the admin has confirmed the details with the business. */
    @Builder.Default
    @Column(nullable = false)
    private Boolean verified = false;

    @Builder.Default
    @Column(nullable = false)
    private Boolean active = true;

    @Column(length = 40)
    private String source;

    // ---------------------------------------------------------------- business profile (owner-managed)

    /** User who owns and manages this business (null for imported listings nobody has claimed yet). */
    @Column(name = "owner_id")
    private Long ownerId;

    /** Mohalla / ward / area, chosen from the city's locality list. */
    @Column(length = 80)
    private String mohalla;

    @Column(length = 20)
    private String whatsapp;

    @Column(columnDefinition = "TEXT")
    private String description;

    /** Opening hours as the owner writes them, e.g. "10 AM - 9 PM, Sunday closed". */
    @Column(length = 120)
    private String hours;

    /** Media id of the logo. */
    @Column(name = "logo_id", length = 32)
    private String logoId;

    /** Media ids of the photos, comma-separated, in display order. */
    @Column(name = "photo_ids", length = 200)
    private String photoIds;

    @Column(name = "latitude")
    private Double latitude;

    @Column(name = "longitude")
    private Double longitude;

    /** Admin can pin a listing to the top of its category. */
    @Builder.Default
    @Column(nullable = false, columnDefinition = "boolean default false not null")
    private Boolean featured = false;

    /** Owner's "open now" switch. */
    @Builder.Default
    @Column(name = "open_now", nullable = false, columnDefinition = "boolean default true not null")
    private Boolean openNow = true;

    /** Average of visible user ratings (1-5), null when nobody has rated yet. Kept in sync by ReviewService. */
    @Column(name = "rating_avg")
    private Double ratingAvg;

    @Builder.Default
    @Column(name = "rating_count", nullable = false, columnDefinition = "integer default 0 not null")
    private Integer ratingCount = 0;

    /** Owner's current offer line, e.g. "10% off on first visit". Owner changes it any time. */
    @Column(length = 120)
    private String offer;

    /** Owner's Instagram handle without "@" (e.g. "raigarh_sweets"). Owner changes it any time. */
    @Column(length = 40)
    private String instagram;

    /** Owner's website, always a full http(s) URL. Owner changes it any time. */
    @Column(length = 200)
    private String website;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}

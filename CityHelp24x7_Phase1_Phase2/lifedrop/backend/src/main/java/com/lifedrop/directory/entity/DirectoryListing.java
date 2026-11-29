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

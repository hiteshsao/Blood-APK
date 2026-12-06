package com.lifedrop.directory.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * "Get best price": a user tells businesses what they need. Sent either to one listing or to the
 * owner-managed listings of a category. Each receiving listing gets an {@link EnquiryLead}.
 */
@Entity
@Table(name = "listing_enquiries", indexes = @Index(name = "idx_lenq_user", columnList = "user_id, created_at"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ListingEnquiry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "user_name", length = 100)
    private String userName;

    /** Phone the business should call back on. */
    @Column(name = "user_phone", length = 20)
    private String userPhone;

    @Column(name = "category_id")
    private Long categoryId;

    /** Set when the user asked one business directly. */
    @Column(name = "listing_id")
    private Long listingId;

    @Column(length = 80)
    private String mohalla;

    @Column(nullable = false, length = 500)
    private String message;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }
}

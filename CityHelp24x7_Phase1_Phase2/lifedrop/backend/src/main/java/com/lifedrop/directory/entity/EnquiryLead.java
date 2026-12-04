package com.lifedrop.directory.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/** One enquiry delivered to one business. The owner sees it in the Business Dashboard. */
@Entity
@Table(name = "enquiry_leads",
        uniqueConstraints = @UniqueConstraint(name = "uk_lead_enquiry_listing", columnNames = {"enquiry_id", "listing_id"}),
        indexes = @Index(name = "idx_lead_listing", columnList = "listing_id, created_at"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class EnquiryLead {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "enquiry_id", nullable = false)
    private Long enquiryId;

    @Column(name = "listing_id", nullable = false)
    private Long listingId;

    @Builder.Default
    @Column(nullable = false, columnDefinition = "boolean default false not null")
    private Boolean seen = false;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }
}

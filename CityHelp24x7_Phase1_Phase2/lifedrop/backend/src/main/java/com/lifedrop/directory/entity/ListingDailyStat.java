package com.lifedrop.directory.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;

/** How many people viewed, called, WhatsApp'd or shared a listing on one day. */
@Entity
@Table(name = "listing_daily_stats", uniqueConstraints = @UniqueConstraint(name = "uk_lstat_listing_day", columnNames = {"listing_id", "stat_day"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ListingDailyStat {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "listing_id", nullable = false)
    private Long listingId;

    @Column(name = "stat_day", nullable = false)
    private LocalDate day;

    @Builder.Default
    @Column(nullable = false)
    private Integer views = 0;

    @Builder.Default
    @Column(nullable = false)
    private Integer calls = 0;

    @Builder.Default
    @Column(nullable = false)
    private Integer whatsapps = 0;

    @Builder.Default
    @Column(nullable = false)
    private Integer shares = 0;
}

package com.lifedrop.admin;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/** One admin action (approve, block, broadcast...). Written automatically for every admin change. */
@Entity
@Table(name = "admin_activity", indexes = @Index(name = "idx_admin_activity_created", columnList = "created_at"))
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdminActivity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "admin_id")
    private Long adminId;

    @Column(name = "admin_email", length = 160)
    private String adminEmail;

    /** Plain-language summary, e.g. "Approved business submission #12". */
    @Column(nullable = false, length = 200)
    private String action;

    @Column(length = 10)
    private String method;

    @Column(length = 200)
    private String path;

    @Column(length = 500)
    private String details;

    @Column(name = "ip", length = 64)
    private String ip;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}

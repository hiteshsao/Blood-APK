package com.lifedrop.media;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;

@Repository
public interface MediaFileRepository extends JpaRepository<MediaFile, String> {

    long countByOwnerIdAndCreatedAtAfter(Long ownerId, LocalDateTime after);
}

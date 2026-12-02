package com.lifedrop.directory.repository;

import com.lifedrop.directory.entity.BusinessSubmission;
import com.lifedrop.directory.entity.BusinessSubmission.Status;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface BusinessSubmissionRepository extends JpaRepository<BusinessSubmission, Long> {

    List<BusinessSubmission> findByStatusOrderByCreatedAtAsc(Status status);

    List<BusinessSubmission> findTop100ByOrderByCreatedAtDesc();

    Optional<BusinessSubmission> findFirstByUserIdOrderByCreatedAtDesc(Long userId);

    Optional<BusinessSubmission> findFirstByUserIdAndStatus(Long userId, Status status);

    boolean existsByListingIdAndStatus(Long listingId, Status status);

    long countByStatus(Status status);
}

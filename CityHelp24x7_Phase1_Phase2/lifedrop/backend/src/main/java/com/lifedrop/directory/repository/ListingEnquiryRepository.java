package com.lifedrop.directory.repository;

import com.lifedrop.directory.entity.ListingEnquiry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface ListingEnquiryRepository extends JpaRepository<ListingEnquiry, Long> {

    long countByUserIdAndCreatedAtAfter(Long userId, LocalDateTime after);

    List<ListingEnquiry> findTop30ByUserIdOrderByCreatedAtDesc(Long userId);
}

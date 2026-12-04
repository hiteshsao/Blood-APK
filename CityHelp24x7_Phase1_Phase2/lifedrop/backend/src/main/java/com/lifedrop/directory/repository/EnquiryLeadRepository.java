package com.lifedrop.directory.repository;

import com.lifedrop.directory.entity.EnquiryLead;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface EnquiryLeadRepository extends JpaRepository<EnquiryLead, Long> {

    List<EnquiryLead> findTop100ByListingIdOrderByCreatedAtDesc(Long listingId);

    long countByListingIdAndSeenFalse(Long listingId);

    long countByListingIdAndCreatedAtAfter(Long listingId, LocalDateTime after);

    long countByEnquiryId(Long enquiryId);

    @Modifying
    @Query("update EnquiryLead l set l.seen = true where l.listingId = :listingId and l.seen = false")
    int markAllSeen(@Param("listingId") Long listingId);
}

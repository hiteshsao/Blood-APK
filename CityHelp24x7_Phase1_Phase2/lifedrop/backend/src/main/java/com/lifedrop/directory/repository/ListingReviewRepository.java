package com.lifedrop.directory.repository;

import com.lifedrop.directory.entity.ListingReview;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ListingReviewRepository extends JpaRepository<ListingReview, Long> {

    Optional<ListingReview> findByListingIdAndUserId(Long listingId, Long userId);

    Page<ListingReview> findByListingIdAndHiddenFalse(Long listingId, Pageable pageable);

    /** [avg, count] of visible reviews. */
    @Query("select avg(r.rating), count(r) from ListingReview r where r.listingId = :listingId and r.hidden = false")
    List<Object[]> summary(@Param("listingId") Long listingId);

    /** [rating, count] of visible reviews, for the star breakdown. */
    @Query("select r.rating, count(r) from ListingReview r where r.listingId = :listingId and r.hidden = false group by r.rating")
    List<Object[]> breakdown(@Param("listingId") Long listingId);
}

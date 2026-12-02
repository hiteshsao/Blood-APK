package com.lifedrop.directory.repository;

import com.lifedrop.directory.entity.ListingDailyStat;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface ListingDailyStatRepository extends JpaRepository<ListingDailyStat, Long> {

    Optional<ListingDailyStat> findByListingIdAndDay(Long listingId, LocalDate day);

    List<ListingDailyStat> findByListingIdAndDayGreaterThanEqualOrderByDayAsc(Long listingId, LocalDate from);
}

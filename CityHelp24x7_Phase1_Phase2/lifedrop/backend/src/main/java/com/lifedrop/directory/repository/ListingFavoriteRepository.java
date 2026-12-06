package com.lifedrop.directory.repository;

import com.lifedrop.directory.entity.ListingFavorite;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ListingFavoriteRepository extends JpaRepository<ListingFavorite, Long> {

    Optional<ListingFavorite> findByUserIdAndListingId(Long userId, Long listingId);

    boolean existsByUserIdAndListingId(Long userId, Long listingId);

    List<ListingFavorite> findByUserIdOrderByCreatedAtDesc(Long userId);
}

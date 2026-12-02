package com.lifedrop.directory.repository;

import com.lifedrop.directory.entity.DirectoryListing;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DirectoryListingRepository extends JpaRepository<DirectoryListing, Long> {

    long countByCityId(Long cityId);

    Optional<DirectoryListing> findFirstByOwnerId(Long ownerId);

    long countByOwnerIdIsNotNull();

    /** [categoryId, count] of visible listings in a city. */
    @Query("select l.categoryId, count(l) from DirectoryListing l where l.cityId = :cityId and l.active = true group by l.categoryId")
    List<Object[]> countActiveByCategory(@Param("cityId") Long cityId);

    /**
     * Search within a city. categoryId null = all categories; mohalla '' = all areas; q matches name, area,
     * category, address or phone. includeHidden is for the admin console.
     */
    @Query("select l from DirectoryListing l where l.cityId = :cityId "
            + "and (:categoryId is null or l.categoryId = :categoryId) "
            + "and (:includeHidden = true or l.active = true) "
            + "and (:mohalla = '' or lower(coalesce(l.mohalla, '')) = lower(:mohalla)) "
            + "and (:q = '' or lower(l.name) like lower(concat('%', :q, '%')) "
            + "     or lower(coalesce(l.mohalla, '')) like lower(concat('%', :q, '%')) "
            + "     or l.categoryId in (select c.id from DirectoryCategory c where lower(c.name) like lower(concat('%', :q, '%'))) "
            + "     or lower(coalesce(l.address, '')) like lower(concat('%', :q, '%')) "
            + "     or coalesce(l.phones, '') like concat('%', :q, '%'))")
    Page<DirectoryListing> search(@Param("cityId") Long cityId,
                                  @Param("categoryId") Long categoryId,
                                  @Param("mohalla") String mohalla,
                                  @Param("q") String q,
                                  @Param("includeHidden") boolean includeHidden,
                                  Pageable pageable);
}

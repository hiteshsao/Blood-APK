package com.lifedrop.repository;

import com.lifedrop.entity.User;
import com.lifedrop.enums.BloodGroup;
import com.lifedrop.enums.Role;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    /** Public stats: active accounts with a donor profile enabled. */
    long countByDonorEnabledTrueAndActiveTrue();

    Optional<User> findByPhone(String phone);

    boolean existsByPhone(String phone);

    List<User> findByRole(Role role);

    List<User> findByDonorEnabledTrue();

    List<User> findByActiveTrue();

    List<User> findByRoleAndAvailableTrue(Role role);

    List<User> findByRoleAndBloodGroupAndAvailableTrue(Role role, BloodGroup bloodGroup);

    List<User> findByRoleAndBloodGroupInAndAvailableTrue(Role role, Collection<BloodGroup> bloodGroups);

    List<User> findByRoleAndCityIgnoreCase(Role role, String city);

    List<User> findByRoleAndCityIgnoreCaseAndAvailableTrue(Role role, String city);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE User u SET u.donorEnabled = true WHERE u.role = com.lifedrop.enums.Role.DONOR AND (u.donorEnabled = false OR u.donorEnabled IS NULL)")
    int migrateLegacyDonorsToDonorEnabled();

    /**
     * Native Haversine query to find eligible nearby donors with distance projection.
     * A donor who never shared a location (e.g. signed up on the website) is placed at the
     * centre of their chosen city, so they still get requests from their city.
     */
    @Query(value = """
        SELECT u.id AS id,
               u.name AS name,
               u.blood_group AS bloodGroup,
               u.city AS city,
               u.latitude AS latitude,
               u.longitude AS longitude,
               u.last_donated_date AS lastDonatedDate,
               (6371.0 * acos(least(1.0, greatest(-1.0,
                   cos(radians(:lat)) * cos(radians(COALESCE(u.latitude, c.latitude))) *
                   cos(radians(COALESCE(u.longitude, c.longitude)) - radians(:lng)) +
                   sin(radians(:lat)) * sin(radians(COALESCE(u.latitude, c.latitude)))
               )))) AS distance
        FROM users u
        LEFT JOIN cities c ON c.id = u.city_id
        WHERE u.donor_enabled = true
          AND u.active = true
          AND u.available = true
          AND u.id <> :excludeUserId
          AND u.blood_group IN (:groups)
          AND COALESCE(u.latitude, c.latitude) IS NOT NULL
          AND COALESCE(u.longitude, c.longitude) IS NOT NULL
          AND (u.last_donated_date IS NULL OR u.last_donated_date <= :eligibleBefore)
          AND (u.last_platelet_date IS NULL OR u.last_platelet_date <= :plateletBefore)
          AND (:platelets = false OR u.can_donate_platelets = true)
          AND (6371.0 * acos(least(1.0, greatest(-1.0,
                   cos(radians(:lat)) * cos(radians(COALESCE(u.latitude, c.latitude))) *
                   cos(radians(COALESCE(u.longitude, c.longitude)) - radians(:lng)) +
                   sin(radians(:lat)) * sin(radians(COALESCE(u.latitude, c.latitude)))
               )))) < :radiusKm
        ORDER BY distance ASC
        """, nativeQuery = true)
    List<NearbyDonorProjection> findNearbyDonors(
        @Param("groups") Collection<String> groups,
        @Param("lat") double lat,
        @Param("lng") double lng,
        @Param("radiusKm") double radiusKm,
        @Param("eligibleBefore") LocalDate eligibleBefore,
        @Param("plateletBefore") LocalDate plateletBefore,
        @Param("platelets") boolean platelets,
        @Param("excludeUserId") long excludeUserId
    );

    /**
     * Native Haversine query to find eligible nearby donors with distance projection filtered by city_id.
     */
    @Query(value = """
        SELECT u.id AS id,
               u.name AS name,
               u.blood_group AS bloodGroup,
               u.city AS city,
               u.latitude AS latitude,
               u.longitude AS longitude,
               u.last_donated_date AS lastDonatedDate,
               (6371.0 * acos(least(1.0, greatest(-1.0,
                   cos(radians(:lat)) * cos(radians(COALESCE(u.latitude, c.latitude))) *
                   cos(radians(COALESCE(u.longitude, c.longitude)) - radians(:lng)) +
                   sin(radians(:lat)) * sin(radians(COALESCE(u.latitude, c.latitude)))
               )))) AS distance
        FROM users u
        LEFT JOIN cities c ON c.id = u.city_id
        WHERE u.donor_enabled = true
          AND u.active = true
          AND u.available = true
          AND u.id <> :excludeUserId
          AND u.blood_group IN (:groups)
          AND COALESCE(u.latitude, c.latitude) IS NOT NULL
          AND COALESCE(u.longitude, c.longitude) IS NOT NULL
          AND (u.last_donated_date IS NULL OR u.last_donated_date <= :eligibleBefore)
          AND (u.last_platelet_date IS NULL OR u.last_platelet_date <= :plateletBefore)
          AND (:platelets = false OR u.can_donate_platelets = true)
          AND u.city_id = :cityId
          AND (6371.0 * acos(least(1.0, greatest(-1.0,
                   cos(radians(:lat)) * cos(radians(COALESCE(u.latitude, c.latitude))) *
                   cos(radians(COALESCE(u.longitude, c.longitude)) - radians(:lng)) +
                   sin(radians(:lat)) * sin(radians(COALESCE(u.latitude, c.latitude)))
               )))) < :radiusKm
        ORDER BY distance ASC
        """, nativeQuery = true)
    List<NearbyDonorProjection> findNearbyDonorsByCity(
        @Param("groups") Collection<String> groups,
        @Param("lat") double lat,
        @Param("lng") double lng,
        @Param("radiusKm") double radiusKm,
        @Param("eligibleBefore") LocalDate eligibleBefore,
        @Param("plateletBefore") LocalDate plateletBefore,
        @Param("platelets") boolean platelets,
        @Param("cityId") Long cityId,
        @Param("excludeUserId") long excludeUserId
    );

    /**
     * Query to find eligible compatible donors in a specific city when coordinates are not supplied.
     */
    @Query(value = """
        SELECT u.id AS id,
               u.name AS name,
               u.blood_group AS bloodGroup,
               u.city AS city,
               u.latitude AS latitude,
               u.longitude AS longitude,
               u.last_donated_date AS lastDonatedDate,
               0.0 AS distance
        FROM users u
        WHERE u.donor_enabled = true
          AND u.active = true
          AND u.available = true
          AND u.id <> :excludeUserId
          AND u.blood_group IN (:groups)
          AND (u.last_donated_date IS NULL OR u.last_donated_date <= :eligibleBefore)
          AND (u.last_platelet_date IS NULL OR u.last_platelet_date <= :plateletBefore)
          AND (:platelets = false OR u.can_donate_platelets = true)
          AND u.city_id = :cityId
        ORDER BY u.name ASC
        """, nativeQuery = true)
    List<NearbyDonorProjection> findDonorsByCity(
        @Param("groups") Collection<String> groups,
        @Param("cityId") Long cityId,
        @Param("eligibleBefore") LocalDate eligibleBefore,
        @Param("plateletBefore") LocalDate plateletBefore,
        @Param("platelets") boolean platelets,
        @Param("excludeUserId") long excludeUserId
    );

    /** Admin search over name / email / phone (case-insensitive). */
    @Query("select u from User u where :q = '' "
            + "or lower(u.name) like lower(concat('%', :q, '%')) "
            + "or lower(u.email) like lower(concat('%', :q, '%')) "
            + "or u.phone like concat('%', :q, '%')")
    org.springframework.data.domain.Page<User> adminSearch(
            @Param("q") String q, org.springframework.data.domain.Pageable pageable);

    long countByDonorEnabledTrue();

    long countByActiveFalse();

    /** Donors whose 90-day gap ended on the given day (for "you can donate again" reminders). */
    List<User> findByDonorEnabledTrueAndActiveTrueAndLastDonatedDate(LocalDate lastDonatedDate);

    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.transaction.annotation.Transactional
    @Query("UPDATE User u SET u.pushToken = null WHERE u.pushToken = :token")
    int clearPushToken(@Param("token") String token);
}

package com.lifedrop.directory.repository;

import com.lifedrop.directory.entity.Locality;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface LocalityRepository extends JpaRepository<Locality, Long> {

    List<Locality> findByCityIdOrderByNameAsc(Long cityId);

    Optional<Locality> findByCityIdAndNameIgnoreCase(Long cityId, String name);

    long countByCityId(Long cityId);
}

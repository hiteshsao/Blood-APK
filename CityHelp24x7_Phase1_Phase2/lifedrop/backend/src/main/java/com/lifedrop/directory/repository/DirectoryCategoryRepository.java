package com.lifedrop.directory.repository;

import com.lifedrop.directory.entity.DirectoryCategory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface DirectoryCategoryRepository extends JpaRepository<DirectoryCategory, Long> {

    Optional<DirectoryCategory> findByCode(Integer code);
}

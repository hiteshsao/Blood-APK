package com.lifedrop.directory.config;

import com.lifedrop.config.CityDataInitializer;
import com.lifedrop.directory.entity.DirectoryListing;
import com.lifedrop.directory.entity.Locality;
import com.lifedrop.directory.repository.DirectoryListingRepository;
import com.lifedrop.directory.repository.LocalityRepository;
import com.lifedrop.repository.CityRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

/**
 * Seeds the starter list of Raigarh mohallas / areas (classpath:directory/raigarh-localities.txt) once.
 * Admins add or hide areas afterwards from the admin console.
 */
@Slf4j
@Component
@Order(6)
public class LocalitySeeder implements CommandLineRunner {

    private final LocalityRepository localityRepository;
    private final CityRepository cityRepository;
    private final DirectoryListingRepository listingRepository;

    public LocalitySeeder(LocalityRepository localityRepository, CityRepository cityRepository,
                          DirectoryListingRepository listingRepository) {
        this.localityRepository = localityRepository;
        this.cityRepository = cityRepository;
        this.listingRepository = listingRepository;
    }

    @Override
    public void run(String... args) throws Exception {
        var city = cityRepository.findAll().stream()
                .filter(c -> CityDataInitializer.HOME_CITY.equalsIgnoreCase(c.getName())).findFirst().orElse(null);
        if (city == null) {
            return;
        }
        if (localityRepository.countByCityId(city.getId()) == 0) {
            seed(city.getId(), city.getName());
        }
        backfillListingAreas(city.getId());
    }

    /** Imported listings have only a free-text address; fill their mohalla when the address names a known area. */
    void backfillListingAreas(Long cityId) {
        List<Locality> areas = new ArrayList<>(localityRepository.findByCityIdOrderByNameAsc(cityId));
        // Longest names first so "Kotra Road" wins over "Road"-like short matches
        areas.sort(Comparator.comparingInt((Locality l) -> l.getName().length()).reversed());
        List<DirectoryListing> changed = new ArrayList<>();
        for (DirectoryListing l : listingRepository.findAll()) {
            if (!cityId.equals(l.getCityId()) || l.getMohalla() != null || l.getAddress() == null) {
                continue;
            }
            String addr = squash(l.getAddress());
            for (Locality a : areas) {
                if (Boolean.TRUE.equals(a.getActive()) && addr.contains(squash(a.getName()))) {
                    l.setMohalla(a.getName());
                    changed.add(l);
                    break;
                }
            }
        }
        if (!changed.isEmpty()) {
            listingRepository.saveAll(changed);
            log.info("Filled the mohalla of {} directory listings from their address", changed.size());
        }
    }

    /** Lower-case letters and digits only, so "Kewda Badi" matches "Kewdabadi". */
    static String squash(String s) {
        return s.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
    }

    private void seed(Long cityId, String cityName) throws Exception {
        List<Locality> rows = new ArrayList<>();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(
                new ClassPathResource("directory/raigarh-localities.txt").getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = r.readLine()) != null) {
                String name = line.trim();
                if (!name.isEmpty()) {
                    rows.add(Locality.builder().cityId(cityId).name(name).active(true).build());
                }
            }
        }
        localityRepository.saveAll(rows);
        log.info("Seeded {} areas for {}", rows.size(), cityName);
    }
}

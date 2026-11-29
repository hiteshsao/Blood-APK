package com.lifedrop.directory.config;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lifedrop.directory.entity.DirectoryCategory;
import com.lifedrop.directory.entity.DirectoryListing;
import com.lifedrop.directory.repository.DirectoryCategoryRepository;
import com.lifedrop.directory.repository.DirectoryListingRepository;
import com.lifedrop.entity.City;
import com.lifedrop.entity.Facility;
import com.lifedrop.enums.FacilityType;
import com.lifedrop.repository.CityRepository;
import com.lifedrop.repository.FacilityRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Loads the real Raigarh city directory (classpath:directory/raigarh.json, cleaned from the city directory
 * Excel sheets) on startup, in every profile:
 * <ul>
 *   <li>categories are upserted by code (new codes are added, names kept in sync);</li>
 *   <li>listings are imported only when the city has none yet, so admin edits are never overwritten;</li>
 *   <li>hospitals are also added to the Facilities list (used by the blood module) when the city has none.</li>
 * </ul>
 */
@Slf4j
@Component
@Order(5)
public class DirectoryImporter implements CommandLineRunner {

    private static final int HOSPITALS_CODE = 125;

    private final DirectoryCategoryRepository categoryRepository;
    private final DirectoryListingRepository listingRepository;
    private final CityRepository cityRepository;
    private final FacilityRepository facilityRepository;
    private final ObjectMapper objectMapper;
    private final boolean enabled;

    public DirectoryImporter(DirectoryCategoryRepository categoryRepository,
                             DirectoryListingRepository listingRepository,
                             CityRepository cityRepository,
                             FacilityRepository facilityRepository,
                             ObjectMapper objectMapper,
                             @Value("${app.directory.import:true}") boolean enabled) {
        this.categoryRepository = categoryRepository;
        this.listingRepository = listingRepository;
        this.cityRepository = cityRepository;
        this.facilityRepository = facilityRepository;
        this.objectMapper = objectMapper;
        this.enabled = enabled;
    }

    @Override
    @Transactional
    public void run(String... args) throws Exception {
        if (enabled) {
            importFile("directory/raigarh.json");
        }
    }

    @Transactional
    public int importFile(String classpathFile) throws Exception {
        JsonNode root;
        try (InputStream in = new ClassPathResource(classpathFile).getInputStream()) {
            root = objectMapper.readTree(in);
        }
        String cityName = root.path("city").asText();
        City city = cityRepository.findAll().stream()
                .filter(c -> c.getName().equalsIgnoreCase(cityName)).findFirst().orElse(null);
        if (city == null) {
            log.warn("Directory import skipped: city {} not found", cityName);
            return 0;
        }

        Map<Integer, DirectoryCategory> byCode = new HashMap<>();
        categoryRepository.findAll().forEach(c -> byCode.put(c.getCode(), c));
        List<DirectoryCategory> catChanges = new ArrayList<>();
        for (JsonNode c : root.path("categories")) {
            int code = c.path("code").asInt();
            DirectoryCategory cat = byCode.get(code);
            if (cat == null) {
                cat = DirectoryCategory.builder().code(code).active(true).build();
                byCode.put(code, cat);
            }
            cat.setName(c.path("name").asText());
            cat.setSection(c.path("section").asText());
            catChanges.add(cat);
        }
        categoryRepository.saveAll(catChanges);

        if (listingRepository.countByCityId(city.getId()) > 0) {
            log.info("Directory for {} already has listings; import skipped.", cityName);
            return 0;
        }
        List<DirectoryListing> rows = new ArrayList<>();
        List<Facility> hospitals = new ArrayList<>();
        for (JsonNode l : root.path("listings")) {
            DirectoryCategory cat = byCode.get(l.path("categoryCode").asInt());
            if (cat == null) {
                continue;
            }
            String phone = text(l, "phone");
            rows.add(DirectoryListing.builder()
                    .categoryId(cat.getId()).cityId(city.getId())
                    .name(l.path("name").asText()).address(text(l, "address"))
                    .phone(phone).phones(text(l, "phones"))
                    .verified(false).active(true).source(text(l, "source"))
                    .build());
            if (cat.getCode() == HOSPITALS_CODE) {
                hospitals.add(Facility.builder().type(FacilityType.HOSPITAL).name(l.path("name").asText())
                        .address(text(l, "address") == null ? cityName : text(l, "address"))
                        .phone(phone).cityId(city.getId()).verified(false).active(true).build());
            }
        }
        listingRepository.saveAll(rows);
        boolean cityHasFacilities = facilityRepository.findAll().stream().anyMatch(f -> city.getId().equals(f.getCityId()));
        if (!cityHasFacilities && !hospitals.isEmpty()) {
            facilityRepository.saveAll(hospitals);
        }
        log.info("Imported {} directory listings ({} categories) for {}", rows.size(), catChanges.size(), cityName);
        return rows.size();
    }

    private static String text(JsonNode n, String field) {
        JsonNode v = n.get(field);
        return v == null || v.isNull() || v.asText().isBlank() ? null : v.asText();
    }
}

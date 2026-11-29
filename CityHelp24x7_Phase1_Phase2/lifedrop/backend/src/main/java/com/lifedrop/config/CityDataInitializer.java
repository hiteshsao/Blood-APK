package com.lifedrop.config;

import com.lifedrop.entity.City;
import com.lifedrop.repository.CityRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Startup setup for supported cities. MyCityZone launches in Raigarh (Chhattisgarh) only; the other top
 * Chhattisgarh cities are created but stay inactive until they are added to LAUNCH_CITIES.
 * <ul>
 *   <li>Every launch city in {@link #TOP_CITIES} is created if missing (fresh and older databases alike).</li>
 *   <li>Only the cities named in {@code app.launch.cities} (env LAUNCH_CITIES) stay active; "ALL" keeps every city.</li>
 * </ul>
 * Existing rows are never renamed or re-sorted, so admin edits survive restarts.
 */
@Slf4j
@Component
@Order(1)
public class CityDataInitializer implements CommandLineRunner {

    /** Launch city: default for new users and the map centre. */
    public static final String HOME_CITY = "Raigarh";

    public record CitySeed(String name, double lat, double lng, int sortOrder) {
    }

    /** Top cities of Chhattisgarh in display order (only LAUNCH_CITIES are active). */
    public static final List<CitySeed> TOP_CITIES = List.of(
            new CitySeed("Raigarh", 21.8974, 83.3950, 1),
            new CitySeed("Raipur", 21.2514, 81.6296, 2),
            new CitySeed("Bilaspur", 22.0797, 82.1409, 3),
            new CitySeed("Durg", 21.1904, 81.2849, 4),
            new CitySeed("Ambikapur", 23.1189, 83.1952, 5),
            new CitySeed("Bhilai", 21.1938, 81.3509, 6),
            new CitySeed("Korba", 22.3595, 82.7501, 7),
            new CitySeed("Rajnandgaon", 21.0971, 81.0302, 8),
            new CitySeed("Jagdalpur", 19.0748, 82.0080, 9)
    );

    /** Launch area. Expand later with LAUNCH_CITIES, e.g. "Raigarh,Raipur,Bilaspur" (no app update needed). */
    public static final String DEFAULT_LAUNCH_CITIES = "Raigarh";

    private final CityRepository cityRepository;
    private final String launchCities;

    public CityDataInitializer(CityRepository cityRepository,
                               @Value("${app.launch.cities:" + DEFAULT_LAUNCH_CITIES + "}") String launchCities) {
        this.cityRepository = cityRepository;
        this.launchCities = launchCities;
    }

    @Override
    public void run(String... args) {
        ensureTopCities();
        applyLaunchArea();
    }

    /** Adds any missing top city (a fresh DB gets all of them; an older DB gets the new ones). */
    private void ensureTopCities() {
        Set<String> existing = cityRepository.findAll().stream()
                .map(c -> c.getName().toLowerCase()).collect(Collectors.toSet());
        List<City> missing = TOP_CITIES.stream()
                .filter(c -> !existing.contains(c.name().toLowerCase()))
                .map(c -> City.builder().name(c.name()).state("Chhattisgarh")
                        .latitude(c.lat()).longitude(c.lng()).active(true).sortOrder(c.sortOrder()).build())
                .toList();
        if (!missing.isEmpty()) {
            cityRepository.saveAll(missing);
            log.info("Added {} Chhattisgarh cities: {}", missing.size(),
                    missing.stream().map(City::getName).collect(Collectors.joining(", ")));
        }
    }

    /**
     * Only the cities in app.launch.cities stay active, so the app serves just the launch area.
     * Expanding later is a config change (LAUNCH_CITIES on the server), no app update.
     */
    private void applyLaunchArea() {
        if ("ALL".equalsIgnoreCase(launchCities.trim())) {
            return;
        }
        Set<String> wanted = Arrays.stream(launchCities.split(","))
                .map(String::trim).filter(x -> !x.isEmpty()).map(String::toLowerCase).collect(Collectors.toSet());
        if (wanted.isEmpty()) {
            return;
        }
        List<City> changed = new ArrayList<>();
        for (City c : cityRepository.findAll()) {
            boolean on = wanted.contains(c.getName().toLowerCase());
            if (!Boolean.valueOf(on).equals(c.getActive())) {
                c.setActive(on);
                changed.add(c);
            }
        }
        if (!changed.isEmpty()) {
            cityRepository.saveAll(changed);
        }
        log.info("Active launch cities: {}", launchCities);
    }
}

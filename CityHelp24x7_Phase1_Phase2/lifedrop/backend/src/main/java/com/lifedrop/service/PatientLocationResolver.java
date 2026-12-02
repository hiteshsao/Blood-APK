package com.lifedrop.service;

import com.lifedrop.entity.City;
import com.lifedrop.entity.Facility;
import com.lifedrop.enums.FacilityType;
import com.lifedrop.repository.CityRepository;
import com.lifedrop.repository.FacilityRepository;
import com.lifedrop.util.DistanceCalculator;
import org.springframework.stereotype.Component;

import java.util.Comparator;
import java.util.List;

/**
 * Decides where donors are searched for: near the PATIENT, not near the person sending the request.
 * A relative in another city can ask for blood for a patient in Raigarh.
 *
 * 1. Patient's hospital is in our list  -> that hospital's location.
 * 2. Pin is inside a launch city         -> the pin (home address pinned on the map).
 * 3. Pin is far away (sender's own GPS)  -> centre of the launch city.
 */
@Component
public class PatientLocationResolver {

    /** A pin further than this from every launch city is treated as the sender's location. */
    static final double CITY_RADIUS_KM = 30.0;

    public record Place(double latitude, double longitude, City city, String source) {
    }

    private final FacilityRepository facilityRepository;
    private final CityRepository cityRepository;

    public PatientLocationResolver(FacilityRepository facilityRepository, CityRepository cityRepository) {
        this.facilityRepository = facilityRepository;
        this.cityRepository = cityRepository;
    }

    public Place resolve(Double lat, Double lng, String hospital) {
        List<City> cities = cityRepository.findByActiveTrueOrderBySortOrderAscNameAsc().stream()
                .filter(c -> c.getLatitude() != null && c.getLongitude() != null)
                .toList();

        if (hospital != null && !hospital.isBlank()) {
            String wanted = hospital.trim();
            Facility f = facilityRepository.findByActiveTrue().stream()
                    .filter(x -> x.getType() == FacilityType.HOSPITAL)
                    .filter(x -> x.getLatitude() != null && x.getLongitude() != null)
                    .filter(x -> x.getName() != null && x.getName().trim().equalsIgnoreCase(wanted))
                    .findFirst().orElse(null);
            if (f != null) {
                return new Place(f.getLatitude(), f.getLongitude(), nearest(cities, f.getLatitude(), f.getLongitude()), "hospital");
            }
        }

        if (cities.isEmpty()) {
            return lat == null || lng == null ? null : new Place(lat, lng, null, "pin");
        }
        if (lat != null && lng != null) {
            City near = nearest(cities, lat, lng);
            if (distance(near, lat, lng) <= CITY_RADIUS_KM) {
                return new Place(lat, lng, near, "pin");
            }
        }
        City launch = cities.get(0);
        return new Place(launch.getLatitude(), launch.getLongitude(), launch, "city");
    }

    private static City nearest(List<City> cities, double lat, double lng) {
        return cities.stream().min(Comparator.comparingDouble(c -> distance(c, lat, lng))).orElse(null);
    }

    private static double distance(City c, double lat, double lng) {
        return c == null ? Double.MAX_VALUE : DistanceCalculator.calculateDistance(lat, lng, c.getLatitude(), c.getLongitude());
    }
}

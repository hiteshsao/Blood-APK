package com.lifedrop.service;

import com.lifedrop.entity.City;
import com.lifedrop.entity.Facility;
import com.lifedrop.enums.FacilityType;
import com.lifedrop.repository.CityRepository;
import com.lifedrop.repository.FacilityRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class PatientLocationResolverTest {

    private static final double RAIGARH_LAT = 21.8974, RAIGARH_LNG = 83.3950;
    private static final double DELHI_LAT = 28.6139, DELHI_LNG = 77.2090;

    private PatientLocationResolver resolver;
    private City raigarh;

    @BeforeEach
    void setUp() {
        raigarh = City.builder().id(1L).name("Raigarh").latitude(RAIGARH_LAT).longitude(RAIGARH_LNG).active(true).build();
        Facility mission = Facility.builder().id(5L).type(FacilityType.HOSPITAL).name("Mission Hospital")
                .latitude(21.9100).longitude(83.3800).active(true).build();

        CityRepository cities = mock(CityRepository.class);
        FacilityRepository facilities = mock(FacilityRepository.class);
        when(cities.findByActiveTrueOrderBySortOrderAscNameAsc()).thenReturn(List.of(raigarh));
        when(facilities.findByActiveTrue()).thenReturn(List.of(mission));
        resolver = new PatientLocationResolver(facilities, cities);
    }

    @Test
    @DisplayName("Sender in Delhi, patient at a known Raigarh hospital: search near the hospital")
    void knownHospitalWins() {
        PatientLocationResolver.Place p = resolver.resolve(DELHI_LAT, DELHI_LNG, " mission hospital ");
        assertEquals(21.9100, p.latitude());
        assertEquals(83.3800, p.longitude());
        assertEquals("Raigarh", p.city().getName());
        assertEquals("hospital", p.source());
    }

    @Test
    @DisplayName("Sender in Delhi, patient at home: search around Raigarh, not Delhi")
    void farPinFallsBackToCity() {
        PatientLocationResolver.Place p = resolver.resolve(DELHI_LAT, DELHI_LNG, null);
        assertEquals(RAIGARH_LAT, p.latitude());
        assertEquals(RAIGARH_LNG, p.longitude());
        assertEquals("city", p.source());
    }

    @Test
    @DisplayName("Pin inside Raigarh (home pinned on the map) is kept")
    void pinInsideCityIsKept() {
        PatientLocationResolver.Place p = resolver.resolve(21.92, 83.41, "Some Clinic Not In List");
        assertEquals(21.92, p.latitude());
        assertEquals(83.41, p.longitude());
        assertEquals("pin", p.source());
    }
}

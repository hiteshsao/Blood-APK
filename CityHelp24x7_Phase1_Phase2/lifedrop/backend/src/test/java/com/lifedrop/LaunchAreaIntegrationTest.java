package com.lifedrop;

import com.lifedrop.config.CityDataInitializer;
import com.lifedrop.entity.City;
import com.lifedrop.repository.CityRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** With the production default (LAUNCH_CITIES=Raigarh) only Raigarh is offered; expanding is a config change. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class LaunchAreaIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private CityRepository cityRepository;

    @AfterEach
    void restore() {
        List<City> all = cityRepository.findAll();
        all.forEach(c -> c.setActive(true));
        cityRepository.saveAll(all);
    }

    @Test
    @DisplayName("Default launch area: only Raigarh is active and /api/cities returns just Raigarh")
    void onlyRaigarhActive() throws Exception {
        new CityDataInitializer(cityRepository, CityDataInitializer.DEFAULT_LAUNCH_CITIES).run();

        assertTrue(cityRepository.findAll().stream()
                .allMatch(c -> c.getActive() == "Raigarh".equalsIgnoreCase(c.getName())));
        mockMvc.perform(get("/api/cities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].name").value("Raigarh"))
                .andExpect(jsonPath("$.data[0].state").value("Chhattisgarh"));
    }

    @Test
    @DisplayName("All 9 top Chhattisgarh cities exist; adding one later is just LAUNCH_CITIES=Raigarh,Raipur")
    void expandLater() throws Exception {
        new CityDataInitializer(cityRepository, "Raigarh, Raipur").run();
        mockMvc.perform(get("/api/cities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(2)))
                .andExpect(jsonPath("$.data[0].name").value("Raigarh"));
        assertTrue(cityRepository.findAll().size() >= 9);
    }
}

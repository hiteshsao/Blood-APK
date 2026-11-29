package com.lifedrop;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lifedrop.directory.repository.DirectoryCategoryRepository;
import com.lifedrop.directory.repository.DirectoryListingRepository;
import com.lifedrop.entity.User;
import com.lifedrop.enums.Role;
import com.lifedrop.repository.UserRepository;
import com.lifedrop.service.LoginAttemptLimiter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasItem;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The real Raigarh directory is imported on startup and served by the directory API. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class DirectoryIntegrationTest {

    private static final String PWD = "Password@123";

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private DirectoryCategoryRepository categoryRepository;
    @Autowired private DirectoryListingRepository listingRepository;
    @Autowired private LoginAttemptLimiter limiter;

    private String userToken;
    private String adminToken;

    @BeforeEach
    void setUp() throws Exception {
        limiter.reset();
        userRepository.findByEmail("dir.user@test.in").ifPresent(userRepository::delete);
        userRepository.findByEmail("dir.admin@test.in").ifPresent(userRepository::delete);
        String enc = passwordEncoder.encode(PWD);
        userRepository.save(User.builder().name("Dir User").email("dir.user@test.in").phone("9811100001")
                .password(enc).role(Role.USER).active(true).build());
        userRepository.save(User.builder().name("Dir Admin").email("dir.admin@test.in").phone("9811100002")
                .password(enc).role(Role.ADMIN).active(true).build());
        userToken = login("dir.user@test.in");
        adminToken = login("dir.admin@test.in");
    }

    private String login(String email) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", PWD))))
                .andExpect(status().isOk()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).path("data").path("token").asText();
    }

    private long categoryId(int code) {
        return categoryRepository.findByCode(code).orElseThrow().getId();
    }

    @Test
    @DisplayName("Startup import: 110 categories and ~349 real Raigarh listings")
    void importLoadedRealData() {
        assertTrue(categoryRepository.count() >= 110);
        assertTrue(listingRepository.count() >= 340, "listings imported: " + listingRepository.count());
    }

    @Test
    @DisplayName("Categories are public with counts; listings need sign-in")
    void categoriesPublicListingsPrivate() throws Exception {
        mockMvc.perform(get("/api/directory/categories"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(greaterThanOrEqualTo(40)))
                .andExpect(jsonPath("$.data[*].name", hasItem("Electrician")))
                .andExpect(jsonPath("$.data[*].name", hasItem("School")));
        mockMvc.perform(get("/api/directory/listings")).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Search by category and by text")
    void search() throws Exception {
        MvcResult r = mockMvc.perform(get("/api/directory/listings").param("categoryId", String.valueOf(categoryId(143)))
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk()).andReturn();
        JsonNode data = objectMapper.readTree(r.getResponse().getContentAsString()).path("data");
        assertEquals(13, data.path("totalElements").asInt(), "plumbers in Raigarh");
        data.path("content").forEach(l -> assertEquals("Plumber", l.path("categoryName").asText()));

        mockMvc.perform(get("/api/directory/listings").param("q", "jindal hospital")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[*].name", hasItem("OP Jindal Hospital")));
    }

    @Test
    @DisplayName("Admin adds, validates, hides and shows listings; users cannot")
    void adminMaintenance() throws Exception {
        String body = objectMapper.writeValueAsString(Map.of("categoryId", categoryId(140), "name", "Test Electric Works",
                "address", "Kotra Road, Raigarh", "phones", "98271 00000"));
        mockMvc.perform(post("/api/admin/directory/listings").header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/admin/directory/listings").header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("categoryId", categoryId(140), "name", "Bad", "phones", "12345"))))
                .andExpect(status().isBadRequest());
        MvcResult created = mockMvc.perform(post("/api/admin/directory/listings").header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.phone").value("9827100000"))
                .andReturn();
        long id = objectMapper.readTree(created.getResponse().getContentAsString()).path("data").path("id").asLong();

        mockMvc.perform(put("/api/admin/directory/listings/" + id + "/hide").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/directory/listings").param("q", "Test Electric Works").header("Authorization", "Bearer " + userToken))
                .andExpect(jsonPath("$.data.totalElements").value(0));
        mockMvc.perform(put("/api/admin/directory/listings/" + id + "/show").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/directory/listings").param("q", "Test Electric Works").header("Authorization", "Bearer " + userToken))
                .andExpect(jsonPath("$.data.totalElements").value(1));
        listingRepository.deleteById(id);
    }
}

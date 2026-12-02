package com.lifedrop;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lifedrop.directory.entity.DirectoryListing;
import com.lifedrop.directory.repository.BusinessSubmissionRepository;
import com.lifedrop.directory.repository.DirectoryCategoryRepository;
import com.lifedrop.directory.repository.DirectoryListingRepository;
import com.lifedrop.entity.User;
import com.lifedrop.enums.Role;
import com.lifedrop.repository.NotificationRepository;
import com.lifedrop.repository.UserRepository;
import com.lifedrop.service.LoginAttemptLimiter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Launch your business: photos, approval queue, owner dashboard, claims and contact stats. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class BusinessIntegrationTest {

    private static final String PWD = "Password@123";
    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10, 0, 0, 0, 13, 'I', 'H', 'D', 'R'};

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private DirectoryCategoryRepository categoryRepository;
    @Autowired private DirectoryListingRepository listingRepository;
    @Autowired private BusinessSubmissionRepository submissionRepository;
    @Autowired private NotificationRepository notificationRepository;
    @Autowired private LoginAttemptLimiter limiter;

    private String ownerToken;
    private String otherToken;
    private String adminToken;
    private Long ownerId;

    @BeforeEach
    void setUp() throws Exception {
        limiter.reset();
        submissionRepository.deleteAll();
        for (String email : List.of("biz.owner@test.in", "biz.other@test.in", "biz.admin@test.in")) {
            userRepository.findByEmail(email).ifPresent(u -> {
                listingRepository.findFirstByOwnerId(u.getId()).ifPresent(l -> {
                    if ("owner".equals(l.getSource())) {
                        listingRepository.delete(l);
                    } else {
                        l.setOwnerId(null);
                        listingRepository.save(l);
                    }
                });
                notificationRepository.deleteAll(notificationRepository.findAll().stream()
                        .filter(n -> n.getUser().getId().equals(u.getId())).toList());
                userRepository.delete(u);
            });
        }
        String enc = passwordEncoder.encode(PWD);
        ownerId = userRepository.save(User.builder().name("Biz Owner").email("biz.owner@test.in").phone("9822200001")
                .password(enc).role(Role.USER).active(true).build()).getId();
        userRepository.save(User.builder().name("Biz Other").email("biz.other@test.in").phone("9822200002")
                .password(enc).role(Role.USER).active(true).build());
        userRepository.save(User.builder().name("Biz Admin").email("biz.admin@test.in").phone("9822200003")
                .password(enc).role(Role.ADMIN).active(true).build());
        ownerToken = login("biz.owner@test.in");
        otherToken = login("biz.other@test.in");
        adminToken = login("biz.admin@test.in");
    }

    private String login(String email) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", PWD))))
                .andExpect(status().isOk()).andReturn();
        return objectMapper.readTree(r.getResponse().getContentAsString()).path("data").path("token").asText();
    }

    private JsonNode data(MvcResult r) throws Exception {
        return objectMapper.readTree(r.getResponse().getContentAsString()).path("data");
    }

    private String upload(String token) throws Exception {
        MvcResult r = mockMvc.perform(multipart("/api/media")
                        .file(new MockMultipartFile("file", "shop.png", "image/png", PNG))
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isCreated()).andReturn();
        return data(r).path("id").asText();
    }

    private long electricianCategory() {
        return categoryRepository.findByCode(140).orElseGet(() -> categoryRepository.findAll().get(0)).getId();
    }

    private Map<String, Object> business(String name, String logo, List<String> photos) {
        Map<String, Object> b = new HashMap<>();
        b.put("categoryId", electricianCategory());
        b.put("name", name);
        b.put("mohalla", "kotra road");
        b.put("address", "Near SBI, Kotra Road, Raigarh");
        b.put("phones", "9822211111");
        b.put("whatsapp", "9822211111");
        b.put("description", "House wiring and repairs");
        b.put("hours", "9 AM - 8 PM");
        b.put("logoId", logo);
        b.put("photoIds", photos);
        return b;
    }

    private MvcResult submit(String token, Map<String, Object> body, int expected) throws Exception {
        return mockMvc.perform(post("/api/business").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body)))
                .andExpect(status().is(expected)).andReturn();
    }

    private JsonNode me(String token) throws Exception {
        return data(mockMvc.perform(get("/api/business/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andReturn());
    }

    private long searchCount(String q) throws Exception {
        return data(mockMvc.perform(get("/api/directory/listings").param("q", q).header("Authorization", "Bearer " + otherToken))
                .andExpect(status().isOk()).andReturn()).path("totalElements").asLong();
    }

    @Test
    @DisplayName("Photos: real images upload and are public by id; other files are refused")
    void mediaUpload() throws Exception {
        String id = upload(ownerToken);
        mockMvc.perform(get("/api/media/" + id)).andExpect(status().isOk())
                .andExpect(content().contentType("image/png"));
        mockMvc.perform(multipart("/api/media")
                        .file(new MockMultipartFile("file", "x.png", "image/png", "not an image".getBytes()))
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isBadRequest());
        mockMvc.perform(multipart("/api/media").file(new MockMultipartFile("file", "a.png", "image/png", PNG)))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/media/../../etc")).andExpect(status().is4xxClientError());
    }

    @Test
    @DisplayName("Areas list is public and has the Raigarh mohallas")
    void localities() throws Exception {
        JsonNode list = data(mockMvc.perform(get("/api/directory/localities")).andExpect(status().isOk()).andReturn());
        assertTrue(list.size() > 30);
    }

    @Test
    @DisplayName("New business: hidden and dashboard closed until the admin approves; then live with photos")
    void newBusinessNeedsApproval() throws Exception {
        String logo = upload(ownerToken);
        String photo = upload(ownerToken);
        submit(ownerToken, business("Sharma Electricals Test", logo, List.of(photo)), 201);

        JsonNode me = me(ownerToken);
        assertFalse(me.path("dashboardOpen").asBoolean());
        assertEquals("PENDING", me.path("latestSubmission").path("status").asText());
        assertEquals("Kotra Road", me.path("latestSubmission").path("details").path("mohalla").asText());
        assertEquals(0, searchCount("Sharma Electricals Test"));

        // Admin sees it with the owner's details; normal users cannot approve
        JsonNode queue = data(mockMvc.perform(get("/api/admin/business/submissions").param("status", "PENDING")
                .header("Authorization", "Bearer " + adminToken)).andExpect(status().isOk()).andReturn());
        assertEquals(1, queue.size());
        assertEquals("biz.owner@test.in", queue.get(0).path("owner").path("email").asText());
        long subId = queue.get(0).path("submission").path("id").asLong();
        mockMvc.perform(put("/api/admin/business/submissions/" + subId + "/approve").header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/admin/business/submissions/" + subId + "/approve").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
        me = me(ownerToken);
        assertTrue(me.path("dashboardOpen").asBoolean());
        assertTrue(me.path("listing").path("verified").asBoolean());
        assertEquals("/api/media/" + photo, me.path("listing").path("photoUrls").get(0).asText());
        assertEquals(1, searchCount("Sharma Electricals Test"));
        assertTrue(notificationRepository.findAll().stream()
                .anyMatch(n -> n.getUser().getId().equals(ownerId) && "BUSINESS_APPROVED".equals(n.getType())));

        // Approving twice is refused
        mockMvc.perform(put("/api/admin/business/submissions/" + subId + "/approve").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isConflict());
    }

    @Test
    @DisplayName("Owner's changes stay pending; the live listing keeps old details until approved")
    void editNeedsApproval() throws Exception {
        String logo = upload(ownerToken);
        String photo = upload(ownerToken);
        submit(ownerToken, business("Gupta Plumbing Test", logo, List.of(photo)), 201);
        long first = submissionRepository.findAll().get(0).getId();
        mockMvc.perform(put("/api/admin/business/submissions/" + first + "/approve").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        // Existing photos may be reused without uploading again
        submit(ownerToken, business("Gupta Plumbing & Sanitary Test", logo, List.of(photo)), 201);
        JsonNode me = me(ownerToken);
        assertEquals("EDIT", me.path("latestSubmission").path("type").asText());
        assertEquals("Gupta Plumbing Test", me.path("listing").path("name").asText());

        // Open/closed works straight away
        mockMvc.perform(put("/api/business/me/open").header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"open\":false}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.openNow").value(false));

        long edit = me.path("latestSubmission").path("id").asLong();
        mockMvc.perform(put("/api/admin/business/submissions/" + edit + "/reject").header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"reason\":\"\"}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(put("/api/admin/business/submissions/" + edit + "/reject").header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"reason\":\"Photo is blurry.\"}"))
                .andExpect(status().isOk());
        me = me(ownerToken);
        assertEquals("REJECTED", me.path("latestSubmission").path("status").asText());
        assertEquals("Photo is blurry.", me.path("latestSubmission").path("rejectReason").asText());
        assertTrue(me.path("dashboardOpen").asBoolean());
        assertEquals("Gupta Plumbing Test", me.path("listing").path("name").asText());
    }

    @Test
    @DisplayName("Photos must be the user's own uploads; required fields are checked")
    void validation() throws Exception {
        String othersPhoto = upload(otherToken);
        String mine = upload(ownerToken);
        submit(ownerToken, business("Stolen Photo Test", mine, List.of(othersPhoto)), 400);
        submit(ownerToken, business("No Photo Test", mine, List.of()), 400);
        Map<String, Object> noPhone = business("No Phone Test", mine, List.of(mine));
        noPhone.put("phones", "123");
        submit(ownerToken, noPhone, 400);
        Map<String, Object> noArea = business("No Area Test", mine, List.of(mine));
        noArea.put("mohalla", "");
        submit(ownerToken, noArea, 400);
    }

    @Test
    @DisplayName("Claim an imported listing; a second claim waits; approval makes the claimer the owner")
    void claimImportedListing() throws Exception {
        DirectoryListing imported = listingRepository.findAll().stream()
                .filter(l -> l.getOwnerId() == null && Boolean.TRUE.equals(l.getActive()) && !"owner".equals(l.getSource()))
                .findFirst().orElseThrow();
        String logo = upload(ownerToken);
        mockMvc.perform(post("/api/business/claim/" + imported.getId()).header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(business(imported.getName(), logo, List.of(logo)))))
                .andExpect(status().isCreated());
        String otherLogo = upload(otherToken);
        mockMvc.perform(post("/api/business/claim/" + imported.getId()).header("Authorization", "Bearer " + otherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(business(imported.getName(), otherLogo, List.of(otherLogo)))))
                .andExpect(status().isConflict());

        long subId = me(ownerToken).path("latestSubmission").path("id").asLong();
        mockMvc.perform(put("/api/admin/business/submissions/" + subId + "/approve").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
        DirectoryListing after = listingRepository.findById(imported.getId()).orElseThrow();
        assertEquals(ownerId, after.getOwnerId());
        assertTrue(after.getVerified());
        assertEquals("Kotra Road", after.getMohalla());
    }

    @Test
    @DisplayName("Views, calls, WhatsApp taps and shares show up in the owner's stats")
    void contactStats() throws Exception {
        String logo = upload(ownerToken);
        submit(ownerToken, business("Stats Shop Test", logo, List.of(logo)), 201);
        long subId = submissionRepository.findAll().get(0).getId();
        mockMvc.perform(put("/api/admin/business/submissions/" + subId + "/approve").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
        long listingId = me(ownerToken).path("listing").path("id").asLong();

        mockMvc.perform(get("/api/directory/listings/" + listingId).header("Authorization", "Bearer " + otherToken))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.claimed").value(true));
        mockMvc.perform(get("/api/directory/listings/" + listingId).header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk());
        for (String type : List.of("CALL", "CALL", "WHATSAPP", "SHARE")) {
            mockMvc.perform(post("/api/directory/listings/" + listingId + "/track").param("type", type)
                    .header("Authorization", "Bearer " + otherToken)).andExpect(status().isOk());
        }
        mockMvc.perform(post("/api/directory/listings/" + listingId + "/track").param("type", "VIEW")
                .header("Authorization", "Bearer " + otherToken)).andExpect(status().isBadRequest());

        JsonNode stats = me(ownerToken).path("stats");
        assertEquals(1, stats.path("views").asLong());
        assertEquals(2, stats.path("calls").asLong());
        assertEquals(1, stats.path("whatsapps").asLong());
        assertEquals(1, stats.path("shares").asLong());
    }
}

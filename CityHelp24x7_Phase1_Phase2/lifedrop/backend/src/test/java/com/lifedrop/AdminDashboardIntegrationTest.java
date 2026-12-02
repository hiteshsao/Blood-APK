package com.lifedrop;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lifedrop.admin.AdminActivityRepository;
import com.lifedrop.entity.BloodRequest;
import com.lifedrop.entity.User;
import com.lifedrop.enums.BloodGroup;
import com.lifedrop.enums.RequestStatus;
import com.lifedrop.enums.Role;
import com.lifedrop.enums.Urgency;
import com.lifedrop.repository.BloodRequestRepository;
import com.lifedrop.repository.NotificationRepository;
import com.lifedrop.repository.ReportRepository;
import com.lifedrop.repository.RequestResponseRepository;
import com.lifedrop.repository.UserRepository;
import com.lifedrop.security.JwtUtil;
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

import java.time.LocalDateTime;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Phase 4: charts data, live SOS, broadcast, activity log, CSV export. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AdminDashboardIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private BloodRequestRepository bloodRequestRepository;
    @Autowired private RequestResponseRepository requestResponseRepository;
    @Autowired private NotificationRepository notificationRepository;
    @Autowired private ReportRepository reportRepository;
    @Autowired private AdminActivityRepository activityRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtUtil jwtUtil;

    private String adminToken;
    private String userToken;
    private User donor;
    private User requester;

    @BeforeEach
    void setUp() {
        reportRepository.deleteAll();
        notificationRepository.deleteAll();
        requestResponseRepository.deleteAll();
        bloodRequestRepository.deleteAll();
        activityRepository.deleteAll();
        userRepository.deleteAll();

        String pwd = passwordEncoder.encode("Password@123");
        User admin = userRepository.save(User.builder().name("Dash Admin").email("dash.admin@test.in")
                .phone("9800000101").password(pwd).role(Role.ADMIN).active(true).build());
        requester = userRepository.save(User.builder().name("=HYPERLINK(\"x\")").email("dash.req@test.in")
                .phone("9800000102").password(pwd).role(Role.USER).active(true).build());
        donor = userRepository.save(User.builder().name("Dash Donor").email("dash.donor@test.in")
                .phone("9800000103").password(pwd).role(Role.USER).donorEnabled(true)
                .bloodGroup(BloodGroup.O_POSITIVE).age(30).active(true).build());
        adminToken = jwtUtil.generateToken(admin);
        userToken = jwtUtil.generateToken(requester);

        bloodRequestRepository.save(BloodRequest.builder().recipient(requester).patientName("Sunita")
                .bloodGroup(BloodGroup.O_POSITIVE).unitsNeeded(1).urgency(Urgency.URGENT)
                .mohalla("Chakradhar Nagar").hospital("Mission Hospital").city("Raigarh")
                .latitude(21.9).longitude(83.39).radiusKm(25.0).status(RequestStatus.PENDING)
                .requiredBy(LocalDateTime.now().plusHours(6)).build());
    }

    private JsonNode get200(String url) throws Exception {
        String body = mockMvc.perform(get(url).header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return objectMapper.readTree(body).path("data");
    }

    @Test
    @DisplayName("Only admins can open the dashboard APIs")
    void adminOnly() throws Exception {
        mockMvc.perform(get("/api/admin/insights").header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/export/users.csv").header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Insights: 30-day series, donors per blood group, busiest mohallas")
    void insights() throws Exception {
        JsonNode d = get200("/api/admin/insights?days=30");
        assertEquals(30, d.path("series").size());
        JsonNode today = d.path("series").get(29);
        assertEquals(3, today.path("users").asInt());
        assertEquals(1, today.path("requests").asInt());
        assertEquals(1, today.path("sos").asInt());
        JsonNode oPos = null;
        for (JsonNode g : d.path("byBloodGroup")) {
            if ("O+".equals(g.path("group").asText())) oPos = g;
        }
        assertNotNull(oPos);
        assertEquals(1, oPos.path("donors").asInt());
        assertEquals(1, oPos.path("openRequests").asInt());
        assertEquals("Chakradhar Nagar", d.path("topMohallas").get(0).path("name").asText());
    }

    @Test
    @DisplayName("Live SOS lists the open urgent request with requester contact")
    void liveSos() throws Exception {
        JsonNode rows = get200("/api/admin/sos/live");
        assertEquals(1, rows.size());
        assertEquals("O+", rows.get(0).path("bloodGroup").asText());
        assertEquals("Mission Hospital", rows.get(0).path("hospital").asText());
        assertEquals("9800000102", rows.get(0).path("requesterPhone").asText());
    }

    @Test
    @DisplayName("Broadcast to O+ donors reaches only them and is written to the activity log")
    void broadcastAndActivity() throws Exception {
        String body = objectMapper.writeValueAsString(Map.of(
                "title", "Blood camp Sunday", "body", "Camp at Town Hall, 9 am.", "audience", "GROUP", "bloodGroup", "O_POSITIVE"));
        mockMvc.perform(post("/api/admin/broadcast/preview").header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.people").value(1));
        assertEquals(0, activityRepository.count(), "a preview changes nothing, so it is not logged");
        activityRepository.deleteAll();

        mockMvc.perform(post("/api/admin/broadcast").header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.people").value(1));

        assertEquals(1, notificationRepository.findAll().stream()
                .filter(n -> "BROADCAST".equals(n.getType()) && n.getUser().getId().equals(donor.getId())).count());
        assertEquals(1, notificationRepository.findAll().stream().filter(n -> "BROADCAST".equals(n.getType())).count());

        mockMvc.perform(put("/api/admin/users/" + requester.getId() + "/block").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        JsonNode log = get200("/api/admin/activity").path("content");
        assertEquals(2, log.size());
        assertEquals("Blocked user #" + requester.getId(), log.get(0).path("action").asText());
        assertEquals("Sent a broadcast", log.get(1).path("action").asText());
        assertTrue(log.get(1).path("details").asText().contains("O+ donors: 1 people"));
        assertEquals("dash.admin@test.in", log.get(1).path("adminEmail").asText());
    }

    @Test
    @DisplayName("CSV export downloads and defuses formulas typed into names")
    void csvExport() throws Exception {
        var res = mockMvc.perform(get("/api/admin/export/users.csv").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("attachment")))
                .andReturn().getResponse();
        res.setCharacterEncoding("UTF-8");
        String csv = res.getContentAsString();
        assertTrue(csv.contains("\"Email\""));
        assertTrue(csv.contains("\"'=HYPERLINK(\"\"x\"\")\""), csv);

        String req = mockMvc.perform(get("/api/admin/export/requests.csv").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertTrue(req.contains("Mission Hospital"));
        mockMvc.perform(get("/api/admin/export/businesses.csv").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/admin/export/secrets.csv").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNotFound());
    }
}

package com.lifedrop;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lifedrop.entity.User;
import com.lifedrop.enums.BloodGroup;
import com.lifedrop.enums.Role;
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
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Phase 2: platelets, mohalla address, mandatory profile photo, contacts only after accept. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = "app.blood.require-photo=true")
class Phase2BloodIntegrationTest {

    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10, 0, 0, 0, 13, 'I', 'H', 'D', 'R'};
    private static final double LAT = 21.8974;
    private static final double LNG = 83.3950;

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private BloodRequestRepository bloodRequestRepository;
    @Autowired private RequestResponseRepository requestResponseRepository;
    @Autowired private NotificationRepository notificationRepository;
    @Autowired private ReportRepository reportRepository;
    @Autowired private JwtUtil jwtUtil;

    private User recipient;
    private User bloodDonor;
    private User plateletDonor;
    private String recipientToken;
    private String bloodDonorToken;
    private String plateletDonorToken;

    @BeforeEach
    void setUp() {
        reportRepository.deleteAll();
        notificationRepository.deleteAll();
        requestResponseRepository.deleteAll();
        bloodRequestRepository.deleteAll();
        userRepository.deleteAll();

        recipient = userRepository.save(User.builder().name("Neha Patel").email("p2.recipient@test.in")
                .password("x").phone("9800000001").role(Role.USER).city("Raigarh")
                .latitude(LAT).longitude(LNG).active(true).build());
        bloodDonor = donor("Ravi Sahu", "p2.blood@test.in", "9800000002", false);
        plateletDonor = donor("Sita Yadav", "p2.platelet@test.in", "9800000003", true);
        recipientToken = token(recipient);
        bloodDonorToken = token(bloodDonor);
        plateletDonorToken = token(plateletDonor);
    }

    private User donor(String name, String email, String phone, boolean platelets) {
        return userRepository.save(User.builder().name(name).email(email).password("x").phone(phone)
                .role(Role.USER).donorEnabled(true).bloodGroup(BloodGroup.O_POSITIVE).age(30)
                .city("Raigarh").latitude(LAT + 0.01).longitude(LNG + 0.01).available(true).active(true)
                .canDonatePlatelets(platelets).photoUrl("/api/media/" + "a".repeat(32)).build());
    }

    private String token(User u) {
        return jwtUtil.generateToken(u.getEmail(), u.getRole(), u.getId());
    }

    private JsonNode body(MvcResult r) throws Exception {
        return objectMapper.readTree(r.getResponse().getContentAsString());
    }

    private String uploadPhoto(String token) throws Exception {
        MvcResult r = mockMvc.perform(multipart("/api/media")
                        .file(new MockMultipartFile("file", "me.png", "image/png", PNG))
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isCreated()).andReturn();
        return body(r).path("data").path("url").asText();
    }

    private void setPhoto(String token, String url, int expected) throws Exception {
        mockMvc.perform(put("/api/users/me").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("photoUrl", url))))
                .andExpect(status().is(expected));
    }

    private Map<String, Object> request(String type) {
        Map<String, Object> m = new HashMap<>();
        m.put("patientName", "Kamla Devi");
        m.put("bloodGroup", "A+");
        m.put("unitsNeeded", 2);
        m.put("urgency", "NORMAL");
        m.put("requestType", type);
        m.put("latitude", LAT);
        m.put("longitude", LNG);
        m.put("mohalla", "Chakradhar Nagar");
        m.put("hospital", "Jindal Fortis Hospital");
        m.put("addressLine", "Ward 12, House 45, Gali no. 3");
        m.put("landmark", "Near Hanuman Mandir");
        return m;
    }

    private long create(Map<String, Object> req) throws Exception {
        MvcResult r = mockMvc.perform(post("/api/recipient/requests").header("Authorization", "Bearer " + recipientToken)
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated()).andReturn();
        return body(r).path("data").path("id").asLong();
    }

    private JsonNode feed(String token) throws Exception {
        return body(mockMvc.perform(get("/api/donor/requests").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andReturn()).path("data");
    }

    @Test
    @DisplayName("Requester without a profile photo is asked for one (code PHOTO_REQUIRED)")
    void requestNeedsPhoto() throws Exception {
        mockMvc.perform(post("/api/recipient/requests").header("Authorization", "Bearer " + recipientToken)
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(request("BLOOD"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.data.code").value("PHOTO_REQUIRED"));

        Map<String, Object> sos = Map.of("patientName", "Kamla Devi", "bloodGroup", "A+",
                "latitude", LAT, "longitude", LNG, "mohalla", "Chakradhar Nagar");
        mockMvc.perform(post("/api/recipient/sos").header("Authorization", "Bearer " + recipientToken)
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(sos)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.data.code").value("PHOTO_REQUIRED"));
    }

    @Test
    @DisplayName("Becoming a donor needs a photo; only your own uploaded photo is accepted")
    void donorNeedsOwnPhoto() throws Exception {
        Map<String, Object> donorProfile = Map.of("bloodGroup", "B+", "age", 25, "canDonatePlatelets", true);
        mockMvc.perform(put("/api/users/donor-profile").header("Authorization", "Bearer " + recipientToken)
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(donorProfile)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.data.code").value("PHOTO_REQUIRED"));

        String othersPhoto = uploadPhoto(bloodDonorToken);
        setPhoto(recipientToken, othersPhoto, 400);
        setPhoto(recipientToken, "https://evil.example/x.png", 400);

        String mine = uploadPhoto(recipientToken);
        setPhoto(recipientToken, mine, 200);

        mockMvc.perform(put("/api/users/donor-profile").header("Authorization", "Bearer " + recipientToken)
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(donorProfile)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.photoUrl").value(mine))
                .andExpect(jsonPath("$.data.canDonatePlatelets").value(true))
                .andExpect(jsonPath("$.data.donorEnabled").value(true));
    }

    @Test
    @DisplayName("Mohalla is required on a blood request")
    void mohallaRequired() throws Exception {
        setPhoto(recipientToken, uploadPhoto(recipientToken), 200);
        Map<String, Object> req = request("BLOOD");
        req.remove("mohalla");
        mockMvc.perform(post("/api/recipient/requests").header("Authorization", "Bearer " + recipientToken)
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Platelet requests reach only platelet donors; blood requests reach both")
    void plateletMatching() throws Exception {
        setPhoto(recipientToken, uploadPhoto(recipientToken), 200);

        long plateletId = create(request("PLATELETS"));
        assertEquals(0, feed(bloodDonorToken).size());
        JsonNode pf = feed(plateletDonorToken);
        assertEquals(1, pf.size());
        assertEquals(plateletId, pf.get(0).path("requestId").asLong());
        assertEquals("PLATELETS", pf.get(0).path("requestType").asText());
        assertEquals("Chakradhar Nagar", pf.get(0).path("mohalla").asText());
        assertEquals("Jindal Fortis Hospital", pf.get(0).path("hospital").asText());
        assertTrue(pf.get(0).path("addressLine").isMissingNode() || pf.get(0).path("addressLine").isNull());

        long bloodId = create(request("BLOOD"));
        assertEquals(1, feed(bloodDonorToken).size());
        assertEquals(bloodId, feed(bloodDonorToken).get(0).path("requestId").asLong());
        assertEquals(2, feed(plateletDonorToken).size());
    }

    @Test
    @DisplayName("Phone, photo, house address and GPS are shown only after accept; platelet completion sets platelet date")
    void contactsAfterAccept() throws Exception {
        String recipientPhoto = uploadPhoto(recipientToken);
        setPhoto(recipientToken, recipientPhoto, 200);
        long id = create(request("PLATELETS"));

        JsonNode before = body(mockMvc.perform(get("/api/donor/requests/" + id)
                .header("Authorization", "Bearer " + plateletDonorToken)).andExpect(status().isOk()).andReturn()).path("data");
        assertTrue(before.path("recipientPhone").isNull() || before.path("recipientPhone").isMissingNode());
        assertTrue(before.path("addressLine").isNull() || before.path("addressLine").isMissingNode());
        assertTrue(before.path("latitude").isNull() || before.path("latitude").isMissingNode());
        assertTrue(before.path("recipientPhotoUrl").isNull() || before.path("recipientPhotoUrl").isMissingNode());
        assertEquals("Jindal Fortis Hospital", before.path("hospital").asText());

        mockMvc.perform(post("/api/donor/requests/" + id + "/accept").header("Authorization", "Bearer " + plateletDonorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.recipientPhone").value("9800000001"))
                .andExpect(jsonPath("$.data.addressLine").value("Ward 12, House 45, Gali no. 3"))
                .andExpect(jsonPath("$.data.recipientPhotoUrl").value(recipientPhoto));

        JsonNode after = body(mockMvc.perform(get("/api/donor/requests/" + id)
                .header("Authorization", "Bearer " + plateletDonorToken)).andExpect(status().isOk()).andReturn()).path("data");
        assertEquals("9800000001", after.path("recipientPhone").asText());
        assertEquals("Near Hanuman Mandir", after.path("landmark").asText());
        assertEquals(LAT, after.path("latitude").asDouble(), 0.0001);

        mockMvc.perform(get("/api/recipient/requests/" + id).header("Authorization", "Bearer " + recipientToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.acceptedDonor.phone").value("9800000003"))
                .andExpect(jsonPath("$.data.acceptedDonor.photoUrl").value(plateletDonor.getPhotoUrl()))
                .andExpect(jsonPath("$.data.requestType").value("PLATELETS"));

        mockMvc.perform(post("/api/recipient/requests/" + id + "/complete").header("Authorization", "Bearer " + recipientToken))
                .andExpect(status().isOk());
        User d = userRepository.findById(plateletDonor.getId()).orElseThrow();
        assertEquals(LocalDate.now(), d.getLastPlateletDate());
        assertNull(d.getLastDonatedDate());
    }

    @Test
    @DisplayName("Donor without a photo cannot accept until they add one")
    void acceptNeedsPhoto() throws Exception {
        setPhoto(recipientToken, uploadPhoto(recipientToken), 200);
        long id = create(request("BLOOD"));
        bloodDonor.setPhotoUrl(null);
        userRepository.save(bloodDonor);
        mockMvc.perform(post("/api/donor/requests/" + id + "/accept").header("Authorization", "Bearer " + bloodDonorToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.data.code").value("PHOTO_REQUIRED"));
    }
}

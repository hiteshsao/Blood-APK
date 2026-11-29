package com.lifedrop;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lifedrop.entity.City;
import com.lifedrop.entity.EmailOtp;
import com.lifedrop.entity.User;
import com.lifedrop.enums.BloodGroup;
import com.lifedrop.enums.Role;
import com.lifedrop.repository.BloodRequestRepository;
import com.lifedrop.repository.CityRepository;
import com.lifedrop.repository.EmailOtpRepository;
import com.lifedrop.repository.NotificationRepository;
import com.lifedrop.repository.ReportRepository;
import com.lifedrop.repository.RequestResponseRepository;
import com.lifedrop.repository.UserRepository;
import com.lifedrop.scheduler.DonorReminderScheduler;
import com.lifedrop.service.LoginAttemptLimiter;
import com.lifedrop.service.OtpService;
import com.lifedrop.services.entity.Booking;
import com.lifedrop.services.entity.ServiceCategory;
import com.lifedrop.services.entity.ServiceProvider;
import com.lifedrop.services.enums.BookingStatus;
import com.lifedrop.services.enums.VerificationStatus;
import com.lifedrop.services.repository.BookingMessageRepository;
import com.lifedrop.services.repository.BookingRepository;
import com.lifedrop.services.repository.ServiceCategoryRepository;
import com.lifedrop.services.repository.ServiceProviderRepository;
import com.lifedrop.services.repository.ServiceReportRepository;
import com.lifedrop.services.repository.ServiceReviewRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Map;

import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Login lockout, password reset/change, session revocation, admin console, booking chat and donor reminders. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SecurityAndAdminIntegrationTest {

    private static final String PWD = "Password@123";

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private UserRepository userRepository;
    @Autowired private CityRepository cityRepository;
    @Autowired private EmailOtpRepository emailOtpRepository;
    @Autowired private NotificationRepository notificationRepository;
    @Autowired private ReportRepository reportRepository;
    @Autowired private RequestResponseRepository requestResponseRepository;
    @Autowired private BloodRequestRepository bloodRequestRepository;
    @Autowired private ServiceCategoryRepository categoryRepository;
    @Autowired private ServiceProviderRepository providerRepository;
    @Autowired private BookingRepository bookingRepository;
    @Autowired private BookingMessageRepository messageRepository;
    @Autowired private ServiceReviewRepository reviewRepository;
    @Autowired private ServiceReportRepository serviceReportRepository;
    @Autowired private LoginAttemptLimiter loginAttemptLimiter;
    @Autowired private OtpService otpService;
    @Autowired private DonorReminderScheduler donorReminderScheduler;
    @Value("${app.otp.pepper}") private String pepper;

    private User alice;
    private User bob;
    private User admin;

    @BeforeEach
    void setUp() {
        loginAttemptLimiter.reset();
        messageRepository.deleteAll();
        reviewRepository.deleteAll();
        serviceReportRepository.deleteAll();
        bookingRepository.deleteAll();
        providerRepository.deleteAll();
        reportRepository.deleteAll();
        notificationRepository.deleteAll();
        requestResponseRepository.deleteAll();
        bloodRequestRepository.deleteAll();
        emailOtpRepository.deleteAll();
        userRepository.deleteAll();

        String encoded = passwordEncoder.encode(PWD);
        alice = userRepository.save(user("Alice", "alice@sec.test", "9811111111", Role.USER, encoded));
        bob = userRepository.save(user("Bob", "bob@sec.test", "9822222222", Role.USER, encoded));
        admin = userRepository.save(user("Admin", "admin@sec.test", "9833333333", Role.ADMIN, encoded));
    }

    private static User user(String name, String email, String phone, Role role, String encoded) {
        return User.builder().name(name).email(email).password(encoded).phone(phone).role(role).active(true).build();
    }

    private ResultActions loginCall(String email, String password) throws Exception {
        return mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email, "password", password))));
    }

    private String login(String email, String password) throws Exception {
        MvcResult r = loginCall(email, password).andExpect(status().isOk()).andReturn();
        return token(r);
    }

    private String token(MvcResult r) throws Exception {
        return objectMapper.readTree(r.getResponse().getContentAsString()).get("data").get("token").asText();
    }

    private ResultActions me(String token) throws Exception {
        return mockMvc.perform(get("/api/users/me").header("Authorization", "Bearer " + token));
    }

    private String json(Object o) throws Exception {
        return objectMapper.writeValueAsString(o);
    }

    // ------------------------------------------------------------------ login lockout

    @Test
    @DisplayName("5 wrong passwords lock the account (429) even for the right password; other accounts unaffected")
    void lockoutAfterFiveFailures() throws Exception {
        for (int i = 0; i < 5; i++) {
            loginCall("alice@sec.test", "wrong-password").andExpect(status().isUnauthorized());
        }
        loginCall("alice@sec.test", PWD).andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("locked")));
        loginCall("bob@sec.test", PWD).andExpect(status().isOk());
    }

    @Test
    @DisplayName("A successful login clears earlier failures")
    void successResetsFailures() throws Exception {
        for (int i = 0; i < 4; i++) {
            loginCall("alice@sec.test", "wrong-password").andExpect(status().isUnauthorized());
        }
        loginCall("alice@sec.test", PWD).andExpect(status().isOk());
        for (int i = 0; i < 4; i++) {
            loginCall("alice@sec.test", "wrong-password").andExpect(status().isUnauthorized());
        }
        loginCall("alice@sec.test", PWD).andExpect(status().isOk());
    }

    // ------------------------------------------------------------------ forgot / reset password

    private void storeOtp(String email, String code) {
        Instant now = Instant.now();
        emailOtpRepository.save(EmailOtp.builder().email(email).otpHash(otpService.hashOtp(code, pepper))
                .createdAt(now).expiresAt(now.plus(5, ChronoUnit.MINUTES)).attempts(0).consumed(false).build());
    }

    @Test
    @DisplayName("Forgot password: generic reply, reset with code logs in, old password and old tokens stop working")
    void forgotAndResetPassword() throws Exception {
        String oldToken = login("alice@sec.test", PWD);

        mockMvc.perform(post("/api/auth/password/forgot").contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", "nobody@sec.test"))))
                .andExpect(status().isOk());

        storeOtp("alice@sec.test", "424242");
        mockMvc.perform(post("/api/auth/password/reset").contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", "alice@sec.test", "otp", "111111", "newPassword", "NewPass@456"))))
                .andExpect(status().isUnauthorized());
        MvcResult ok = mockMvc.perform(post("/api/auth/password/reset").contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", "alice@sec.test", "otp", "424242", "newPassword", "NewPass@456"))))
                .andExpect(status().isOk()).andReturn();

        me(token(ok)).andExpect(status().isOk());
        me(oldToken).andExpect(status().isUnauthorized());
        loginCall("alice@sec.test", PWD).andExpect(status().isUnauthorized());
        loginCall("alice@sec.test", "NewPass@456").andExpect(status().isOk());

        // The code is single use.
        mockMvc.perform(post("/api/auth/password/reset").contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", "alice@sec.test", "otp", "424242", "newPassword", "Other@7890"))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Reset rejects a too-short password")
    void resetValidatesPassword() throws Exception {
        storeOtp("alice@sec.test", "424242");
        mockMvc.perform(post("/api/auth/password/reset").contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", "alice@sec.test", "otp", "424242", "newPassword", "short"))))
                .andExpect(status().isBadRequest());
    }

    // ------------------------------------------------------------------ change password / logout all

    @Test
    @DisplayName("Change password needs the current one and signs out other devices")
    void changePassword() throws Exception {
        String phone = login("alice@sec.test", PWD);
        String laptop = login("alice@sec.test", PWD);

        mockMvc.perform(put("/api/users/me/password").header("Authorization", "Bearer " + phone)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("currentPassword", "nope-nope", "newPassword", "NewPass@456"))))
                .andExpect(status().isBadRequest());

        MvcResult r = mockMvc.perform(put("/api/users/me/password").header("Authorization", "Bearer " + phone)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("currentPassword", PWD, "newPassword", "NewPass@456"))))
                .andExpect(status().isOk()).andReturn();

        me(token(r)).andExpect(status().isOk());
        me(laptop).andExpect(status().isUnauthorized());
        me(phone).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Logout from all devices revokes every token")
    void logoutAll() throws Exception {
        String a = login("alice@sec.test", PWD);
        String b = login("alice@sec.test", PWD);
        mockMvc.perform(post("/api/users/me/logout-all").header("Authorization", "Bearer " + a))
                .andExpect(status().isOk());
        me(a).andExpect(status().isUnauthorized());
        me(b).andExpect(status().isUnauthorized());
        me(login("alice@sec.test", PWD)).andExpect(status().isOk());
    }

    // ------------------------------------------------------------------ admin console

    @Test
    @DisplayName("Admin API is admin-only; overview, search, block and unblock work")
    void adminConsole() throws Exception {
        String userToken = login("alice@sec.test", PWD);
        String adminToken = login("admin@sec.test", PWD);
        String bobToken = login("bob@sec.test", PWD);

        mockMvc.perform(get("/api/admin/overview").header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/overview").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.users").value(3));
        mockMvc.perform(get("/api/admin/users").param("q", "bob").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content", hasSize(1)))
                .andExpect(jsonPath("$.data.content[0].email").value("bob@sec.test"));

        mockMvc.perform(put("/api/admin/users/" + admin.getId() + "/block").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest());
        mockMvc.perform(put("/api/admin/users/" + bob.getId() + "/block").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.active").value(false));
        me(bobToken).andExpect(status().isUnauthorized());
        loginCall("bob@sec.test", PWD).andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/admin/users/" + bob.getId() + "/unblock").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
        loginCall("bob@sec.test", PWD).andExpect(status().isOk());

        mockMvc.perform(get("/api/admin/blood-requests").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/admin/reports").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Deleting an account revokes its tokens")
    void deleteAccountRevokesTokens() throws Exception {
        String t = login("alice@sec.test", PWD);
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete("/api/users/me")
                        .header("Authorization", "Bearer " + t))
                .andExpect(status().isOk());
        me(t).andExpect(status().isUnauthorized());
        loginCall("alice@sec.test", PWD).andExpect(status().isUnauthorized());
    }

    // ------------------------------------------------------------------ booking chat

    private Booking booking(BookingStatus status) {
        City city = cityRepository.findAll().stream().findFirst().orElseThrow();
        ServiceCategory cat = categoryRepository.findAll().stream().findFirst()
                .orElseGet(() -> categoryRepository.save(ServiceCategory.builder().name("Electrician").icon("flash-outline").build()));
        ServiceProvider p = providerRepository.save(ServiceProvider.builder().userId(bob.getId()).categoryId(cat.getId())
                .displayName("Bob Electric").cityId(city.getId()).address("1 Lane").phone("9822222222")
                .verificationStatus(VerificationStatus.VERIFIED).available(true).build());
        return bookingRepository.save(Booking.builder().providerId(p.getId()).customerId(alice.getId()).status(status)
                .scheduledAt(LocalDateTime.now().plusDays(1)).description("Fan repair").customerAddress("2 Road").build());
    }

    @Test
    @DisplayName("Chat: only the two parties, only after accept; the other side is notified")
    void bookingChat() throws Exception {
        Booking b = booking(BookingStatus.ACCEPTED);
        String aliceT = login("alice@sec.test", PWD);
        String bobT = login("bob@sec.test", PWD);
        String adminT = login("admin@sec.test", PWD);
        String url = "/api/services/bookings/" + b.getId() + "/messages";

        mockMvc.perform(post(url).header("Authorization", "Bearer " + aliceT).contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("text", "Please come at 10"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.mine").value(true));
        mockMvc.perform(post(url).header("Authorization", "Bearer " + aliceT).contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("text", "   "))))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get(url).header("Authorization", "Bearer " + bobT))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].mine").value(false))
                .andExpect(jsonPath("$.data[0].text").value("Please come at 10"));
        mockMvc.perform(get(url).header("Authorization", "Bearer " + adminT))
                .andExpect(status().isForbidden());
        assertTrue(notificationRepository.findAll().stream()
                .anyMatch(n -> "BOOKING_MESSAGE".equals(n.getType()) && n.getUser().getId().equals(bob.getId())));
    }

    @Test
    @DisplayName("Chat is closed while the booking is still pending")
    void chatClosedWhilePending() throws Exception {
        Booking b = booking(BookingStatus.PENDING);
        String aliceT = login("alice@sec.test", PWD);
        mockMvc.perform(post("/api/services/bookings/" + b.getId() + "/messages")
                        .header("Authorization", "Bearer " + aliceT).contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("text", "hello"))))
                .andExpect(status().isBadRequest());
    }

    // ------------------------------------------------------------------ donor reminder

    @Test
    @DisplayName("Donors who donated exactly 90 days ago get one 'donate again' reminder")
    void donorReminder() {
        LocalDate today = LocalDate.of(2026, 11, 28);
        alice.setDonorEnabled(true);
        alice.setBloodGroup(BloodGroup.O_POSITIVE);
        alice.setLastDonatedDate(today.minusDays(90));
        userRepository.save(alice);
        bob.setDonorEnabled(true);
        bob.setLastDonatedDate(today.minusDays(30));
        userRepository.save(bob);

        assertEquals(1, donorReminderScheduler.remindFor(today));
        assertTrue(notificationRepository.findAll().stream()
                .anyMatch(n -> "DONOR_ELIGIBLE".equals(n.getType()) && n.getUser().getId().equals(alice.getId())));
    }
}

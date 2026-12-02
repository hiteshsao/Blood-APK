package com.lifedrop;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lifedrop.entity.User;
import com.lifedrop.repository.EmailOtpRepository;
import com.lifedrop.repository.UserRepository;
import com.lifedrop.service.mail.OtpMailSender;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Sign-up needs the emailed code before the app opens. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = "app.auth.require-email-verification=true")
class SignupVerificationIntegrationTest {

    private static final String EMAIL = "new.person@lifedrop.test";
    private static final String PASSWORD = "Password@123";

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private EmailOtpRepository emailOtpRepository;

    @MockBean private OtpMailSender otpMailSender;

    @BeforeEach
    void clean() {
        emailOtpRepository.deleteAll();
        userRepository.findByEmail(EMAIL).ifPresent(userRepository::delete);
    }

    private String registerBody(String name) throws Exception {
        return objectMapper.writeValueAsString(Map.of(
                "name", name,
                "email", EMAIL,
                "password", PASSWORD,
                "phone", "9800001111"));
    }

    private String sentCode() {
        ArgumentCaptor<String> code = ArgumentCaptor.forClass(String.class);
        verify(otpMailSender, atLeastOnce()).sendOtpEmail(eq(EMAIL), code.capture());
        return code.getValue();
    }

    private String login() throws Exception {
        return objectMapper.writeValueAsString(Map.of("email", EMAIL, "password", PASSWORD));
    }

    @Test
    @DisplayName("Register sends a code and gives no token; the right code logs in and marks the email verified")
    void registerThenVerify() throws Exception {
        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(registerBody("New Person")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.verificationRequired").value(true))
                .andExpect(jsonPath("$.data.email").value(EMAIL))
                .andExpect(jsonPath("$.data.token").doesNotExist());

        assertFalse(userRepository.findByEmail(EMAIL).orElseThrow().isEmailVerified());

        // Password login is blocked until the email is confirmed
        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(login()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.data.code").value("EMAIL_NOT_VERIFIED"))
                .andExpect(jsonPath("$.data.email").value(EMAIL));

        // Wrong code fails
        mockMvc.perform(post("/api/auth/otp/verify").contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", EMAIL, "otp", "000000".equals(sentCode()) ? "111111" : "000000"))))
                .andExpect(status().isUnauthorized());

        MvcResult ok = mockMvc.perform(post("/api/auth/otp/verify").contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", EMAIL, "otp", sentCode()))))
                .andExpect(status().isOk())
                .andReturn();
        String token = objectMapper.readTree(ok.getResponse().getContentAsString()).path("data").path("token").asText();
        assertFalse(token.isBlank());

        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
        assertTrue(userRepository.findByEmail(EMAIL).orElseThrow().isEmailVerified());

        // Now password login works
        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(login()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.token").exists());
    }

    @Test
    @DisplayName("An unconfirmed sign-up can be redone by the email owner; a confirmed one cannot")
    void unverifiedEmailCanSignUpAgain() throws Exception {
        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(registerBody("Someone Else")))
                .andExpect(status().isCreated());
        clearInvocations(otpMailSender);
        emailOtpRepository.deleteAll(); // skip the resend cooldown

        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(registerBody("Real Owner")))
                .andExpect(status().isCreated());
        User user = userRepository.findByEmail(EMAIL).orElseThrow();
        assertEquals("Real Owner", user.getName());
        assertEquals(1, userRepository.findAll().stream().filter(u -> EMAIL.equals(u.getEmail())).count());

        mockMvc.perform(post("/api/auth/otp/verify").contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", EMAIL, "otp", sentCode()))))
                .andExpect(status().isOk());

        JsonNode again = objectMapper.readTree(mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON).content(registerBody("Third Try")))
                .andExpect(status().isBadRequest())
                .andReturn().getResponse().getContentAsString());
        assertTrue(again.path("message").asText().contains("already registered"));
    }
}

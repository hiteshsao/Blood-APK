package com.lifedrop.service.mail;

import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

/**
 * Sends OTP emails through Brevo's transactional email HTTPS API (free tier: 300 emails/day).
 * Used instead of SMTP because Render's free web services block outbound SMTP ports (25, 465, 587).
 * The sender address must be a verified sender in the Brevo account.
 */
@Slf4j
public class BrevoOtpMailSender implements OtpMailSender {

    public static final String DEFAULT_BASE_URL = "https://api.brevo.com";

    private final RestClient restClient;
    private final String apiKey;
    private final String fromAddress;
    private final String fromName;

    public BrevoOtpMailSender(RestClient.Builder builder, String baseUrl, String apiKey, String fromAddress, String fromName) {
        this.restClient = builder.baseUrl(baseUrl == null || baseUrl.isBlank() ? DEFAULT_BASE_URL : baseUrl).build();
        this.apiKey = apiKey;
        this.fromAddress = fromAddress;
        this.fromName = fromName == null || fromName.isBlank() ? "MyCityZone" : fromName;
    }

    @Override
    public void sendOtpEmail(String toEmail, String otpCode) {
        try {
            Map<String, Object> body = Map.of(
                    "sender", Map.of("name", fromName, "email", fromAddress),
                    "to", List.of(Map.of("email", toEmail)),
                    "subject", "Your MyCityZone code: " + otpCode,
                    "textContent", MailTexts.text(otpCode),
                    "htmlContent", MailTexts.html(otpCode)
            );
            restClient.post()
                    .uri("/v3/smtp/email")
                    .header("api-key", apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .toBodilessEntity();
            log.info("Sent MyCityZone OTP email to {} via Brevo", toEmail);
        } catch (Exception e) {
            // Never log the code or the API key
            log.error("Failed to send OTP email to {} via Brevo: {}", toEmail, e.getMessage());
        }
    }
}

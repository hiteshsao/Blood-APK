package com.lifedrop.service.mail;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

/** The Brevo sender posts the right request to Brevo's transactional email API and never throws. */
class BrevoOtpMailSenderTest {

    private static final String URL = "https://api.brevo.test";

    @Test
    void postsTransactionalEmailWithKeySenderRecipientAndCode() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo(URL + "/v3/smtp/email"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("api-key", "test-key-123"))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.sender.email").value("sender@example.com"))
                .andExpect(jsonPath("$.sender.name").value("MyCityZone"))
                .andExpect(jsonPath("$.to[0].email").value("user@example.com"))
                .andExpect(jsonPath("$.subject").value("Your MyCityZone code: 482913"))
                .andExpect(jsonPath("$.htmlContent").value(org.hamcrest.Matchers.containsString("482913")))
                .andExpect(jsonPath("$.textContent").value(org.hamcrest.Matchers.containsString("482913")))
                .andRespond(withSuccess("{\"messageId\":\"<abc@brevo>\"}", MediaType.APPLICATION_JSON));

        new BrevoOtpMailSender(builder, URL, "test-key-123", "sender@example.com", "MyCityZone")
                .sendOtpEmail("user@example.com", "482913");
        server.verify();
    }

    @Test
    void brevoErrorIsLoggedNotThrown() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo(URL + "/v3/smtp/email")).andRespond(withStatus(HttpStatus.UNAUTHORIZED));

        BrevoOtpMailSender sender = new BrevoOtpMailSender(builder, URL, "bad-key", "sender@example.com", null);
        assertDoesNotThrow(() -> sender.sendOtpEmail("user@example.com", "111111"));
        server.verify();
    }
}

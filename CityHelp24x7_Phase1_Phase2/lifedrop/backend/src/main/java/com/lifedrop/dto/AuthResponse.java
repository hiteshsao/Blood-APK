package com.lifedrop.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Authentication response returning JWT bearer token and user summary.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AuthResponse {

    private String token;
    private UserSummary user;

    /** True after sign-up: no token yet, the app must ask for the emailed code. */
    private boolean verificationRequired;

    /** Email the code was sent to (only with verificationRequired). */
    private String email;

    public UserSummary getUserSummary() {
        return user;
    }
}

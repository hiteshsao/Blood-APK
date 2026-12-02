package com.lifedrop.exception;

/**
 * Password was right but the email is not confirmed yet. The API answers 403 with
 * data.code = "EMAIL_NOT_VERIFIED" and data.email, and a fresh code is emailed,
 * so the apps can open the code screen straight away.
 */
public class EmailNotVerifiedException extends RuntimeException {

    public static final String CODE = "EMAIL_NOT_VERIFIED";

    private final String email;

    public EmailNotVerifiedException(String email) {
        super("Please verify your email. We have sent a 6-digit code to " + email + ".");
        this.email = email;
    }

    public String getEmail() {
        return email;
    }
}

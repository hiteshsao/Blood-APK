package com.lifedrop.service.mail;

/** Shared wording for the one-time code email (used for email login and for password reset). */
final class MailTexts {

    private MailTexts() {
    }

    static String text(String code) {
        return "Your MyCityZone code is " + code + ".\n\n"
                + "Use it to sign in or to reset your password. It expires in 5 minutes.\n"
                + "If you did not ask for this code, you can ignore this email.\n\n"
                + "MyCityZone, Raigarh";
    }

    static String html(String code) {
        return "<div style=\"font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:24px;color:#0f172a\">"
                + "<h2 style=\"color:#b91c1c;margin:0 0 12px\">MyCityZone</h2>"
                + "<p>Your one-time code is:</p>"
                + "<p style=\"font-size:32px;font-weight:bold;letter-spacing:8px;margin:12px 0;color:#003131\">" + code + "</p>"
                + "<p>Use it to sign in or to reset your password. It expires in <b>5 minutes</b>.</p>"
                + "<p style=\"color:#64748b;font-size:13px\">If you did not ask for this code, you can ignore this email.</p>"
                + "<p style=\"color:#64748b;font-size:13px\">MyCityZone, Raigarh</p></div>";
    }
}

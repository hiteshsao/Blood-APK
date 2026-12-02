package com.lifedrop.enums;

/**
 * What the patient needs: whole BLOOD or PLATELETS (apheresis).
 * Platelet requests only reach donors who said they can give platelets.
 */
public enum RequestType {
    BLOOD,
    PLATELETS;

    public String label() {
        return this == PLATELETS ? "platelets" : "blood";
    }
}

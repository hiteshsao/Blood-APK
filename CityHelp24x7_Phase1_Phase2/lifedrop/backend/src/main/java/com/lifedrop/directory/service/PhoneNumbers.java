package com.lifedrop.directory.service;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/** Extracts dialable Indian numbers from free text: 10-digit mobiles (6-9...) and 0-prefixed landlines. */
public final class PhoneNumbers {

    private PhoneNumbers() {
    }

    public static List<String> extract(String raw) {
        Set<String> out = new LinkedHashSet<>();
        if (raw == null) {
            return new ArrayList<>();
        }
        for (String part : raw.split("[,/;]")) {
            String d = part.replaceAll("\\D", "");
            if (d.startsWith("91") && d.length() == 12) {
                d = d.substring(2);
            }
            if (d.matches("[6-9]\\d{9}") || d.matches("0\\d{9,10}")) {
                out.add(d);
            }
        }
        return new ArrayList<>(out);
    }
}

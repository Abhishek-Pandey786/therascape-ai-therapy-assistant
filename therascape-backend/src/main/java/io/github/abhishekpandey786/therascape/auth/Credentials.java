package io.github.abhishekpandey786.therascape.auth;

import java.nio.charset.StandardCharsets;
import java.util.Locale;

final class Credentials {

    private Credentials() {
    }

    /** One spelling per address, so "A@x.com " and "a@x.com" are the same account. */
    static String normalizeEmail(String email) {
        return email == null ? null : email.strip().toLowerCase(Locale.ROOT);
    }

    /** BCrypt only reads the first 72 bytes of a password. */
    static boolean fitsBcrypt(String password) {
        return password == null || password.getBytes(StandardCharsets.UTF_8).length <= 72;
    }
}

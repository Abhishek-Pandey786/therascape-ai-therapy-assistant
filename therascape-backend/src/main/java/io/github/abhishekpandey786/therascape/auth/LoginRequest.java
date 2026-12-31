package io.github.abhishekpandey786.therascape.auth;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(
        @NotBlank @Size(max = 254) String email,
        @NotBlank @Size(max = 72) String password) {

    public LoginRequest {
        email = Credentials.normalizeEmail(email);
    }

    @AssertTrue(message = "password is too long")
    public boolean isPasswordWithinByteLimit() {
        return Credentials.fitsBcrypt(password);
    }

    @Override
    public String toString() {
        return "LoginRequest[hidden]";
    }
}

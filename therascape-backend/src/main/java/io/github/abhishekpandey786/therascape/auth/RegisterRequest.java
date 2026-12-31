package io.github.abhishekpandey786.therascape.auth;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank @Email @Size(max = 254) String email,
        @NotNull @Size(min = 8, max = 72) String password,
        @NotBlank @Size(max = 100) String fullName) {

    public RegisterRequest {
        email = Credentials.normalizeEmail(email);
        fullName = fullName == null ? null : fullName.strip();
    }

    @AssertTrue(message = "password is too long")
    public boolean isPasswordWithinByteLimit() {
        return Credentials.fitsBcrypt(password);
    }

    @Override
    public String toString() {
        return "RegisterRequest[hidden]";
    }
}

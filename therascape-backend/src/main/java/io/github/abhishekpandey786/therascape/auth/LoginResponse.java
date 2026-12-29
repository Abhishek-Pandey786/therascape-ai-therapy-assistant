package io.github.abhishekpandey786.therascape.auth;

public record LoginResponse(String token, long expiresInSeconds, UserView user) {
}

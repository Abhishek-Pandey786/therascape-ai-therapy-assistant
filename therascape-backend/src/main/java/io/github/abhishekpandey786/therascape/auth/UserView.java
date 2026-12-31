package io.github.abhishekpandey786.therascape.auth;

import io.github.abhishekpandey786.therascape.user.User;

/** What the outside world may see of a user. Never the password hash. */
public record UserView(String id, String email, String fullName) {

    static UserView of(User user) {
        return new UserView(user.id(), user.email(), user.fullName());
    }
}

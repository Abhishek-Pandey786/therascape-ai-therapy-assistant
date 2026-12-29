package io.github.abhishekpandey786.therascape.auth;

import io.github.abhishekpandey786.therascape.user.User;
import io.github.abhishekpandey786.therascape.user.UserRepository;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final TokenService tokens;
    // Compared against when the email is unknown, so both failures take as long
    private final String unusedHash;

    AuthController(UserRepository users, PasswordEncoder passwords, TokenService tokens) {
        this.users = users;
        this.passwords = passwords;
        this.tokens = tokens;
        this.unusedHash = passwords.encode(UUID.randomUUID().toString());
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    UserView register(@Valid @RequestBody RegisterRequest request) {
        try {
            // The unique index decides, so two simultaneous requests cannot both succeed
            return UserView.of(users.insert(new User(null, request.email(),
                    passwords.encode(request.password()), request.fullName(), Instant.now())));
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "That email is already registered");
        }
    }

    @PostMapping("/login")
    LoginResponse login(@Valid @RequestBody LoginRequest request) {
        User user = users.findByEmail(request.email()).orElse(null);
        String hash = user == null ? unusedHash : user.passwordHash();
        if (!passwords.matches(request.password(), hash) || user == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Wrong email or password");
        }
        return new LoginResponse(tokens.issue(user.id()), tokens.expiresInSeconds(), UserView.of(user));
    }
}

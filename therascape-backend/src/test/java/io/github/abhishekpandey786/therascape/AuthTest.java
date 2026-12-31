package io.github.abhishekpandey786.therascape;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import io.github.abhishekpandey786.therascape.config.SecurityConfig;
import io.github.abhishekpandey786.therascape.user.User;
import io.github.abhishekpandey786.therascape.user.UserRepository;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

class AuthTest extends IntegrationTest {

    // An unmapped path: 401 means the token was refused, 404 means it was accepted
    private static final String PROTECTED = "/api/no-such-thing";
    private static final String PASSWORD = "correct-horse-1";

    @Autowired
    MockMvc mvc;
    @Autowired
    UserRepository users;
    @Autowired
    JwtDecoder decoder;

    @BeforeEach
    void emptyDatabase() {
        users.deleteAll();
    }

    private ResultActions send(String path, String json) throws Exception {
        return mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private ResultActions register(String email, String password, String name) throws Exception {
        return send("/api/auth/register",
                "{\"email\":\"%s\",\"password\":\"%s\",\"fullName\":\"%s\"}".formatted(email, password, name));
    }

    private ResultActions login(String email, String password) throws Exception {
        return send("/api/auth/login", "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password));
    }

    private ResultActions callWith(String token) throws Exception {
        return mvc.perform(get(PROTECTED).header("Authorization", "Bearer " + token));
    }

    private static String sign(String secret, String issuer, Instant expiresAt) {
        SecretKeySpec key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        JwtClaimsSet claims = JwtClaimsSet.builder().issuer(issuer).subject("someone")
                .issuedAt(expiresAt.minusSeconds(3600)).expiresAt(expiresAt).build();
        return NimbusJwtEncoder.withSecretKey(key).algorithm(MacAlgorithm.HS256).build()
                .encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
    }

    @Test
    void registerStoresAHashAndNeverReturnsIt() throws Exception {
        register("Sam@Example.com", PASSWORD, "Sam")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("sam@example.com"))
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        User saved = users.findByEmail("sam@example.com").orElseThrow();
        assertThat(saved.passwordHash()).startsWith("$2").doesNotContain(PASSWORD);
    }

    @Test
    void anEmailCanOnlyBeRegisteredOnce() throws Exception {
        register("sam@example.com", PASSWORD, "Sam").andExpect(status().isCreated());
        register(" SAM@example.com", PASSWORD, "Other").andExpect(status().isConflict());
    }

    @Test
    void sameNameBeforeTheAtSignIsADifferentAccount() throws Exception {
        register("sam@a.com", PASSWORD, "Sam A").andExpect(status().isCreated());
        register("sam@b.com", PASSWORD, "Sam B").andExpect(status().isCreated());
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "{}",
            "not json",
            "{\"email\":\"nope\",\"password\":\"long-enough-1\",\"fullName\":\"A\"}",
            "{\"email\":\"a@b.com\",\"password\":\"short\",\"fullName\":\"A\"}",
            "{\"email\":\"a@b.com\",\"password\":\"long-enough-1\",\"fullName\":\"  \"}",
    })
    void badRegistrationsAreRejected(String body) throws Exception {
        send("/api/auth/register", body).andExpect(status().isBadRequest());
        assertThat(users.count()).isZero();
    }

    @Test
    void aPasswordOverSeventyTwoBytesIsRejected() throws Exception {
        register("a@b.com", "é".repeat(40), "A").andExpect(status().isBadRequest());
        login("a@b.com", "é".repeat(40)).andExpect(status().isBadRequest());
    }

    @Test
    void loginReturnsATokenForThatUser() throws Exception {
        register("sam@example.com", PASSWORD, "Sam");

        String body = login("SAM@example.com", PASSWORD)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.fullName").value("Sam"))
                .andReturn().getResponse().getContentAsString();
        String token = JsonPath.read(body, "$.token");

        assertThat(decoder.decode(token).getSubject())
                .isEqualTo(users.findByEmail("sam@example.com").orElseThrow().id());
        callWith(token).andExpect(status().isNotFound());
    }

    @Test
    void wrongPasswordAndUnknownEmailLookTheSame() throws Exception {
        register("sam@example.com", PASSWORD, "Sam");

        String wrong = login("sam@example.com", "not-the-password").andExpect(status().isUnauthorized())
                .andReturn().getResponse().getContentAsString();
        String unknown = login("nobody@example.com", PASSWORD).andExpect(status().isUnauthorized())
                .andReturn().getResponse().getContentAsString();

        assertThat(wrong).isEqualTo(unknown);
    }

    @Test
    void missingBrokenExpiredAndForeignTokensAreRefused() throws Exception {
        Instant later = Instant.now().plusSeconds(600);
        mvc.perform(get(PROTECTED)).andExpect(status().isUnauthorized());
        callWith("not-a-token").andExpect(status().isUnauthorized());
        callWith(sign(TEST_SECRET, SecurityConfig.ISSUER, Instant.now().minusSeconds(600)))
                .andExpect(status().isUnauthorized());
        callWith(sign("a-different-secret-of-at-least-32-chars", SecurityConfig.ISSUER, later))
                .andExpect(status().isUnauthorized());
        callWith(sign(TEST_SECRET, "someone-else", later)).andExpect(status().isUnauthorized());
        // The same helper with the right values is accepted, so the refusals above mean something
        callWith(sign(TEST_SECRET, SecurityConfig.ISSUER, later)).andExpect(status().isNotFound());
    }

    @Test
    void otherWebsitesCannotCallTheBackend() throws Exception {
        mvc.perform(options("/api/auth/login")
                        .header("Origin", "https://elsewhere.example")
                        .header("Access-Control-Request-Method", "POST"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/auth/login")
                        .header("Origin", "https://elsewhere.example")
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
    }
}

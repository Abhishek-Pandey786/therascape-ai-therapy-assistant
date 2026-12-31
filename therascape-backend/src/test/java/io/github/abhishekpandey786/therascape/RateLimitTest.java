package io.github.abhishekpandey786.therascape;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.abhishekpandey786.therascape.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

class RateLimitTest extends IntegrationTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    UserRepository users;

    @BeforeEach
    void emptyDatabase() {
        users.deleteAll();
    }

    private ResultActions send(String path, String email, String password) throws Exception {
        return mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"password\":\"%s\",\"fullName\":\"A\"}".formatted(email, password)));
    }

    private ResultActions login(String email, String password) throws Exception {
        return send("/api/auth/login", email, password);
    }

    // Each test uses its own email: the counts live as long as the application does

    @Test
    void theSixthAttemptIsBlockedEvenWithTheRightPassword() throws Exception {
        send("/api/auth/register", "locked@example.com", "right-password").andExpect(status().isCreated());
        for (int i = 0; i < 5; i++) {
            login("locked@example.com", "wrong-password").andExpect(status().isUnauthorized());
        }

        login("LOCKED@example.com", "right-password")
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"));
        login("someone-else@example.com", "wrong-password").andExpect(status().isUnauthorized());
    }

    @Test
    void aSuccessfulLoginClearsTheCount() throws Exception {
        send("/api/auth/register", "cleared@example.com", "right-password").andExpect(status().isCreated());
        for (int round = 0; round < 2; round++) {
            for (int i = 0; i < 4; i++) {
                login("cleared@example.com", "wrong-password").andExpect(status().isUnauthorized());
            }
            login("cleared@example.com", "right-password").andExpect(status().isOk());
        }
    }
}

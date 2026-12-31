package io.github.abhishekpandey786.therascape;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import org.bson.Document;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

class MoodTest extends IntegrationTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    MongoTemplate mongo;

    private String alice;
    private String bob;

    @BeforeEach
    void twoUsers() throws Exception {
        mongo.remove(new org.springframework.data.mongodb.core.query.Query(), "users");
        mongo.remove(new org.springframework.data.mongodb.core.query.Query(), "mood_entries");
        alice = signUp("alice-mood@example.com");
        bob = signUp("bob-mood@example.com");
    }

    private String signUp(String email) throws Exception {
        String body = "{\"email\":\"%s\",\"password\":\"made-up-pass-1\",\"fullName\":\"A\"}".formatted(email);
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated());
        return JsonPath.read(mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(body)).andReturn().getResponse().getContentAsString(), "$.token");
    }

    private ResultActions save(String token, String json) throws Exception {
        return mvc.perform(post("/api/moods").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private ResultActions history(String token, String query) throws Exception {
        return mvc.perform(get("/api/moods" + query).header("Authorization", "Bearer " + token));
    }

    @Test
    void historyIsNewestFirstAndLimited() throws Exception {
        save(alice, "{\"mood\":\"sad\",\"source\":\"chat\"}").andExpect(status().isCreated());
        Thread.sleep(5);
        save(alice, "{\"mood\":\"happy\",\"intensity\":8,\"source\":\"check_in\"}").andExpect(status().isCreated());

        history(alice, "").andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].mood").value("happy"))
                .andExpect(jsonPath("$[0].intensity").value(8))
                .andExpect(jsonPath("$[1].mood").value("sad"))
                .andExpect(jsonPath("$[0].userId").doesNotExist());
        history(alice, "?limit=1").andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void usersSeeOnlyTheirOwnMoodsWhateverTheySend() throws Exception {
        String aliceId = JsonPath.read(mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"alice-mood@example.com\",\"password\":\"made-up-pass-1\"}"))
                .andReturn().getResponse().getContentAsString(), "$.user.id");
        save(alice, "{\"mood\":\"sad\",\"source\":\"chat\"}").andExpect(status().isCreated());

        history(bob, "").andExpect(jsonPath("$.length()").value(0));
        history(bob, "?userId=" + aliceId).andExpect(jsonPath("$.length()").value(0));
        // Bob claiming to be Alice in the body still writes to Bob's own history
        save(bob, "{\"mood\":\"angry\",\"source\":\"chat\",\"userId\":\"%s\"}".formatted(aliceId))
                .andExpect(status().isCreated());
        history(alice, "").andExpect(jsonPath("$.length()").value(1));
        history(bob, "").andExpect(jsonPath("$[0].mood").value("angry"));
    }

    @Test
    void messageTextIsNeverStored() throws Exception {
        save(alice, "{\"mood\":\"sad\",\"source\":\"chat\",\"text\":\"private words\",\"originalText\":\"x\"}")
                .andExpect(status().isCreated());

        Document stored = mongo.findAll(Document.class, "mood_entries").getFirst();
        assertThat(stored.keySet()).containsExactlyInAnyOrder("_id", "userId", "mood", "source", "createdAt", "_class");
        assertThat(stored.toJson()).doesNotContain("private words");
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "{}",
            "{\"mood\":\"ecstatic\",\"source\":\"chat\"}",
            "{\"mood\":\"sad\"}",
            "{\"mood\":\"sad\",\"source\":\"elsewhere\"}",
            "{\"mood\":\"sad\",\"source\":\"chat\",\"intensity\":0}",
            "{\"mood\":\"sad\",\"source\":\"chat\",\"intensity\":11}",
    })
    void badEntriesAreRejected(String body) throws Exception {
        save(alice, body).andExpect(status().isBadRequest());
        history(alice, "").andExpect(jsonPath("$.length()").value(0));
    }

    @ParameterizedTest
    @ValueSource(strings = {"?limit=0", "?limit=101", "?limit=abc"})
    void badLimitsAreRejected(String query) throws Exception {
        history(alice, query).andExpect(status().isBadRequest());
    }

    @Test
    void aTokenIsRequired() throws Exception {
        mvc.perform(get("/api/moods")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/moods").contentType(MediaType.APPLICATION_JSON)
                .content("{\"mood\":\"sad\",\"source\":\"chat\"}")).andExpect(status().isUnauthorized());
    }
}

package io.github.abhishekpandey786.therascape;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.testcontainers.mongodb.MongoDBContainer;

/** Base class: the whole application against a real MongoDB in Docker. */
@SpringBootTest(properties = "app.jwt.secret=" + IntegrationTest.TEST_SECRET)
@AutoConfigureMockMvc
public abstract class IntegrationTest {

    public static final String TEST_SECRET = "test-only-value-that-is-long-enough-for-hs256";

    // One container shared by all test classes; Testcontainers removes it afterwards
    @ServiceConnection
    static final MongoDBContainer MONGO = new MongoDBContainer("mongo:8.0-noble");

    static {
        MONGO.start();
    }
}

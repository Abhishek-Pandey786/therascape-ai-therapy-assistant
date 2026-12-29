package io.github.abhishekpandey786.therascape.config;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** Token settings. The application refuses to start without a long enough secret. */
@ConfigurationProperties("app.jwt")
public record JwtProperties(String secret, @DefaultValue("8h") Duration expiry) {

    public JwtProperties {
        // The message must never include the value: startup errors are logged
        if (secret == null || secret.length() < 32) {
            throw new IllegalStateException("JWT_SECRET must be set and at least 32 characters long");
        }
    }

    @Override
    public String toString() {
        return "JwtProperties[expiry=" + expiry + "]";
    }
}

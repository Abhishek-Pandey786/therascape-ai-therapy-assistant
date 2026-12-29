package io.github.abhishekpandey786.therascape;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.abhishekpandey786.therascape.config.JwtProperties;
import java.time.Duration;
import org.junit.jupiter.api.Test;

class StartupTest extends IntegrationTest {

    @Test
    void startsWithAValidSecret() {
    }

    @Test
    void refusesAMissingOrShortSecretWithoutRepeatingIt() {
        assertThatThrownBy(() -> new JwtProperties("", Duration.ofHours(1)))
                .hasMessageContaining("JWT_SECRET");
        assertThatThrownBy(() -> new JwtProperties("short-value", Duration.ofHours(1)))
                .hasMessageContaining("JWT_SECRET")
                .satisfies(error -> assertThat(error.getMessage()).doesNotContain("short-value"));
    }
}

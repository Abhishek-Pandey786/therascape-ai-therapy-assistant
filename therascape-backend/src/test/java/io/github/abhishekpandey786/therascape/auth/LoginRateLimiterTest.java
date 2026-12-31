package io.github.abhishekpandey786.therascape.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class LoginRateLimiterTest {

    private static final class MovableClock extends Clock {
        Instant now = Instant.parse("2026-01-01T00:00:00Z");

        @Override
        public Instant instant() {
            return now;
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }
    }

    private final MovableClock clock = new MovableClock();
    private final LoginRateLimiter limiter = new LoginRateLimiter(clock);

    @Test
    void allowsAgainAfterFifteenMinutes() {
        for (int i = 0; i < 5; i++) {
            assertThat(limiter.tryAcquire("a@b.com")).isZero();
        }
        clock.now = clock.now.plus(Duration.ofMinutes(10));
        assertThat(limiter.tryAcquire("a@b.com")).isEqualTo(Duration.ofMinutes(5));

        clock.now = clock.now.plus(Duration.ofMinutes(5));
        assertThat(limiter.tryAcquire("a@b.com")).isZero();
    }

    @Test
    void parallelGuessesStillGetOnlyFive() throws Exception {
        try (var threads = Executors.newFixedThreadPool(16)) {
            var results = threads.invokeAll(IntStream.range(0, 200)
                    .<java.util.concurrent.Callable<Duration>>mapToObj(i -> () -> limiter.tryAcquire("a@b.com"))
                    .toList());
            long allowed = results.stream().filter(result -> result.resultNow().isZero()).count();
            assertThat(allowed).isEqualTo(5);
        }
    }
}

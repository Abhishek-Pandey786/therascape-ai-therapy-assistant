package io.github.abhishekpandey786.therascape.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

/**
 * At most five wrong passwords per email in 15 minutes. Counted per email, not per
 * IP address, because every request arrives from the Flask server. Kept in memory,
 * so a restart clears it and it does not work across several copies of the backend.
 */
@Component
class LoginRateLimiter {

    static final int MAX_ATTEMPTS = 5;
    static final Duration WINDOW = Duration.ofMinutes(15);
    private static final int CLEANUP_SIZE = 10_000;

    private record Attempts(int count, Instant windowEnds) {
    }

    private final Map<String, Attempts> byEmail = new ConcurrentHashMap<>();
    private final Clock clock;

    @Autowired
    LoginRateLimiter() {
        this(Clock.systemUTC());
    }

    LoginRateLimiter(Clock clock) {
        this.clock = clock;
    }

    /**
     * Counts an attempt before the password is checked, so parallel guesses cannot
     * slip past. Returns zero if allowed, otherwise how long to wait.
     */
    Duration tryAcquire(String email) {
        Instant now = clock.instant();
        if (byEmail.size() >= CLEANUP_SIZE) {
            byEmail.values().removeIf(attempts -> !now.isBefore(attempts.windowEnds()));
        }
        // compute() runs atomically for one key
        Attempts updated = byEmail.compute(email, (key, old) ->
                old == null || !now.isBefore(old.windowEnds())
                        ? new Attempts(1, now.plus(WINDOW))
                        : new Attempts(Math.min(old.count() + 1, MAX_ATTEMPTS + 1), old.windowEnds()));
        return updated.count() > MAX_ATTEMPTS ? Duration.between(now, updated.windowEnds()) : Duration.ZERO;
    }

    /** A correct password clears the count. */
    void reset(String email) {
        byEmail.remove(email);
    }
}

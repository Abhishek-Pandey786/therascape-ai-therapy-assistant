package io.github.abhishekpandey786.therascape.mood;

import java.time.Instant;

public record MoodView(String id, String mood, Integer intensity, String source, Instant createdAt) {

    static MoodView of(MoodEntry entry) {
        return new MoodView(entry.id(), entry.mood(), entry.intensity(), entry.source(), entry.createdAt());
    }
}

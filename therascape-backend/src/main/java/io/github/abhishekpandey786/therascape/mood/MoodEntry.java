package io.github.abhishekpandey786.therascape.mood;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

/** One mood label. There is deliberately no field for what the user wrote. */
@Document("mood_entries")
@CompoundIndex(def = "{'userId': 1, 'createdAt': -1}")
public record MoodEntry(
        @Id String id,
        String userId,
        String mood,
        Integer intensity,
        String source,
        Instant createdAt) {
}

package io.github.abhishekpandey786.therascape.mood;

import java.util.List;
import org.springframework.data.domain.Limit;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface MoodEntryRepository extends MongoRepository<MoodEntry, String> {

    List<MoodEntry> findByUserIdOrderByCreatedAtDesc(String userId, Limit limit);
}

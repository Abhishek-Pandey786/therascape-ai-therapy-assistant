package io.github.abhishekpandey786.therascape.mood;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.time.Instant;
import java.util.List;
import org.springframework.data.domain.Limit;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * "Own data only": the user id always comes from the signed token (its subject).
 * No path, query parameter or body field can name another user.
 */
@RestController
@RequestMapping("/api/moods")
public class MoodController {

    private final MoodEntryRepository moods;

    MoodController(MoodEntryRepository moods) {
        this.moods = moods;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    MoodView save(@AuthenticationPrincipal Jwt token, @Valid @RequestBody MoodRequest request) {
        return MoodView.of(moods.insert(new MoodEntry(null, token.getSubject(), request.mood(),
                request.intensity(), request.source(), Instant.now())));
    }

    @GetMapping
    List<MoodView> history(@AuthenticationPrincipal Jwt token,
            @RequestParam(defaultValue = "30") @Min(1) @Max(100) int limit) {
        return moods.findByUserIdOrderByCreatedAtDesc(token.getSubject(), Limit.of(limit))
                .stream().map(MoodView::of).toList();
    }
}

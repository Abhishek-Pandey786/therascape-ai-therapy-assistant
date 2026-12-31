package io.github.abhishekpandey786.therascape.mood;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record MoodRequest(
        @NotNull @Pattern(regexp = "happy|sad|anxious|angry|stressed|depressed|neutral|frustrated|lonely|overwhelmed")
        String mood,
        @Min(1) @Max(10) Integer intensity,
        @NotNull @Pattern(regexp = "chat|check_in") String source) {
}

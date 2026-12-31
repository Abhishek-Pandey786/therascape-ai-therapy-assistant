"""Offline checks on the fixed video list. They cannot tell whether a link still works."""
from app.models.videos import VIDEOS, videos_for


def test_every_entry_is_short_and_consistent():
    entries = [video for videos in VIDEOS.values() for video in videos]

    assert len({video['id'] for video in entries}) == len(entries)
    for video in entries:
        assert video['videoUrl'].endswith('v=' + video['id'])
        assert f"/vi/{video['id']}/" in video['thumbnailUrl']
        assert 0 < video['duration'] <= 12
        assert video['title'] and video['description']
        assert 'averageRating' not in video


def test_a_mood_without_its_own_videos_gets_the_anxiety_ones():
    assert videos_for('Angry') == VIDEOS['anxious']
    assert videos_for('Sad') == VIDEOS['sad']

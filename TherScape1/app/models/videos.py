"""The fixed list of videos the chat can suggest.

Titles and channels are copied from YouTube and lengths are rounded to minutes
(checked December 2026). Recheck them if you change a link.
"""


def _video(youtube_id, mood, technique, minutes, title, description):
    return {
        'id': youtube_id,
        'title': title,
        'description': description,
        'videoUrl': f'https://www.youtube.com/watch?v={youtube_id}',
        'thumbnailUrl': f'https://img.youtube.com/vi/{youtube_id}/maxresdefault.jpg',
        'duration': minutes,
        'primaryMoodCategory': mood,
        'therapyTechnique': technique,
    }


VIDEOS = {
    'anxious': [
        _video('YRPh_GaiL8s', 'anxious', 'breathing_exercises', 6,
               'How To Perform the 4-7-8 Breathing Exercise | Andrew Weil, M.D.',
               'Dr Andrew Weil shows the 4-7-8 breathing exercise.'),
        _video('y7u5-YBgmQ4', 'anxious', 'breathing_exercises', 4,
               '3 Minutes to Calm Your Mind: An SOS Breathing Practice for Stress & Burnout',
               'A guided breathing meditation from Headspace for stress and worried thoughts.'),
        _video('9GURt2pvdAg', 'anxious', 'progressive_muscle_relaxation', 9,
               'Progressive Muscle Relaxation - Audio Only',
               'An audio exercise from Every Mind Matters to notice tension and relax.'),
    ],
    'stressed': [
        _video('wE292vsJcBY', 'stressed', 'mindfulness_meditation', 5,
               'De-stress in 5 Minutes: A Free Mind and Body Meditation with Elisha Mudly',
               'Deep breathing and visualisation from Headspace to ease tension in the body.'),
        _video('tJlcnyji9FY', 'stressed', 'coping_skills', 5,
               'Take Control of Stress',
               'Every Mind Matters on small ways to feel more in control when stressed.'),
    ],
    'sad': [
        _video('US2-73u6oQM', 'sad', 'mindfulness_meditation', 12,
               '10 Minute Meditation for Working with Sadness | Headspace Courses',
               'A Headspace meditation that introduces "noting" and a gentle body scan.'),
    ],
}


def videos_for(emotion):
    """Up to three videos for a mood; the anxiety ones if the mood has none."""
    return VIDEOS.get(emotion.lower(), VIDEOS['anxious'])[:3]

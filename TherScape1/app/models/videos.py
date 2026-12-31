"""The fixed list of videos the chat can suggest."""

VIDEOS = {
    'anxious': [
        {
            'id': 'mock_1',
            'title': '5-Minute Anxiety Relief Breathing',
            'description': 'Quick breathing exercise to calm your mind and reduce anxiety symptoms instantly.',
            'videoUrl': 'https://www.youtube.com/watch?v=YRPh_GaiL8s',
            'thumbnailUrl': 'https://img.youtube.com/vi/YRPh_GaiL8s/maxresdefault.jpg',
            'duration': 5,
            'primaryMoodCategory': 'anxious',
            'therapyTechnique': 'breathing_exercises',
            'contentType': 'meditation',
            'difficultyLevel': 'beginner',
            'crisisSafe': True,
            'averageRating': 4.8,
            'interactiveFeatures': ['breathing guide', 'progress tracker'],
            'tags': ['quick', 'beginner', 'crisis safe']
        },
        {
            'id': 'mock_2',
            'title': 'Forest Meditation for Anxiety',
            'description': 'Guided meditation in a peaceful forest setting to help reduce anxiety and stress.',
            'videoUrl': 'https://www.youtube.com/watch?v=inpok4MKVLM',
            'thumbnailUrl': 'https://img.youtube.com/vi/inpok4MKVLM/maxresdefault.jpg',
            'duration': 15,
            'primaryMoodCategory': 'anxious',
            'therapyTechnique': 'mindfulness_meditation',
            'contentType': 'meditation',
            'difficultyLevel': 'beginner',
            'crisisSafe': True,
            'averageRating': 4.6,
            'interactiveFeatures': ['nature sounds', 'guided meditation'],
            'tags': ['nature', 'mindfulness', 'medium']
        },
        {
            'id': 'mock_3',
            'title': 'Progressive Muscle Relaxation',
            'description': 'Step-by-step muscle relaxation technique to release physical tension and anxiety.',
            'videoUrl': 'https://www.youtube.com/watch?v=86HUcX8ZtAk',
            'thumbnailUrl': 'https://img.youtube.com/vi/86HUcX8ZtAk/maxresdefault.jpg',
            'duration': 20,
            'primaryMoodCategory': 'anxious',
            'therapyTechnique': 'progressive_muscle_relaxation',
            'contentType': 'therapy',
            'difficultyLevel': 'intermediate',
            'crisisSafe': True,
            'averageRating': 4.7,
            'interactiveFeatures': ['muscle tension guide', 'relaxation tracker'],
            'tags': ['progressive', 'muscle relaxation', 'medium']
        }
    ],
    'stressed': [
        {
            'id': 'mock_4',
            'title': 'Beach Stress Relief Meditation',
            'description': 'Calming beach visualization to wash away stress and tension.',
            'videoUrl': 'https://www.youtube.com/watch?v=lFcSrYw-ARY',
            'thumbnailUrl': 'https://img.youtube.com/vi/lFcSrYw-ARY/maxresdefault.jpg',
            'duration': 10,
            'primaryMoodCategory': 'stressed',
            'therapyTechnique': 'guided_imagery',
            'contentType': 'meditation',
            'difficultyLevel': 'beginner',
            'crisisSafe': True,
            'averageRating': 4.5,
            'interactiveFeatures': ['ocean sounds', 'visualization guide'],
            'tags': ['beach', 'stress relief', 'short']
        },
        {
            'id': 'mock_5',
            'title': 'Quick Stress-Busting Exercises',
            'description': 'Simple physical exercises to quickly release stress and boost energy.',
            'videoUrl': 'https://www.youtube.com/watch?v=1ZYbU82GVz4',
            'thumbnailUrl': 'https://img.youtube.com/vi/1ZYbU82GVz4/maxresdefault.jpg',
            'duration': 8,
            'primaryMoodCategory': 'stressed',
            'therapyTechnique': 'physical_activity',
            'contentType': 'exercise',
            'difficultyLevel': 'beginner',
            'crisisSafe': True,
            'averageRating': 4.4,
            'interactiveFeatures': ['exercise tracker', 'energy boost'],
            'tags': ['exercise', 'quick', 'energy']
        }
    ],
    'sad': [
        {
            'id': 'mock_6',
            'title': 'Uplifting Mindfulness Practice',
            'description': 'Gentle mindfulness practice designed to lift your spirits and bring inner peace.',
            'videoUrl': 'https://www.youtube.com/watch?v=ZToicYcHIOU',
            'thumbnailUrl': 'https://img.youtube.com/vi/ZToicYcHIOU/maxresdefault.jpg',
            'duration': 12,
            'primaryMoodCategory': 'sad',
            'therapyTechnique': 'mindfulness_meditation',
            'contentType': 'meditation',
            'difficultyLevel': 'beginner',
            'crisisSafe': True,
            'averageRating': 4.6,
            'interactiveFeatures': ['mood tracking', 'gentle guidance'],
            'tags': ['uplifting', 'mindfulness', 'gentle']
        }
    ]
}

def videos_for(emotion):
    """Up to three videos for a mood; the anxiety ones if the mood has none."""
    return VIDEOS.get(emotion.lower(), VIDEOS['anxious'])[:3]

// The videos Flask attaches to some replies, from the fixed list in
// app/models/videos.py, and the player for them.
import { useEffect, useState } from 'react'
import { Modal } from './Modal'
import { videoOpened } from './videoOpen'

export type Video = {
  id: string // the YouTube id
  title: string
  description: string
  thumbnailUrl: string
  duration: number // minutes
  primaryMoodCategory: string
  therapyTechnique: string
}

/** 'breathing_exercises' as 'Breathing Exercises'. */
const words = (value: string) =>
  value.split('_').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')

function Thumbnail({ url }: { url: string }) {
  const [failed, setFailed] = useState(false)
  return (
    <span className="video-card__picture">
      {!failed && <img src={url} alt="" width="96" height="54" onError={() => setFailed(true)} />}
      <span className="video-card__play" aria-hidden="true">▶</span>
    </span>
  )
}

export function VideoCards({ videos, label, onPlay }: { videos: Video[]; label: string; onPlay: (video: Video) => void }) {
  return (
    <ul className="videos" aria-label={label}>
      {videos.map((video) => (
        <li key={video.id}>
          <button type="button" className="video-card" onClick={() => onPlay(video)}>
            <Thumbnail url={video.thumbnailUrl} />
            <span className="video-card__text">
              <span className="video-card__title">{video.title}</span>
              <span className="video-card__about">{video.description}</span>
              <span className="video-card__meta">{video.duration} min · {words(video.therapyTechnique)}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Closing removes the frame, which is what stops the video. */
export function VideoPlayer({ video, onClose }: { video: Video; onClose: () => void }) {
  useEffect(videoOpened, [])
  return (
    <Modal onDismiss={onClose} className="player" aria-labelledby="player-title"
      // A click on the dimmed page around the player
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}>
      <div className="player__box">
        <div className="player__head">
          <h2 id="player-title">{video.title}</h2>
          <button type="button" onClick={onClose}>Close</button>
        </div>
        <iframe title={video.title} src={`https://www.youtube.com/embed/${encodeURIComponent(video.id)}?rel=0&modestbranding=1`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin" />
        <p>{video.description}</p>
        <p className="player__tags">
          <span>{words(video.primaryMoodCategory)}</span> <span>{words(video.therapyTechnique)}</span>
        </p>
      </div>
    </Modal>
  )
}

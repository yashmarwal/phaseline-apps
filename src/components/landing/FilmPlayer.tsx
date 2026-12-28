"use client";
import { useRef, useState } from "react";

/** The film with a play button in the middle of the picture. The browser's own controls appear once it starts. */
export default function FilmPlayer({ src, poster, width, height }: { src: string; poster: string; width: number; height: number }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  const [showPlay, setShowPlay] = useState(true);
  return (
    <div className="lp-player">
      <video
        ref={ref}
        controls={started}
        playsInline
        preload="none"
        poster={poster}
        width={width}
        height={height}
        onPlay={() => setShowPlay(false)}
        onEnded={() => setShowPlay(true)}
      >
        <source src={src} type="video/mp4" />
        Your browser cannot play this video. The same steps are written out below.
      </video>
      {showPlay && (
        <button
          type="button"
          className="lp-play"
          aria-label="Play the walk-through"
          onClick={() => {
            setStarted(true);
            ref.current?.play().catch(() => setShowPlay(true));
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" /></svg>
        </button>
      )}
    </div>
  );
}

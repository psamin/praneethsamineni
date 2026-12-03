// A muted, looping clip that behaves like a GIF on every device.
// iOS Safari only plays a video inline (instead of opening its full-screen
// player) if `muted` and `playsinline` exist as HTML *attributes* before the
// video loads; frameworks set them as properties, which iOS ignores. So the
// attributes are written by hand, and playback starts only once the clip is
// on screen. When autoplay is refused (iOS Low Power Mode) or reduced motion
// is on, a play button shows instead, since a tap is always allowed to play.
import { useEffect, useRef, useState } from "react";

export default function InlineVideo({ src, poster, label }: { src: string; poster: string; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [tap, setTap] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    for (const a of ["muted", "playsinline", "webkit-playsinline", "disablepictureinpicture", "disableremoteplayback"]) {
      v.setAttribute(a, "");
    }
    v.loop = true;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setTap(true);
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        if (!v.src) v.src = src;
        v.play().catch(() => setTap(true));
      } else {
        v.pause();
      }
    });
    io.observe(v);
    return () => io.disconnect();
  }, [src]);

  const start = () => {
    const v = ref.current!;
    if (!v.src) v.src = src;
    v.play().then(() => setTap(false));
  };

  return (
    <div className="inline-video">
      <video ref={ref} poster={poster} aria-label={label} preload="none" />
      {tap && (
        <button type="button" className="video-play" aria-label={`Play video: ${label}`} onClick={start}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
        </button>
      )}
    </div>
  );
}

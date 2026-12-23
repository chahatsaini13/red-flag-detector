"use client";

import { useEffect, useRef } from "react";

export default function LiveBackground() {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.muted = true;
    video.play().catch(() => {});
  }, []);

  return (
    <div aria-hidden="true" className="live-bg">
      <video ref={ref} className="live-video" autoPlay muted loop playsInline preload="auto" poster="/beach-poster.jpg">
        <source src="/beach-loop.mp4" type="video/mp4" />
      </video>
    </div>
  );
}

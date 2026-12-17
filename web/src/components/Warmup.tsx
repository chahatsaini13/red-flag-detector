"use client";

import { useEffect } from "react";

export default function Warmup() {
  useEffect(() => {
    fetch("/api/warmup", { method: "POST" }).catch(() => {});
  }, []);
  return null;
}

"use client";

import { useEffect, useRef } from "react";
import { trackProductView } from "../lib/tracking";

export function TrackProductView({ slug, price }: { slug: string; price: number }) {
  const viewedSlug = useRef<string>(null);
  useEffect(() => {
    if (viewedSlug.current === slug) return;
    viewedSlug.current = slug;
    trackProductView(slug, price);
  }, [slug, price]);
  return null;
}

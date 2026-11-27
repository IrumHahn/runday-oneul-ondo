"use client";

import Image from "next/image";
import { useState } from "react";
import type { Photo } from "../lib/types";

/** 상세 첫 화면 사진첩: 왼쪽(모바일은 아래) 작은 사진을 누르면 큰 사진이 바뀐다. */
export function Gallery({ photos }: { photos: Photo[] }) {
  const [index, setIndex] = useState(0);
  const photo = photos[index] ?? photos[0];
  if (!photo) return null;
  const pad = (n: number) => String(n).padStart(2, "0");
  return <div className="gal">
    {photos.length > 1 && <div className="thumbs" role="group" aria-label="상품 사진 고르기">
      {photos.map((item, i) => <button key={item.src + i} type="button" aria-pressed={i === index}
        aria-label={`${i + 1}번째 사진 보기`} onClick={() => setIndex(i)}>
        <Image src={item.src} alt="" width={160} height={160} unoptimized />
      </button>)}
    </div>}
    <figure className="main">
      <Image src={photo.src} alt={photo.alt} width={1024} height={1024} sizes="(min-width: 900px) 55vw, 100vw" preload unoptimized />
      {photos.length > 1 && <span className="count" aria-hidden="true">{pad(index + 1)} / {pad(photos.length)}</span>}
    </figure>
  </div>;
}

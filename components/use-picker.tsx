"use client";

import { useState } from "react";

const uses = [
  { q: "출근길 커피", verdict: "쓰임에 맞아요",
    a: "470ml 일자형이라 일반 컵홀더와 가방 옆주머니에 들어갑니다. 투명 뚜껑의 마개를 밀어 한 손으로 열고 닫아요." },
  { q: "사무실 책상", verdict: "쓰임에 맞아요",
    a: "아침에 담은 한 잔을 책상 위에 두고 마십니다. 손에 감기는 무광 코팅이라 지문이 덜 묻어요." },
  { q: "아이스 음료", verdict: "쓰임에 맞아요",
    a: "이중 스테인리스 구조의 보온보냉 텀블러라 얼음 음료도 담아 다닙니다. 보냉 시간은 측정하지 않았어요." },
  { q: "분유·국물", verdict: "추천하기 어려워요",
    a: "그 용도에는 이 텀블러를 추천하기 어려워요. 매일 들고 다니는 커피와 음료를 생각하고 고른 텀블러예요." },
];

/** 「어떤 때 쓰실 건가요?」 — 쓰임을 누르면 맞는지 짧게 답한다. 문장은 brand.md 상담 기준과 같다. */
export function UsePicker() {
  const [index, setIndex] = useState(0);
  const pick = uses[index];
  return <div className="pick-body">
    <div className="qs" role="group" aria-label="쓰임 고르기">
      {uses.map((use, i) => <button key={use.q} type="button" className={i === index ? "q on" : "q"}
        aria-pressed={i === index} onClick={() => setIndex(i)}>{use.q}</button>)}
    </div>
    <div className="ans" aria-live="polite">
      <p className="verdict"><i>{String(index + 1).padStart(2, "0")}</i>{pick.verdict}</p>
      <p>{pick.a}</p>
      <p className="hint">다른 쓰임은 오른쪽 아래 상담창의 온이에게 물어보세요.</p>
    </div>
  </div>;
}

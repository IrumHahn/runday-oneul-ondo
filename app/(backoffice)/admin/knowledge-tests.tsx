"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { askChatTest } from "./actions";

export function RunChatTests({ ids }: { ids: string[] }) {
  const router = useRouter();
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState("");

  async function run() {
    setProgress(0);
    setMessage("");
    let failures = 0;
    try {
      for (const [index, id] of ids.entries()) {
        const result = await askChatTest(id).catch(() => ({ ok: false }));
        if (!result.ok) failures++;
        setProgress(index + 1);
      }
      setMessage(failures ? `${failures}개 답변을 기록하지 못했습니다.` : `${ids.length}개 질문의 답변을 확인해 주세요.`);
      router.refresh();
    } finally {
      setProgress(null);
    }
  }

  return <div>
    <button className="btn btn-primary" type="button" disabled={!ids.length || progress !== null} onClick={run}>모두 물어보기</button>
    {progress !== null && <p role="status">답변 받는 중 · {progress}/{ids.length}</p>}
    {message && <p role="status">{message}</p>}
  </div>;
}

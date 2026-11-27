"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

// 관리자 화면 안에서 링크를 누르면 서버 응답이 오기 전이라도 바로 위쪽 진행 막대를 띄운다.
// 주소(경로·쿼리)가 바뀌면 끝난 것으로 보고 끈다. 같은 주소·새 창·해시 이동은 건드리지 않는다.
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [pending, setPending] = useState(false);

  useEffect(() => { setPending(false); }, [pathname, search]);

  useEffect(() => {
    if (!pending) return;
    document.body.dataset.navigating = "1";
    const giveUp = window.setTimeout(() => setPending(false), 15000);
    return () => { window.clearTimeout(giveUp); delete document.body.dataset.navigating; };
  }, [pending]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const next = new URL(link.href, location.href);
      if (next.origin !== location.origin || !next.pathname.startsWith("/admin")) return;
      if (next.pathname === location.pathname && next.search === location.search) return;
      setPending(true);
    };
    // Link 가 버블 단계에서 기본 동작을 막으므로 캡처 단계에서 먼저 본다.
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return <div className={`nav-progress${pending ? " is-active" : ""}`} role="progressbar" aria-hidden={!pending} aria-label="화면 여는 중" />;
}

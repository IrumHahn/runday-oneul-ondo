"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { chatTopics, type ChatCopy, type ChatReply, type ChatTopic } from "../lib/chat-types";

type Form = "order" | "inquiry";
type Message = { id: number; role: "customer" | "shop"; text: string; product?: ChatReply["product"]; feedback?: { question: string; handedOff: boolean } };
const greetingKey = "ondo-support-greeting-dismissed";
const orderDetails = /\bBB-[0-9a-f]+\b|(?:전화|연락처|휴대폰|뒤\s*4\s*자리).*\d/i;

function Feedback({ question, handedOff }: NonNullable<Message["feedback"]>) {
  const [vote, setVote] = useState<"up" | "down">();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function thumbsDown() {
    if (handedOff) {
      setVote("down");
      return;
    }
    setPending(true);
    setFailed(false);
    try {
      const response = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "feedback", question }),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error();
      setVote("down");
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return <div className="support-feedback" role="group" aria-label="답변 평가">
    <button type="button" aria-label="도움이 됐어요" aria-pressed={vote === "up"} disabled={pending || Boolean(vote)} onClick={() => setVote("up")}>좋아요</button>
    <button type="button" aria-label="도움이 되지 않았어요" aria-pressed={vote === "down"} disabled={pending || Boolean(vote)} onClick={thumbsDown}>아쉬워요</button>
    {failed && <span role="status">평가를 보내지 못했어요.</span>}
  </div>;
}

function Face() {
  return <svg className="support-face" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
    <defs><radialGradient id="ondo-face" cx="35%" cy="35%" r="70%"><stop offset="0" stopColor="#E0A774" /><stop offset="1" stopColor="#A65A2A" /></radialGradient></defs>
    <circle cx="24" cy="24" r="24" fill="#FBF9F6" />
    <circle cx="24" cy="24" r="13" fill="url(#ondo-face)" />
  </svg>;
}

function ReplyProduct({ product, close }: { product: NonNullable<ChatReply["product"]>; close: () => void }) {
  return <article className="support-product">
    <img src={product.cover.src} alt={product.cover.alt} width={72} height={72} loading="lazy" />
    <div><strong>{product.name}</strong><span>{product.price}</span>
      <Link href={`/products/${encodeURIComponent(product.slug)}`} onClick={close}>보러 가기</Link>
    </div>
  </article>;
}

export function SupportChat({ copy }: { copy: ChatCopy }) {
  const pathname = usePathname();
  const hidden = /^\/(checkout|admin)(\/|$)/.test(pathname);
  const slug = pathname.match(/^\/products\/([a-z0-9-]+)\/?$/)?.[1] ?? "";
  const [open, setOpen] = useState(false);
  const [teaser, setTeaser] = useState(false);
  const [history, setHistory] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [form, setForm] = useState<Form>();
  const [fitting, setFitting] = useState(false);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const [typing, setTyping] = useState<{ reply: ChatReply; draft: string; count: number; feedback?: Message["feedback"] }>();
  const launcher = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDialogElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const requestInFlight = useRef(false);
  const dismissed = useRef(false);
  const nextId = useRef(0);
  const session = useRef("");
  const busy = pending || !!typing;

  useEffect(() => {
    if (hidden || open || dismissed.current) return;
    try { if (localStorage.getItem(greetingKey)) return; } catch { /* Storage is optional. */ }
    const timer = window.setTimeout(() => setTeaser(true), 3000);
    return () => window.clearTimeout(timer);
  }, [hidden, open]);

  useEffect(() => {
    if (open && !hidden) panel.current?.showModal();
  }, [open, hidden]);

  useEffect(() => {
    const area = scroll.current;
    if (open && area) area.scrollTop = area.scrollHeight;
  }, [open, history, pending, typing, form, status]);

  useEffect(() => {
    if (!typing) return;
    const chars = Array.from(typing.reply.text);
    if (typing.count < chars.length && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const timer = window.setTimeout(() => setTyping({ ...typing, count: typing.count + 1 }), typing.count === 0 ? 280 : 13);
      return () => window.clearTimeout(timer);
    }
    addMessage("shop", typing.reply.text, typing.reply.product, typing.feedback);
    setFitting(typing.reply.next === "fit");
    setForm(typing.reply.next === "order" || typing.reply.next === "inquiry" ? typing.reply.next : undefined);
    setDraft(typing.reply.next === "inquiry" ? typing.draft : "");
    setTyping(undefined);
  }, [typing]);

  function dismissGreeting() {
    dismissed.current = true;
    setTeaser(false);
    try { localStorage.setItem(greetingKey, "1"); } catch { /* Storage is optional. */ }
  }

  function close() {
    dismissGreeting();
    panel.current?.close();
    setOpen(false);
    launcher.current?.focus();
  }

  function addMessage(role: Message["role"], text: string, product?: ChatReply["product"], feedback?: Message["feedback"]) {
    const id = nextId.current++;
    setHistory((current) => [...current.slice(-29), { id, role, text, product, feedback }]);
  }

  function sessionId() {
    if (!session.current) {
      session.current = typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
    }
    return session.current;
  }

  async function send(payload: Record<string, unknown>): Promise<{ result: ChatReply; ok: boolean }> {
    requestInFlight.current = true;
    setPending(true);
    try {
      const response = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(16000),
      });
      return { result: await response.json() as ChatReply, ok: response.ok };
    } catch {
      return {
        ok: false,
        result: payload.action === "ask"
          ? { text: copy.handoff, next: "inquiry" }
          : { text: "잠시 뒤 다시 시도해 주세요." },
      };
    } finally {
      requestInFlight.current = false;
      setPending(false);
    }
  }

  function startAnswer(text: string) {
    setForm(undefined);
    setStatus("");
    addMessage("customer", orderDetails.test(text) ? "주문 상태를 확인해 주세요." : text);
  }

  async function askQuestion(text: string, inFit = false) {
    startAnswer(text);
    const { result, ok } = await send({ action: "ask", question: text, slug, fitting: inFit, session: sessionId() });
    const draft = orderDetails.test(text) ? "" : text;
    setTyping({
      reply: result, draft, count: 0,
      feedback: draft ? { question: draft, handedOff: ok && result.next === "inquiry" } : undefined,
    });
  }

  function quickAnswer(topic: ChatTopic) {
    if (busy || requestInFlight.current) return;
    void askQuestion(topic);
  }

  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = question.trim();
    if (!text || busy || requestInFlight.current) return;
    setQuestion("");
    await askQuestion(text, fitting);
  }

  async function submitDetails(event: FormEvent<HTMLFormElement>, action: Form) {
    event.preventDefault();
    if (busy || requestInFlight.current) return;
    const element = event.currentTarget;
    const payload: Record<string, unknown> = Object.fromEntries(new FormData(element));
    if (action === "inquiry") {
      payload.session = sessionId();
    }
    setStatus("");
    const { result, ok } = await send({ action, ...payload });
    if (!ok) {
      setStatus(result.text);
      if (action === "order") element.querySelector<HTMLInputElement>('[name="phoneLast4"]')?.select();
      return;
    }
    element.reset();
    setForm(undefined);
    setTyping({ reply: result, draft: "", count: 0 });
  }

  if (hidden) return null;

  return <aside className="support-chat" aria-label="고객 상담">
    {!open && teaser && <div className="support-teaser">
      <p>{copy.greeting}</p>
      <button type="button" aria-label="첫 인사 닫기" onClick={dismissGreeting}>×</button>
    </div>}
    <button className="support-launcher" type="button" ref={launcher} aria-haspopup="dialog"
      aria-expanded={open} onClick={() => { dismissGreeting(); setOpen(true); }}>
      <Face /> {copy.name}와 상담하기
    </button>
    {open && <dialog className="support-panel" ref={panel} aria-labelledby="support-title" onCancel={(event) => { event.preventDefault(); close(); }}>
      <header className="support-header">
        <Face />
        <div className="support-identity">
          <div><h2 id="support-title">{copy.name}</h2><span>AI 상담원</span></div>
          <p>{copy.intro}</p>
        </div>
        <button type="button" className="support-close" aria-label="상담 닫기" onClick={close}>×</button>
      </header>
      <div className="support-scroll" ref={scroll}>
        <p className="support-message support-greeting">{copy.greeting}</p>
        <div className="support-shortcuts" aria-label="빠른 질문">
          {chatTopics.map((topic) => <button key={topic} type="button" disabled={busy} onClick={() => quickAnswer(topic)}>{topic}</button>)}
        </div>
        <div className="support-messages" role="log" aria-label="상담 대화">
          {history.map(({ id, role, text, product, feedback }) => <div key={id} className={`support-turn support-turn-${role}`}>
            <p className={`support-message support-message-${role}`}>{text}</p>
            {product && <ReplyProduct product={product} close={close} />}
            {feedback && <Feedback {...feedback} />}
          </div>)}
        </div>
        {(pending || typing?.count === 0) && <p className="support-message support-dots" role="status" aria-label="답변을 준비하고 있어요"><i /><i /><i /></p>}
        {typing && typing.count > 0 && <p className="support-message" aria-hidden="true">{Array.from(typing.reply.text).slice(0, typing.count).join("")}</p>}
        {form === "order" && <form className="support-fields" onSubmit={(event) => submitDetails(event, "order")}>
          <label>주문번호<input name="orderNumber" maxLength={28} autoComplete="off" placeholder="BB-로 시작하는 주문번호" required /></label>
          <label>연락처 뒤 4자리<input name="phoneLast4" type="password" inputMode="numeric" maxLength={4} pattern="[0-9]{4}" autoComplete="off" required /></label>
          <button type="submit" disabled={busy}>주문 확인</button>
        </form>}
        {form === "inquiry" && <form className="support-fields" onSubmit={(event) => submitDetails(event, "inquiry")}>
          <label>이름<input name="name" autoComplete="name" maxLength={60} required /></label>
          <label>연락처<input name="phone" type="tel" autoComplete="tel" maxLength={22} required /></label>
          <label>문의 내용<textarea name="message" value={draft} onChange={(event) => setDraft(event.target.value)} rows={3} maxLength={2000} required /></label>
          <button type="submit" disabled={busy}>문의 접수</button>
        </form>}
        {status && form && <p className="support-status" role="status">{status}</p>}
      </div>
      <div className="support-bottom">
        <form className="support-compose" onSubmit={ask}>
          <input aria-label="상담 질문" placeholder={fitting ? "어떤 상황에서 쓰실 건가요?" : "질문을 적어 주세요"} value={question} maxLength={500}
            autoComplete="off" onChange={(event) => setQuestion(event.target.value)} required />
          <button type="submit" disabled={busy || !question.trim()}>보내기</button>
        </form>
        <button type="button" className="support-thumb-close" onClick={close}>상담 닫기</button>
      </div>
    </dialog>}
  </aside>;
}

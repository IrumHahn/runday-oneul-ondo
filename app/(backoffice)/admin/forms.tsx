"use client";

import { startTransition, useActionState, type ReactNode } from "react";
import type { Result } from "./actions";

export function ActionForm({ action, children, label, className, confirmation, danger = false, variant = "primary", size, switchChecked }: {
  action: (previous: Result, data: FormData) => Promise<Result>;
  children?: ReactNode;
  label: string;
  className?: string;
  danger?: boolean;
  confirmation?: string;
  variant?: "primary" | "secondary";
  size?: "sm";
  switchChecked?: boolean;
}) {
  const [result, submit, pending] = useActionState(action, { message: "" });
  const buttonClass = ["btn", danger ? "btn-danger" : `btn-${variant}`, size === "sm" && "btn-sm"].filter(Boolean).join(" ");
  const status = result.message && <p className={result.ok ? "form-msg ok" : "form-msg err"} role="status">{result.message}</p>;
  return <form className={className} action={submit} onSubmit={(event) => {
    event.preventDefault();
    if (confirmation && !window.confirm(confirmation)) return;
    const data = new FormData(event.currentTarget);
    if (confirmation) data.set("confirm", "yes");
    startTransition(() => submit(data));
  }}>
    <fieldset disabled={pending}>
      {children}
      <button type="submit" className={buttonClass} role={switchChecked === undefined ? undefined : "switch"} aria-checked={switchChecked}>{pending ? "처리 중…" : label}</button>
    </fieldset>
    {status}
  </form>;
}

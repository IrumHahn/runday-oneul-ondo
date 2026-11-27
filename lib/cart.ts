"use client";

import { useMemo, useSyncExternalStore } from "react";
import { parseCart } from "./cart-lines";
import type { CartLine } from "./types";

const storageKey = "ondo-cart-v1";
const eventName = "ondo-cart-change";
let fallback = "[]";
let storageUnavailable = false;

function read() {
  try {
    return storageUnavailable ? fallback : localStorage.getItem(storageKey) ?? "[]";
  } catch {
    return fallback;
  }
}

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(eventName, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(eventName, callback);
  };
}

export function useCart() {
  const snapshot = useSyncExternalStore(subscribe, read, () => "");
  return useMemo(() => ({ ready: snapshot !== "", lines: parseCart(snapshot) }), [snapshot]);
}

function write(lines: CartLine[]) {
  fallback = JSON.stringify(lines);
  try {
    localStorage.setItem(storageKey, fallback);
    storageUnavailable = false;
  } catch {
    storageUnavailable = true;
  }
  window.dispatchEvent(new Event(eventName));
  return !storageUnavailable;
}

function sameOption(first: CartLine, second: CartLine) {
  return first.slug === second.slug && first.optionId === second.optionId;
}

export function addToCart(item: CartLine, stock: number) {
  const lines = parseCart(read());
  const existing = lines.find((line) => sameOption(line, item));
  const quantity = (existing?.quantity ?? 0) + item.quantity;
  if (quantity > stock) return { added: false, persisted: false };
  return { added: true, persisted: setCartQuantity(item, quantity) };
}

export function setCartQuantity(item: CartLine, quantity: number) {
  const lines = parseCart(read());
  const index = lines.findIndex((line) => sameOption(line, item));
  if (quantity <= 0) {
    if (index !== -1) lines.splice(index, 1);
  } else if (index === -1) {
    lines.push({ ...item, quantity });
  } else {
    lines[index] = { ...item, quantity };
  }
  return write(lines);
}


export function removeOrderedLines(items: CartLine[]) {
  const remaining = parseCart(read()).flatMap((line) => {
    const ordered = items.find((item) => sameOption(item, line));
    const quantity = line.quantity - (ordered?.quantity ?? 0);
    return quantity > 0 ? [{ ...line, quantity }] : [];
  });
  write(remaining);
}

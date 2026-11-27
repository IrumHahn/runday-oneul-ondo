const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim();

type TrackedItem = { slug: string; quantity: number };
type MetaEvent = "ViewContent" | "AddToCart" | "InitiateCheckout" | "Purchase";

function track(event: MetaEvent, items: TrackedItem[], value: number) {
  if (!pixelId || typeof window === "undefined") return;

  // Send only the fields we select. The result URL's query contains an order lookup token.
  const params = new URLSearchParams({
    id: pixelId,
    ev: event,
    dl: window.location.origin + window.location.pathname,
    noscript: "1",
    "cd[currency]": "KRW",
    "cd[value]": String(value),
    "cd[content_type]": "product",
    "cd[content_ids]": JSON.stringify([...new Set(items.map(({ slug }) => slug))]),
    "cd[contents]": JSON.stringify(items.map(({ slug, quantity }) => ({ id: slug, quantity }))),
    "cd[num_items]": String(items.reduce((total, { quantity }) => total + quantity, 0)),
  });
  const pixel = new Image();
  pixel.referrerPolicy = "no-referrer";
  pixel.src = `https://www.facebook.com/tr/?${params}`;
}

export function trackProductView(slug: string, price: number) {
  track("ViewContent", [{ slug, quantity: 1 }], price);
}

export function trackAddToCart(item: TrackedItem, price: number) {
  track("AddToCart", [item], price * item.quantity);
}

export function trackCheckoutStart(items: TrackedItem[], total: number) {
  track("InitiateCheckout", items, total);
}

const trackedPurchases = new Set<string>();

export function trackPurchase(orderId: string, items: TrackedItem[], total: number) {
  if (!pixelId || typeof window === "undefined" || trackedPurchases.has(orderId)) return;

  const key = `meta-purchase-${pixelId}-${orderId}`;
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
  } catch {
    // Still deduplicate within the current page when storage is unavailable.
  }
  trackedPurchases.add(orderId);
  track("Purchase", items, total);
}

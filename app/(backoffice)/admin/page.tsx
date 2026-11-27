import Link from "next/link";
import type { ReactNode } from "react";
import { adminConfigured, hasAdminSession } from "../../../lib/admin-session";
import { databaseConfigured, shopErrorMessage } from "../../../lib/db.mjs";
import { adminCounts, adminInquiries, adminOrders, adminProductBySlug, adminProducts, dashboard, orderActions, orderTransitions, paymentLabels, shippingLabels } from "../../../lib/ledger.mjs";
import { brand } from "../../../lib/brand";
import { cancelOrderPayment, changeInquiry, changeOrder, changeStock, changeVisibility, login, logout, publishProduct, removeProduct } from "./actions";
import { ActionForm } from "./forms";
import { NavProgress } from "./nav-progress";
import { ProductEditorForm, type AdminProduct } from "./product-editor";
import { productViewHref } from "./product-links";
import { BlogAdmin } from "./blog";
import { Knowledge } from "./knowledge";
import { Icon, type IconName } from "./icons";

export const dynamic = "force-dynamic";

type Tab = "dashboard" | "products" | "inventory" | "orders" | "inquiries" | "knowledge" | "blog";
const tabs: Record<Tab, { label: string; icon: IconName; description: string }> = {
  dashboard: { label: "대시보드", icon: "dashboard", description: "오늘 가게 상황과 처리할 일을 한눈에 봐요." },
  products: { label: "상품", icon: "products", description: "판매할 상품을 등록하고 노출 여부를 관리해요." },
  inventory: { label: "재고", icon: "inventory", description: "옵션별 남은 수량을 확인하고 바로 고쳐요." },
  orders: { label: "주문·배송", icon: "orders", description: "결제 확인부터 송장 등록, 배송 완료까지 처리해요." },
  blog: { label: "블로그", icon: "knowledge", description: "아침의 온도 매거진에 올릴 글을 쓰고 발행 상태를 관리해요." },
  knowledge: { label: "챗봇 지식", icon: "knowledge", description: "챗봇 답변에 쓸 지식 카드와 담당자에게 넘긴 질문을 살펴봐요." },
  inquiries: { label: "CS 문의함", icon: "inquiries", description: "손님 문의를 읽고 답변을 장부에 남겨요." },
};
const LOW = 5;
const number = (value: number | string | bigint) => new Intl.NumberFormat("ko-KR").format(BigInt(value));
const date = (value: Date) => new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(value);
const dayKey = (value: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(value);

type Order = {
  number: string; amount: string; quantity: number; created_at: Date; paid_at: Date | null; customer_name: string; phone: string; address: string;
  payment_status: keyof typeof paymentLabels; shipping_status: keyof typeof shippingLabels;
  carrier: string; tracking_number: string;
  toss_profile: string | null; toss_payment_key: string | null; toss_method: string | null; toss_approved_at: Date | null;
  items: { productId: string; optionId: string; name: string; option: string; quantity: number; unitPrice?: number }[];
};
type Inquiry = {
  id: string; customer_name: string; phone: string; message: string; source: "chatbot" | "form";
  status: "pending" | "answered"; reply: string; created_at: Date;
  transcript?: { role: "customer" | "shop"; text: string }[] | null;
};
type Counts = { awaiting_payment: string; to_ship: string; inquiries: string; low_options: string };
type Tone = "gray" | "amber" | "blue" | "violet" | "teal" | "green" | "red";

function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`pill pill-${tone}`}>{children}</span>;
}

function orderStage(order: Order): { label: string; tone: Tone } {
  if (order.payment_status === "cancelled") return { label: "취소", tone: "gray" };
  if (order.payment_status === "failed") return { label: "결제실패", tone: "red" };
  if (order.payment_status === "refunded") return { label: "환불", tone: "red" };
  if (order.payment_status === "pending") return { label: "결제대기", tone: "amber" };
  switch (order.shipping_status) {
    case "preparing": return { label: "배송준비", tone: "violet" };
    case "shipped": return { label: "배송중", tone: "teal" };
    case "delivered": return { label: "배송완료", tone: "green" };
    default: return { label: "결제완료", tone: "blue" };
  }
}

function stockTone(stock: number): { label: string; tone: Tone } {
  if (stock <= 0) return { label: "품절", tone: "red" };
  if (stock <= LOW) return { label: "부족", tone: "amber" };
  return { label: "충분", tone: "green" };
}

function Thumb({ src, size = 44 }: { src?: string; size?: number }) {
  return <span className="thumb" style={{ width: size, height: size }}>{src ? <img src={src} alt="" loading="lazy" /> : <Icon name="image" />}</span>;
}

function PageHead({ title, description, actions, back }: { title: string; description?: string; actions?: ReactNode; back?: { href: string; label: string } }) {
  return <header className="page-head">
    <div>
      {back && <Link className="back-link" href={back.href}><Icon name="back" size={16} />{back.label}</Link>}
      <h1>{title}</h1>
      {description && <p className="page-desc">{description}</p>}
    </div>
    {actions && <div className="page-actions">{actions}</div>}
  </header>;
}

function Filters({ base, current, items }: { base: string; current: string; items: { key: string; label: string; count: number }[] }) {
  return <nav className="segmented" aria-label="목록 필터">
    {items.map((item) => <Link key={item.key} href={item.key === "all" ? base : `${base}&view=${item.key}`} aria-current={item.key === current ? "true" : undefined}>
      {item.label}<span className="count">{number(item.count)}</span>
    </Link>)}
  </nav>;
}

function Empty({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) {
  return <div className="empty"><span className="empty-icon"><Icon name={icon} size={22} /></span><strong>{title}</strong>{children && <p>{children}</p>}</div>;
}

/* ───────────── 대시보드 ───────────── */

async function Dashboard() {
  const [stats, orders, inquiries, products]: [Record<string, string>, Order[], Inquiry[], AdminProduct[]] =
    await Promise.all([dashboard(), adminOrders(), adminInquiries(), adminProducts()]);
  const awaiting = orders.filter((o) => o.payment_status === "pending").length;
  const toShip = orders.filter((o) => o.payment_status === "paid" && ["pending", "preparing"].includes(o.shipping_status)).length;
  const pendingCs = inquiries.filter((i) => i.status === "pending");
  const lowOptions = products.flatMap((p) => p.options.filter((o) => o.stock <= LOW).map((o) => ({ product: p, option: o })));

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() - (6 - i) * 86400000);
    return { key: dayKey(d), label: new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", weekday: "short" }).format(d), total: 0, count: 0 };
  });
  for (const o of orders) {
    if (o.payment_status !== "paid" || !o.paid_at) continue;
    const day = days.find((d) => d.key === dayKey(new Date(o.paid_at as Date)));
    if (day) { day.total += Number(o.amount); day.count++; }
  }
  const max = Math.max(...days.map((d) => d.total), 1);
  const weekTotal = days.reduce((sum, d) => sum + d.total, 0);

  const todos = [
    { href: "/admin?tab=orders&view=awaiting", icon: "card" as IconName, label: "입금 확인 대기", value: awaiting, unit: "건" },
    { href: "/admin?tab=orders&view=to_ship", icon: "box" as IconName, label: "발송할 주문", value: toShip, unit: "건" },
    { href: "/admin?tab=inquiries", icon: "inquiries" as IconName, label: "답변 대기 문의", value: pendingCs.length, unit: "건" },
    { href: "/admin?tab=inventory&view=low", icon: "alert" as IconName, label: "재고 부족 옵션", value: lowOptions.length, unit: "개" },
  ];

  return <>
    <section className="todo-grid" aria-label="처리할 일">
      {todos.map((t) => <Link key={t.label} href={t.href} className={`todo ${t.value ? "is-active" : ""}`}>
        <span className="todo-icon"><Icon name={t.icon} /></span>
        <span className="todo-label">{t.label}</span>
        <strong className="todo-value">{number(t.value)}<small>{t.unit}</small></strong>
        <span className="todo-arrow"><Icon name="arrow" size={16} /></span>
      </Link>)}
    </section>

    <div className="dash-grid">
      <section className="card">
        <div className="card-head"><div><h2>최근 7일 결제 매출</h2><p className="muted">결제 완료로 기록한 주문 기준</p></div>
          <div className="kpi-inline"><span className="muted">오늘</span><strong>{number(stats.sales)}원</strong><span className="muted">· 7일 {number(weekTotal)}원</span></div></div>
        <div className="chart" role="img" aria-label={`최근 7일 결제 매출: ${days.map((d) => `${d.label} ${number(d.total)}원`).join(", ")}`}>
          {days.map((d, i) => <div className={`bar-col ${i === 6 ? "today" : ""}`} key={d.key}>
            <span className="bar-value">{d.total ? `${number(Math.round(d.total / 1000))}k` : ""}</span>
            <span className="bar" style={{ height: `${Math.max((d.total / max) * 100, d.total ? 4 : 1.5)}%` }} />
            <span className="bar-label">{i === 6 ? "오늘" : d.label}</span>
          </div>)}
        </div>
      </section>

      <section className="card stat-stack">
        <div className="stat"><span className="muted">오늘 들어온 주문</span><strong>{number(stats.orders)}<small>건</small></strong></div>
        <div className="stat"><span className="muted">오늘 결제 매출</span><strong>{number(stats.sales)}<small>원</small></strong></div>
        <div className="stat"><span className="muted">판매 중 상품</span><strong>{number(products.filter((p) => p.visible).length)}<small>/ {number(products.length)}개</small></strong></div>
      </section>
    </div>

    <div className="dash-grid">
      <section className="card flush">
        <div className="card-head padded"><h2>최근 주문</h2><Link className="text-link" href="/admin?tab=orders">전체 보기<Icon name="arrow" size={14} /></Link></div>
        {orders.length === 0 ? <Empty icon="orders" title="아직 주문이 없어요">손님이 주문하면 여기에 바로 보여요.</Empty> :
          <table className="table">
            <thead><tr><th>주문</th><th className="hide-sm">손님</th><th className="num">금액</th><th>상태</th></tr></thead>
            <tbody>{orders.slice(0, 6).map((o) => { const s = orderStage(o); return <tr key={o.number}>
              <td><Link href={`/admin?tab=orders&view=all#${o.number}`} className="mono strong-link">{o.number.slice(0, 9)}…</Link><div className="sub">{date(o.created_at)}</div></td>
              <td className="hide-sm">{o.customer_name}<div className="sub">{o.items.map((it) => `${it.name.slice(0, 14)} × ${it.quantity}`).join(", ")}</div></td>
              <td className="num">{number(o.amount)}원</td>
              <td><Pill tone={s.tone}>{s.label}</Pill></td>
            </tr>; })}</tbody>
          </table>}
      </section>

      <section className="card flush">
        <div className="card-head padded"><h2>답변 대기 문의</h2><Link className="text-link" href="/admin?tab=inquiries">문의함<Icon name="arrow" size={14} /></Link></div>
        {pendingCs.length === 0 ? <Empty icon="check" title="밀린 문의가 없어요">새 문의가 오면 여기에 보여요.</Empty> :
          <ul className="mini-list">{pendingCs.slice(0, 4).map((i) => <li key={i.id}>
            <span className="avatar">{i.customer_name.slice(0, 1) || "?"}</span>
            <div><strong>{i.customer_name || "연락처 미입력 손님"}</strong><span className="sub"> · {date(i.created_at)}</span><p className="clamp">{i.message}</p></div>
          </li>)}</ul>}
        {lowOptions.length > 0 && <>
          <div className="card-head padded top-line"><h2>재고 부족</h2><Link className="text-link" href="/admin?tab=inventory&view=low">재고<Icon name="arrow" size={14} /></Link></div>
          <ul className="mini-list">{lowOptions.slice(0, 4).map(({ product, option }) => { const t = stockTone(option.stock); return <li key={product.slug + option.id}>
            <Thumb src={product.cover?.src} size={36} />
            <div><strong>{product.name}</strong><span className="sub"> · {option.label}</span></div>
            <Pill tone={t.tone}>{number(option.stock)}개</Pill>
          </li>; })}</ul>
        </>}
      </section>
    </div>
  </>;
}

/* ───────────── 상품 ───────────── */

function ProductEditor({ product }: { product?: AdminProduct }) {
  return <>
    <ProductEditorForm key={product?.slug ?? "new"} product={product} />
    {product?.review_pending && <section className="card danger-zone">
      <div><h2 className="card-title">상품 검수</h2><p className="muted">저장된 상품을 미리보기에서 확인한 뒤 공개하세요.</p></div>
      <ActionForm action={publishProduct} label="검수 끝 · 노출하기" className="inline-form">
        <input type="hidden" name="slug" value={product.slug} />
      </ActionForm>
    </section>}
    {product && <section className="card danger-zone">
      <div><h2 className="card-title">상품 삭제</h2><p className="muted">판매 목록과 관리 목록에서 빠져요. 지난 주문 기록은 그대로 남아요.</p></div>
      <ActionForm action={removeProduct} label="상품 삭제" danger className="inline-form">
        <input type="hidden" name="slug" value={product.slug} />
        <label className="check"><input type="checkbox" name="confirm" required /> 「{product.name}」을 삭제합니다</label>
      </ActionForm>
    </section>}
  </>;
}

async function Products({ saved, view, edit }: { saved: boolean; view: string; edit?: string }) {
  if (edit) {
    // 수정 화면은 그 상품 한 줄만 읽는다(전체 목록의 긴 상세 JSON까지 받아 올 필요가 없다).
    const product: AdminProduct | undefined = edit === "new" ? undefined : await adminProductBySlug(edit);
    if (edit !== "new" && !product) return <><PageHead title="상품을 찾을 수 없어요" back={{ href: "/admin?tab=products", label: "상품 목록" }} /><Empty icon="products" title="삭제됐거나 주소가 바뀐 상품이에요" /></>;
    return <>
      <PageHead title={product ? product.name : "새 상품 등록"} back={{ href: "/admin?tab=products", label: "상품 목록" }}
        actions={product && <Link className="btn btn-secondary" href={productViewHref(product)} target="_blank" prefetch={false}><Icon name="store" size={16} />{product.visible ? "가게에서 보기" : "미리보기"}</Link>} />
      {saved && product && <p className="product-saved" role="status">
        <strong>저장했어요</strong>
        <Link href={productViewHref(product)} target="_blank" prefetch={false}>{product.visible ? "손님 화면에서 보기" : "미리보기"}</Link>
      </p>}
      <ProductEditor product={product} />
    </>;
  }
  const products: AdminProduct[] = await adminProducts();
  const list = products.filter((p) => view === "visible" ? p.visible : view === "hidden" ? !p.visible : view === "review" ? p.review_pending : true);
  return <>
    <PageHead title="상품" description={tabs.products.description}
      actions={<Link className="btn btn-primary" href="/admin?tab=products&edit=new"><Icon name="plus" size={16} />상품 등록</Link>} />
    {saved && <p className="banner ok" role="status"><Icon name="check" size={16} />상품을 저장했어요.</p>}
    <section className="card flush">
      <div className="toolbar"><Filters base="/admin?tab=products" current={view} items={[
        { key: "all", label: "전체", count: products.length },
        { key: "visible", label: "판매 중", count: products.filter((p) => p.visible).length },
        { key: "hidden", label: "숨김", count: products.filter((p) => !p.visible).length },
        { key: "review", label: "검수 대기만 보기", count: products.filter((p) => p.review_pending).length },
      ]} /></div>
      {list.length === 0 ? <Empty icon="products" title="해당하는 상품이 없어요">오른쪽 위 「상품 등록」으로 첫 상품을 올려 보세요.</Empty> :
        <div className="table-wrap" role="region" aria-label="상품 목록" tabIndex={0}><table className="table">
          <thead><tr><th>상품</th><th className="num">판매가</th><th className="num">재고</th><th>옵션</th><th>상태</th><th className="right">관리</th></tr></thead>
          <tbody>{list.map((p) => { const stock = Number(p.stock); const t = stockTone(Math.min(...p.options.map((o) => o.stock))); return <tr key={p.slug}>
            <td><div className="product-cell"><Thumb src={p.cover?.src} />
              <div><Link className="strong-link" href={`/admin?tab=products&edit=${p.slug}`}>{p.name}</Link><div className="sub mono">{p.slug}</div>
              {p.import_source && <div className="sub">가져온 상품 · {p.import_source}</div>}
              {p.source_url && <a className="text-link" href={p.source_url} target="_blank" rel="noreferrer">판매처 원본</a>}
              </div></div></td>
            <td className="num">{p.sale_price ? <><strong>{number(p.sale_price)}원</strong><div className="sub strike">{number(p.price)}원</div></> : <strong>{number(p.price)}원</strong>}</td>
            <td className="num"><span className={stock <= LOW ? "warn-text" : undefined}>{number(stock)}개</span>{t.tone !== "green" && <div className="sub">{t.label} 옵션 있음</div>}</td>
            <td><span className="muted">{p.options.length === 1 && p.options[0].id === "single" ? "단품" : `${p.options.length}개`}</span></td>
            <td>{p.visible ? <Pill tone="green">판매 중</Pill> : <Pill tone="gray">숨김</Pill>}{p.review_pending && <div className="sub">검수 대기</div>}</td>
            <td className="right"><div className="row-actions">
              {!p.review_pending && <ActionForm action={changeVisibility} label={p.visible ? "숨기기" : "노출하기"} variant="secondary" size="sm" className="inline-form">
                <input type="hidden" name="slug" value={p.slug} />
                <input type="hidden" name="visible" value={String(!p.visible)} />
              </ActionForm>}
              {!p.visible && <Link className="btn btn-ghost btn-sm" href={productViewHref(p)} target="_blank" prefetch={false}>미리보기</Link>}
              <Link className="btn btn-ghost btn-sm" href={`/admin?tab=products&edit=${p.slug}`}><Icon name="edit" size={15} />수정</Link>
            </div></td>
          </tr>; })}</tbody>
        </table></div>}
    </section>
  </>;
}

/* ───────────── 재고 ───────────── */

async function Inventory({ view }: { view: string }) {
  const products: AdminProduct[] = await adminProducts();
  const rows = products.flatMap((product) => product.options.map((option) => ({ product, option })));
  const low = rows.filter(({ option }) => option.stock > 0 && option.stock <= LOW).length;
  const out = rows.filter(({ option }) => option.stock <= 0).length;
  const list = rows.filter(({ option }) => view === "low" ? option.stock <= LOW : view === "out" ? option.stock <= 0 : true);
  return <>
    <PageHead title="재고" description={tabs.inventory.description} />
    <div className="metric-row">
      <div className="metric"><span className="muted">전체 옵션</span><strong>{number(rows.length)}</strong></div>
      <div className="metric"><span className="muted">총 재고</span><strong>{number(rows.reduce((s, r) => s + r.option.stock, 0))}<small>개</small></strong></div>
      <div className="metric"><span className="muted">부족 ({LOW}개 이하)</span><strong className={low ? "warn-text" : undefined}>{number(low)}</strong></div>
      <div className="metric"><span className="muted">품절</span><strong className={out ? "danger-text" : undefined}>{number(out)}</strong></div>
    </div>
    <section className="card flush">
      <div className="toolbar"><Filters base="/admin?tab=inventory" current={view} items={[
        { key: "all", label: "전체", count: rows.length },
        { key: "low", label: "부족·품절", count: low + out },
        { key: "out", label: "품절", count: out },
      ]} /></div>
      {list.length === 0 ? <Empty icon="inventory" title={rows.length ? "부족한 재고가 없어요" : "등록된 옵션이 없어요"} /> :
        <div className="table-wrap" role="region" aria-label="옵션별 재고" tabIndex={0}><table className="table">
          <thead><tr><th>상품 · 옵션</th><th>상태</th><th className="num">현재 재고</th><th>재고 수정</th></tr></thead>
          <tbody>{list.map(({ product, option }) => { const t = stockTone(option.stock); return <tr key={JSON.stringify([product.slug, option.id])}>
            <td><div className="product-cell"><Thumb src={product.cover?.src} size={40} />
              <div><strong>{option.label}</strong><div className="sub">{product.name} · <span className="mono">{option.id}</span></div></div></div></td>
            <td><Pill tone={t.tone}>{t.label}</Pill></td>
            <td className="num"><strong className="big-num">{number(option.stock)}</strong><span className="sub"> 개</span></td>
            <td><ActionForm action={changeStock} label="저장" variant="secondary" size="sm" className="stock-form">
              <input type="hidden" name="slug" value={product.slug} />
              <input type="hidden" name="optionId" value={option.id} />
              <input name="stock" type="number" min={0} max={1000000} defaultValue={option.stock} required aria-label={`${product.name} ${option.label} 재고`} />
            </ActionForm></td>
          </tr>; })}</tbody>
        </table></div>}
    </section>
  </>;
}

/* ───────────── 주문·배송 ───────────── */

const orderViews: { key: string; label: string; match: (o: Order) => boolean }[] = [
  { key: "all", label: "전체", match: () => true },
  { key: "awaiting", label: "입금 대기", match: (o) => o.payment_status === "pending" },
  { key: "to_ship", label: "발송 전", match: (o) => o.payment_status === "paid" && ["pending", "preparing"].includes(o.shipping_status) },
  { key: "shipped", label: "배송중", match: (o) => o.payment_status === "paid" && o.shipping_status === "shipped" },
  { key: "delivered", label: "배송완료", match: (o) => o.payment_status === "paid" && o.shipping_status === "delivered" },
  { key: "closed", label: "취소·환불", match: (o) => ["cancelled", "refunded"].includes(o.payment_status) },
];

const actionLabels: Record<string, string> = {
  paid: "입금 확인 → 결제완료", preparing: "배송 준비 시작", shipped: "발송 처리 (송장 필요)",
  delivered: "배송 완료", cancelled: "주문 취소", refunded: "환불 기록",
};

function Progress({ order }: { order: Order }) {
  const closed = ["cancelled", "refunded", "failed"].includes(order.payment_status);
  const steps = ["주문접수", "결제완료", "배송준비", "배송중", "배송완료"];
  const reached = closed ? -1 : order.payment_status === "pending" ? 0
    : ({ pending: 1, preparing: 2, shipped: 3, delivered: 4, cancelled: 1 } as const)[order.shipping_status];
  if (closed) return null;
  return <ol className="progress" aria-label="주문 진행 단계">{steps.map((s, i) =>
    <li key={s} className={i < reached ? "done" : i === reached ? "current" : undefined}><span className="dot" />{s}</li>)}</ol>;
}

async function Orders({ view }: { view: string }) {
  const orders: Order[] = await adminOrders();
  const active = orderViews.find((v) => v.key === view) ?? orderViews[0];
  const list = orders.filter(active.match);
  return <>
    <PageHead title="주문·배송" description={tabs.orders.description} />
    <div className="toolbar bare"><Filters base="/admin?tab=orders" current={active.key} items={orderViews.map((v) => ({ key: v.key, label: v.label, count: orders.filter(v.match).length }))} /></div>
    {list.length === 0 ? <section className="card"><Empty icon="orders" title={orders.length ? "이 상태의 주문이 없어요" : "아직 접수된 주문이 없어요"} /></section> :
      <div className="order-list">{list.map((order) => { const s = orderStage(order); const transitions = orderTransitions(order); return <article className="card order" id={order.number} key={order.number}>
        <header className="order-head">
          <div><span className="mono order-no">{order.number}</span><span className="sub"> · {date(order.created_at)}</span></div>
          <div className="order-head-right"><Pill tone={s.tone}>{s.label}</Pill><strong className="order-amount">{number(order.amount)}원</strong></div>
        </header>
        <Progress order={order} />
        <div className="order-body">
          <div>
            <h3 className="label">주문 상품</h3>
            <ul className="items">{order.items.map((item) => <li key={JSON.stringify([item.productId, item.optionId])}>
              <span>{item.name}<span className="sub"> · {item.option}</span></span><strong>× {item.quantity}</strong>
            </li>)}</ul>
          </div>
          <div>
            <h3 className="label">받는 분</h3>
            <p className="customer"><strong>{order.customer_name}</strong> <span className="mono">{order.phone}</span><br /><span className="muted">{order.address}</span></p>
            {order.carrier && <p className="tracking"><Icon name="truck" size={15} />{order.carrier} <span className="mono">{order.tracking_number}</span></p>}
          </div>
        </div>
        {order.toss_payment_key && <div className="order-body">
          <div>
            <h3 className="label">토스페이먼츠 결제 정보</h3>
            <p>결제 식별값 <span className="mono" style={{ overflowWrap: "anywhere" }}>{order.toss_payment_key}</span></p>
            {order.toss_method && <p>결제수단 {order.toss_method}</p>}
            {order.toss_approved_at && <p>승인 시각 {date(order.toss_approved_at)}</p>}
          </div>
          {order.payment_status === "paid" && <ActionForm action={cancelOrderPayment} label="결제 취소" danger size="sm"
            confirmation={`주문 ${order.number}의 토스 결제 ${number(order.amount)}원을 전액 취소할까요?`}>
            <input type="hidden" name="number" value={order.number} />
          </ActionForm>}
        </div>}
        {transitions.length > 0 && <ActionForm action={changeOrder} label="저장" className="order-form" size="sm">
          <input type="hidden" name="number" value={order.number} />
          <label>처리<select name="status" defaultValue="">
            <option value="">상태 그대로</option>
            {transitions.map((status) => <option value={status} key={status}>{actionLabels[status] ?? orderActions[status as keyof typeof orderActions]}</option>)}
          </select></label>
          <label>택배사<input name="carrier" defaultValue={order.carrier} maxLength={80} placeholder="CJ대한통운" /></label>
          <label>송장번호<input name="tracking" defaultValue={order.tracking_number} maxLength={100} placeholder="숫자만" /></label>
          {!order.toss_profile && <label className="check confirm"><input type="checkbox" name="confirm" /> 취소·환불이면 체크 <span className="hint">(실제 환불 후 기록)</span></label>}
        </ActionForm>}
      </article>; })}</div>}
  </>;
}

/* ───────────── CS 문의함 ───────────── */

async function Inquiries({ view }: { view: string }) {
  const inquiries: Inquiry[] = await adminInquiries();
  const pending = inquiries.filter((i) => i.status === "pending").length;
  const current = view === "all" || view === "answered" ? view : "pending";
  const list = inquiries.filter((i) => current === "all" ? true : i.status === current);
  return <>
    <PageHead title="CS 문의함" description={tabs.inquiries.description} />
    <div className="toolbar bare"><nav className="segmented" aria-label="문의 필터">
      {[["pending", "답변 대기", pending], ["answered", "답변 완료", inquiries.length - pending], ["all", "전체", inquiries.length]].map(([key, label, count]) =>
        <Link key={key} href={key === "pending" ? "/admin?tab=inquiries" : `/admin?tab=inquiries&view=${key}`} aria-current={key === current ? "true" : undefined}>{label}<span className="count">{number(count)}</span></Link>)}
    </nav></div>
    {list.length === 0 ? <section className="card"><Empty icon="check" title={current === "pending" ? "답변할 문의가 없어요" : "문의가 없어요"}>{current === "pending" && "밀린 문의를 모두 처리했어요."}</Empty></section> :
      <div className="inquiry-list">{list.map((entry) => <article className="card inquiry" key={entry.id}>
        <header className="inquiry-head">
          <span className="avatar">{entry.customer_name.slice(0, 1) || "?"}</span>
          <div className="who"><strong>{entry.customer_name || "연락처 미입력 손님"}</strong>
            <span className="sub mono">{entry.phone || "챗봇에서 연락처를 남기지 않았어요"}</span></div>
          <div className="meta"><Pill tone="gray">{entry.source === "chatbot" ? "상담원" : "문의 폼"}</Pill>
            {entry.status === "answered" ? <Pill tone="green">답변 완료</Pill> : <Pill tone="amber">답변 대기</Pill>}
            <span className="sub">{date(entry.created_at)}</span></div>
        </header>
        <p className="bubble">{entry.message}</p>
        {!!entry.transcript?.length && <details className="transcript" open={entry.status === "pending"}>
          <summary>상담원과 나눈 대화 {number(entry.transcript.length)}줄</summary>
          <ol>{entry.transcript.map((line, index) => <li key={index} className={`line ${line.role}`}>
            <span className="who">{line.role === "customer" ? "손님" : "상담원"}</span><p>{line.text}</p>
          </li>)}</ol>
        </details>}
        <ActionForm action={changeInquiry} label="답변 저장" className="reply-form" size="sm">
          <input type="hidden" name="id" value={entry.id} />
          <label><span className="sr-only">답변</span><textarea name="reply" rows={3} defaultValue={entry.reply} maxLength={4000} placeholder="답변을 적어 두세요. 손님에게 자동으로 보내지지는 않아요." /></label>
          <label className="inline-select">상태<select name="status" aria-label="문의 상태" defaultValue={entry.status === "pending" ? "answered" : entry.status}><option value="answered">답변 완료</option><option value="pending">대기로 두기</option></select></label>
        </ActionForm>
        {entry.reply.trim() && <div className="inquiry-teach">
          <Link className="btn btn-secondary btn-sm" href={`/admin?tab=knowledge&teach=${entry.id}#card-editor`}>챗봇에게 가르치기</Link>
        </div>}
      </article>)}</div>}
  </>;
}

/* ───────────── 틀 ───────────── */

function Logo() {
  return <span className="logo"><img src="/favicon.svg" alt="" width={34} height={34} /><span><strong>{brand.name}</strong><small>관리자</small></span></span>;
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ tab?: string; saved?: string; view?: string; edit?: string; teach?: string; missed?: string; page?: string }> }) {
  if (!await hasAdminSession()) {
    return <main className="login-screen">
      <div className="login-card">
        <Logo />
        <h1>관리자 로그인</h1>
        <p className="muted">상품·주문·문의를 관리하려면 비밀번호를 입력하세요.</p>
        {adminConfigured()
          ? <ActionForm action={login} label="로그인" className="login-form"><label>비밀번호<input type="password" name="password" required autoComplete="current-password" autoFocus /></label></ActionForm>
          : <p className="banner warn">관리자 로그인을 열려면 ADMIN_PASSWORD를 설정해 주세요.</p>}
        <Link className="text-link center" href="/"><Icon name="back" size={14} />가게로 돌아가기</Link>
      </div>
    </main>;
  }

  const { tab, saved, view = "all", edit, teach, missed, page } = await searchParams;
  const current: Tab = Object.hasOwn(tabs, tab ?? "") ? tab as Tab : "dashboard";
  let counts: Counts | null = null;
  let content: ReactNode;
  if (!databaseConfigured()) content = <><PageHead title={tabs[current].label} /><p className="banner warn">장부를 연결하려면 DATABASE_URL을 설정하고 <code>npm run db:setup</code>을 실행해 주세요.</p></>;
  else {
    // 사이드바 숫자와 탭 내용을 동시에 읽는다(차례로 읽으면 장부 왕복이 한 번 더 늘어난다).
    const countsRequest: Promise<Counts | null> = adminCounts().catch(() => null);
    try {
      switch (current) {
        case "products": content = await Products({ saved: saved === "1", view, edit }); break;
        case "inventory": content = await Inventory({ view }); break;
        case "orders": content = await Orders({ view }); break;
        case "blog": content = <><PageHead title={tabs.blog.label} description={tabs.blog.description} /><BlogAdmin edit={edit} isNew={view === "new"} saved={saved === "1"} /></>; break;
        case "knowledge": content = <><PageHead title={tabs.knowledge.label} description={tabs.knowledge.description} />{await Knowledge({ view, page, saved: saved === "1", edit, teach, missed })}</>; break;
        case "inquiries": content = await Inquiries({ view }); break;
        default: content = <><PageHead title="대시보드" description={tabs.dashboard.description} />{await Dashboard()}</>;
      }
    } catch (error) {
      content = <><PageHead title={tabs[current].label} /><p className="banner err" role="alert">{shopErrorMessage(error, "장부를 열 수 없습니다. 데이터베이스 연결을 확인해 주세요.")}</p></>;
    }
    counts = await countsRequest;
  }
  const badges: Partial<Record<Tab, number>> = counts ? {
    orders: Number(counts.awaiting_payment) + Number(counts.to_ship),
    inquiries: Number(counts.inquiries),
    inventory: Number(counts.low_options),
  } : {};

  return <div className="admin-app">
    <NavProgress />
    <aside className="sidebar">
      <Link href="/admin" className="sidebar-brand"><Logo /></Link>
      <nav className="side-nav" aria-label="관리 메뉴">
        {(Object.keys(tabs) as Tab[]).map((key) => <Link key={key} href={key === "dashboard" ? "/admin" : `/admin?tab=${key}`} aria-current={key === current ? "page" : undefined}>
          <Icon name={tabs[key].icon} /><span>{tabs[key].label}</span>{!!badges[key] && <span className="badge">{badges[key]}</span>}
        </Link>)}
      </nav>
      <div className="side-foot">
        <Link href="/" target="_blank"><Icon name="store" /><span>가게 보기</span></Link>
        <form action={logout}><button type="submit"><Icon name="logout" /><span>로그아웃</span></button></form>
      </div>
    </aside>
    <main className="main">{content}</main>
  </div>;
}

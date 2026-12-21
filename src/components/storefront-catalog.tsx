"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type Product = { id: string; name: string; description: string; poster_url: string | null; price_twd: number; unit_label: string; unit_step: number };
type Drop = { id: string; title: string; fulfillment_mode: "europe" | "local"; products: Product[] };
type CartLine = { product: Product; quantity: number };
const money = (amount: number) => `NT$ ${new Intl.NumberFormat("zh-TW").format(amount)}`;
const SHIPPING = 60;
const precision = (value: number) => Number(value.toFixed(4));

export function StorefrontCatalog({ drop }: { drop: Drop | null }) {
  const router = useRouter();
  const [cart, setCart] = useState<Record<string, CartLine>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [lineName, setLineName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isLocal = drop?.fulfillment_mode === "local";
  const lines = Object.values(cart);
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  const estimate = useMemo(() => lines.reduce((sum, line) => sum + line.product.price_twd * line.quantity, 0), [lines]);

  function add(product: Product) {
    setCart((current) => { const existing = current[product.id]; return { ...current, [product.id]: { product, quantity: precision((existing?.quantity ?? 0) + product.unit_step) } }; });
    setCartOpen(true);
  }
  function adjust(productId: string, direction: -1 | 1) {
    setCart((current) => { const existing = current[productId]; if (!existing) return current; const next = precision(existing.quantity + direction * existing.product.unit_step); if (next <= 0) { const { [productId]: _removed, ...rest } = current; return rest; } return { ...current, [productId]: { ...existing, quantity: next } }; });
  }
  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!drop || !lines.length) return;
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get("email")).trim();
    const email_confirmation = String(fields.get("email_confirmation")).trim();
    if (email !== email_confirmation) { setError("兩次輸入的電子郵件不一致。"); return; }
    const marketing = fields.has("marketing");
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ drop_id: drop.id, line_name: lineName, email, email_confirmation, marketing, items: lines.map(({ product, quantity }) => ({ product_id: product.id, quantity })) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "訂單建立失敗，請稍後再試。");
      router.push(`/order/${encodeURIComponent(result.order_code)}`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "訂單建立失敗，請稍後再試。"); setBusy(false); }
  }

  return <>
    {drop ? <><section id="collection" className="mx-auto max-w-[1440px] px-5 pb-7 pt-6 sm:px-8 sm:pt-8 lg:px-14"><p className="eyebrow text-olive">{isLocal ? "IN STOCK / READY TO SHIP IN TAIWAN" : "THE CURRENT EDIT / OPEN FOR ORDERS"}</p><div className="mt-3 flex flex-wrap items-end justify-between gap-4"><div><h2 className="font-serif text-3xl tracking-tight sm:text-4xl">{drop.title}</h2><p className="mt-3 max-w-2xl text-sm leading-6 text-muted">{isLocal ? "現貨在台，確認訂單後即可安排 7-ELEVEN 店到店寄送。" : "從歐洲街角與獨立小店，替你慢慢挑選值得長久使用的日常物件。"}</p></div>{drop.products.length > 0 && <span className="text-xs text-muted">{drop.products.length} 件{isLocal ? "台灣現貨" : "本期選品"}</span>}</div></section>
      {drop.products.length ? <section className="border-y border-line bg-[#f1efe9]"><div className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 sm:py-12 lg:px-14"><div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-10 lg:grid-cols-4">{drop.products.map((product) => <article key={product.id} className="min-w-0"><div className="poster-image relative overflow-hidden bg-[#dedbd2]" role="img" aria-label={product.name} style={product.poster_url ? { backgroundImage: `url('${product.poster_url}')` } : undefined}>{!product.poster_url && <div className="absolute inset-0 grid place-items-center"><span className="font-serif text-4xl text-ink/20">lisa.</span></div>}<span className="absolute left-2 top-2 bg-paper/90 px-2 py-1 text-[9px] tracking-[.12em] sm:left-3 sm:top-3">{isLocal ? "TAIWAN STOCK" : "EUROPE PICK"}</span></div><div className="pt-3 sm:pt-4"><h3 className="line-clamp-2 min-h-10 text-xs font-medium sm:text-sm">{product.name}</h3><p className="mt-1 line-clamp-3 min-h-[3.5rem] text-[10px] leading-5 text-muted sm:text-xs">{product.description || (isLocal ? "台灣現貨，準備為你寄出。" : "由 LISA 從歐洲細心挑選。")}</p><div className="mt-2 flex flex-wrap items-center justify-between gap-2"><p className="text-xs tracking-wide sm:text-sm">{money(product.price_twd)} <span className="text-[10px] text-muted">/ {product.unit_label}</span></p><button type="button" onClick={() => add(product)} className="min-h-10 border border-ink px-3 text-[10px] tracking-wide transition hover:bg-ink hover:text-paper sm:px-4 sm:text-xs">加入</button></div>{product.unit_step !== 1 && <p className="mt-1 text-[10px] text-muted">每次增加 {product.unit_step} {product.unit_label}</p>}</div></article>)}</div></div></section> : <EmptyState local={isLocal} />}</> : <EmptyState local={isLocal} />}

    {count > 0 && <button type="button" onClick={() => setCartOpen(true)} className="fixed bottom-4 right-4 z-30 flex min-h-12 items-center gap-4 bg-ink px-5 text-xs tracking-wide text-paper shadow-lg sm:bottom-7 sm:right-7">查看購物袋 <span className="border-l border-white/30 pl-4">{count} 件 · 含運 {money(Math.round(estimate) + SHIPPING)}</span></button>}
    {cartOpen && <div className="fixed inset-0 z-40" role="presentation"><button type="button" className="absolute inset-0 h-full w-full bg-ink/40" aria-label="關閉購物袋" onClick={() => setCartOpen(false)} /><aside role="dialog" aria-modal="true" aria-labelledby="cart-title" className="absolute inset-x-0 bottom-0 max-h-[92dvh] overflow-y-auto border-t border-line bg-paper p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-full sm:max-w-lg sm:border-l sm:border-t-0 sm:p-8"><div className="flex items-start justify-between"><div><p className="eyebrow text-clay">YOUR SELECTION</p><h2 id="cart-title" className="mt-2 font-serif text-3xl">購物袋</h2><p className="mt-2 text-xs text-muted">{isLocal ? "台灣現貨 · 7-ELEVEN 店到店" : "歐洲選品 · 預購代買"}</p></div><button type="button" onClick={() => setCartOpen(false)} className="min-h-10 min-w-10 border border-line text-xl" aria-label="關閉">×</button></div>
      {lines.length ? <><div className="mt-6 divide-y divide-line border-y border-line">{lines.map(({ product, quantity }) => <div key={product.id} className="flex gap-4 py-4"><div className="poster-image h-24 w-[4.8rem] shrink-0 bg-[#dedbd2]" style={product.poster_url ? { backgroundImage: `url('${product.poster_url}')` } : undefined} /><div className="min-w-0 flex-1"><p className="line-clamp-2 text-sm">{product.name}</p><p className="mt-1 text-xs text-muted">{money(product.price_twd)} / {product.unit_label}</p><div className="mt-3 inline-flex items-center border border-line"><button type="button" aria-label={`減少${product.name}`} onClick={() => adjust(product.id, -1)} className="min-h-9 min-w-9">−</button><span className="min-w-12 text-center text-xs">{quantity}</span><button type="button" aria-label={`增加${product.name}`} onClick={() => adjust(product.id, 1)} className="min-h-9 min-w-9">＋</button></div><span className="ml-2 text-[10px] text-muted">{product.unit_label}</span></div><p className="shrink-0 text-xs">{money(Math.round(product.price_twd * quantity))}</p></div>)}</div>
        <form onSubmit={submitOrder} className="mt-6"><label className="block text-xs">LINE 顯示名稱<input required maxLength={80} value={lineName} onChange={(event) => setLineName(event.target.value)} placeholder="請填寫你的 LINE 顯示名稱" className="mt-2 min-h-12 w-full border border-line bg-transparent px-3 text-sm outline-none focus:border-clay" /></label>
          <fieldset className="mt-4 space-y-3 text-xs">
            <legend>訂單通知</legend>
            <p className="leading-5 text-muted">測試模式：請使用模擬信箱。訂單及物流通知僅寄至店主測試信箱。</p>
            <label className="block">電子郵件（必填）<input type="email" name="email" autoComplete="email" required maxLength={254} className="mt-2 min-h-12 w-full border border-line bg-transparent px-3 text-sm" /></label>
            <label className="block">再次輸入電子郵件（必填）<input type="email" name="email_confirmation" autoComplete="off" required maxLength={254} className="mt-2 min-h-12 w-full border border-line bg-transparent px-3 text-sm" /></label>
            <label className="flex gap-2 leading-5"><input type="checkbox" name="marketing" className="size-5 shrink-0" />我願意接收 LISA 新品、開團及優惠通知（選填）</label>
          </fieldset>
          <div className="mt-5 flex justify-between border-t border-line pt-4 text-sm"><span>商品合計</span><strong className="font-medium">{money(Math.round(estimate))}</strong></div>
          <div className="flex justify-between py-3 text-sm"><span>7-ELEVEN 運費（每筆訂單）</span><span>{money(SHIPPING)}</span></div>
          <div className="flex justify-between border-t border-line pt-3"><span>訂單總額</span><strong>{money(Math.round(estimate)+SHIPPING)}</strong></div>
          <p className="mt-2 text-[11px] leading-5 text-muted">{isLocal ? "現貨商品將於台灣以 7-ELEVEN 店到店寄出。" : "金額以建立訂單當下商品價格計算；匯款資訊將於下一步說明。"}</p>{error && <p role="alert" className="mt-3 text-sm text-clay">{error}</p>}<button disabled={busy} className="mt-5 min-h-12 w-full bg-ink px-5 text-xs tracking-[.13em] text-paper disabled:opacity-50">{busy ? "正在建立訂單…" : "確認品項並建立訂單"}</button></form></> : <div className="py-16 text-center"><p className="font-serif text-2xl">購物袋目前是空的</p><button type="button" onClick={() => setCartOpen(false)} className="mt-5 border border-ink px-5 py-3 text-xs">繼續逛逛</button></div>}
    </aside></div>}
  </>;
}

function EmptyState({ local }: { local: boolean }) {
  return <section className="mx-auto max-w-3xl px-5 py-20 text-center sm:py-28"><p className="eyebrow text-olive">{local ? "TAIWAN STOCK" : "A LITTLE PAUSE"}</p><h2 className="mt-4 font-serif text-4xl sm:text-5xl">{local ? "現貨正在整理中。" : "下一檔選品，正在路上。"}</h2><p className="mx-auto mt-5 max-w-md text-sm leading-7 text-muted">{local ? "現貨上架後會在這裡與你見面，歡迎稍後再回來看看。" : "目前沒有開放中的歐洲選品。謝謝你來逛逛，歡迎稍後再回來看看。"}</p><span className="mt-8 inline-block border-t border-line pt-4 text-[10px] tracking-[.15em] text-muted">EUROPE → TAIWAN · LISA</span></section>;
}

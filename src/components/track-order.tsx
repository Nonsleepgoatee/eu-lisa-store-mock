"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { PaymentPickupForm } from "@/components/payment-pickup-form";

type Order = {
  order_code: string;
  total_twd: number; shipping_twd: number;
  payment_status: string;
  fulfillment_status: string;
  active_tracking_source: "none" | "eu" | "tw_711";
  eu_tracking_number: string | null;
  tw_711_tracking_number: string | null;
  status_note: string | null;
  created_at: string;
};
type Item = { product_id: string; name: string; unit_label: string; quantity: number; unit_price_twd: number; item_status: "normal" | "out_of_stock"; is_available: boolean };
type Lookup = { order: Order; items: Item[] };
const money = (amount: number) => `NT$ ${new Intl.NumberFormat("zh-TW").format(amount)}`;

export function TrackOrder({ initialOrderCode = "" }: { initialOrderCode?: string }) {
  const [orderCode, setOrderCode] = useState(initialOrderCode.toUpperCase());
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (initialOrderCode) void lookupOrder(initialOrderCode);
    // Initial query param should trigger only the first lookup.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function lookupOrder(code: string) {
    const normalized = code.trim().toUpperCase();
    if (!/^ORD-[0-9]{8}-[A-F0-9]{4}$/.test(normalized)) {
      setError("請輸入完整訂單編號，例如 ORD-20261129-A1B2。");
      setLookup(null);
      return;
    }
    setBusy(true);
    setError("");
    setLookup(null);
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(normalized)}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "查詢訂單失敗。");
      setLookup(result as Lookup);
      setOrderCode(normalized);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "查詢訂單失敗，請稍後再試。");
    } finally { setBusy(false); }
  }

  function submitLookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void lookupOrder(orderCode);
  }

  const activeTracking = lookup?.order.active_tracking_source === "eu"
    ? { label: "European Carrier Tracking", number: lookup.order.eu_tracking_number }
    : lookup?.order.active_tracking_source === "tw_711"
      ? { label: "7-11 Store-to-Store Tracking", number: lookup.order.tw_711_tracking_number }
      : null;

  return (
    <main className="mx-auto min-h-[70vh] max-w-3xl px-5 py-10 sm:px-8 sm:py-16">
      <p className="eyebrow text-olive">Hygge / ORDER TRACKING</p>
      <h1 className="mt-3 font-serif text-4xl sm:text-5xl">訂單查詢</h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-muted">輸入你的單一訂單編號，即可查看付款與配送進度。</p>
      <form onSubmit={submitLookup} className="mt-7 flex flex-col gap-3 border border-line bg-white/30 p-4 sm:flex-row sm:p-5">
        <label className="sr-only" htmlFor="order-code">訂單編號</label>
        <input id="order-code" required maxLength={17} autoCapitalize="characters" autoComplete="off" spellCheck={false} value={orderCode} onChange={(event) => setOrderCode(event.target.value.toUpperCase())} placeholder="ORD-YYYYMMDD-XXXX" className="min-h-12 min-w-0 flex-1 border border-line bg-transparent px-3 text-sm uppercase outline-none focus:border-clay" />
        <button disabled={busy} className="min-h-12 bg-ink px-6 text-xs tracking-[.13em] text-paper disabled:opacity-50">{busy ? "查詢中…" : "查詢訂單"}</button>
      </form>
      {error && <p role="alert" className="mt-4 text-sm text-clay">{error}</p>}

      {lookup && <section className="mt-9">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
          <div><p className="eyebrow text-clay">ORDER NUMBER</p><h2 className="mt-2 font-serif text-2xl">{lookup.order.order_code}</h2></div>
          <StatusBadge status={lookup.order.payment_status} />
        </div>

        <ProgressStepper order={lookup.order} />

        {(lookup.order.fulfillment_status === "out_of_stock" || lookup.order.payment_status === "refund_needed" || lookup.order.payment_status === "refunded" || lookup.items.some((item) => item.item_status === "out_of_stock" || !item.is_available)) && <div className="mt-5 flex flex-wrap gap-2">
          {lookup.order.fulfillment_status === "out_of_stock" && <StatusBadge status="out_of_stock" />}
          {lookup.order.payment_status === "refund_needed" && <StatusBadge status="refund_needed" />}
          {lookup.order.payment_status === "refunded" && <StatusBadge status="refunded" />}
          {lookup.items.some((item) => item.item_status === "out_of_stock" || !item.is_available) && <StatusBadge status="item_out_of_stock" />}
        </div>}

        <section className="mt-7 border border-line p-5 sm:p-7">
          <div className="flex justify-between gap-4"><h3 className="font-serif text-2xl">訂購商品</h3><span className="text-xs text-muted">商品合計</span></div>
          <div className="mt-4 divide-y divide-line border-y border-line">
            {lookup.items.map((item) => <div key={item.product_id} className="flex justify-between gap-4 py-4 text-sm">
              <div className="min-w-0"><p>{item.name}</p><p className="mt-1 text-xs text-muted">{item.quantity} {item.unit_label} × {money(item.unit_price_twd)}</p>
                {(item.item_status === "out_of_stock" || !item.is_available) && <span className="mt-2 inline-flex border border-clay/40 bg-clay/5 px-2 py-1 text-[10px] text-clay">商品缺貨</span>}
              </div><p className="shrink-0">{money(Math.round(item.quantity * item.unit_price_twd))}</p>
            </div>)}
          </div>
          <p className="flex justify-between pt-4 text-sm"><span>訂單總額（含運費 {money(lookup.order.shipping_twd)}）</span><strong className="font-medium">{money(lookup.order.total_twd)}</strong></p>
        </section>

        {activeTracking?.number && <section className="mt-5 border border-line bg-white/30 p-5 sm:p-6"><p className="eyebrow text-olive">ACTIVE TRACKING</p><h3 className="mt-2 text-sm">{activeTracking.label}</h3><p className="mt-2 break-all font-mono text-sm">{activeTracking.number}</p></section>}
        {lookup.order.status_note && <section className="mt-5 border-l-2 border-clay bg-[#f1efe9] p-4"><p className="eyebrow text-clay">STORE UPDATE</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{lookup.order.status_note}</p></section>}

        {lookup.order.payment_status !== "confirmed" && lookup.order.payment_status !== "refunded" && lookup.order.payment_status !== "refund_needed" && <section id="payment-info" className="mt-8 scroll-mt-6"><p className="eyebrow text-olive">PAYMENT / PICKUP</p><h3 className="mt-2 font-serif text-2xl">回填匯款與取貨資料</h3><PaymentPickupForm orderCode={lookup.order.order_code} initialStatus={lookup.order.payment_status} /></section>}
        <div className="mt-6 text-center"><Link href={`/order/${encodeURIComponent(lookup.order.order_code)}`} className="text-xs underline underline-offset-4">查看訂單與匯款資訊 ↗</Link></div>
      </section>}
    </main>
  );
}

function StatusBadge({ status }: { status: string }) {
  const labels: Record<string, string> = {
    pending_wire: "等待匯款",
    last5_submitted: "已提交匯款末五碼",
    confirmed: "付款已確認",
    refund_needed: "待退款",
    refunded: "已退款",
    out_of_stock: "訂單缺貨",
    item_out_of_stock: "部分商品缺貨",
  };
  const alert = ["refund_needed", "refunded", "out_of_stock", "item_out_of_stock"].includes(status);
  return <span className={`inline-flex border px-2.5 py-1 text-[10px] ${alert ? "border-clay/40 bg-clay/5 text-clay" : "border-olive/30 bg-olive/5 text-olive"}`}>{labels[status] ?? status}</span>;
}

function ProgressStepper({ order }: { order: Order }) {
  const steps = ["Order Placed", "Payment Confirmed", "Ordered from Europe", "In Transit to Taiwan", "Arrived in Taiwan", "Shipped to 7-11"];
  const stageByFulfillment: Record<string, number> = {
    in_gathering_cart: 0,
    ordered_eu: 2,
    in_transit_eu_tw: 3,
    arrived_tw: 4,
    shipped_711: 5,
    out_of_stock: 0,
  };
  let current = stageByFulfillment[order.fulfillment_status] ?? 0;
  if (order.payment_status === "confirmed") current = Math.max(current, 1);
  return <section className="mt-7 border border-line p-5 sm:p-7" aria-label="訂單配送進度">
    <p className="eyebrow text-olive">ORDER PROGRESS</p>
    <ol className="mt-5 space-y-0">
      {steps.map((step, index) => {
        const complete = index < current;
        const currentStep = index === current;
        return <li key={step} className="relative flex min-h-12 gap-4">
          {index < steps.length - 1 && <span className={`absolute left-[11px] top-6 h-full w-px ${complete ? "bg-olive" : "bg-line"}`} aria-hidden="true" />}
          <span className={`relative z-10 mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[10px] ${complete ? "border-olive bg-olive text-paper" : currentStep ? "border-clay bg-clay text-paper" : "border-line bg-paper text-muted"}`} aria-hidden="true">{complete ? "✓" : index + 1}</span>
          <span className={`pb-5 text-sm ${currentStep ? "font-medium text-ink" : complete ? "text-olive" : "text-muted"}`}>{step}{currentStep && <span className="ml-2 text-[10px] text-clay">目前進度</span>}</span>
        </li>;
      })}
    </ol>
  </section>;
}

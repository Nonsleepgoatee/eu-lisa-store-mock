"use client";

import { useState } from "react";
import Link from "next/link";
import { PaymentPickupForm } from "@/components/payment-pickup-form";

type Order = { order_code: string; total_twd: number; shipping_twd: number; payment_status: string; created_at: string };
type Item = { product_id: string; quantity: number; unit_price_twd: number; name: string; unit_label: string };
const money = (amount: number) => `NT$ ${new Intl.NumberFormat("zh-TW").format(amount)}`;

export function OrderDetails({ order, items, bank }: { order: Order; items: Item[]; bank: { code: string; account: string; accountName: string } }) {
  const [copied, setCopied] = useState(false);
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(order.order_code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch { setCopied(false); }
  }

  return (
    <main className="mx-auto min-h-[70vh] max-w-3xl px-5 py-10 sm:px-8 sm:py-16">
      <p className="eyebrow text-olive">Hygge / ORDER CONFIRMATION</p>
      <div className="mt-4 border border-line bg-white/30 p-5 sm:p-8">
        <p className="text-xs tracking-wide text-muted">你的訂單編號</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="font-serif text-3xl tracking-wide sm:text-4xl">{order.order_code}</h1>
          <button type="button" onClick={copyCode} className="min-h-10 border border-line px-3 text-xs hover:border-clay" aria-label="複製訂單編號">{copied ? "已複製 ✓" : "複製"}</button>
        </div>
        <p className="mt-3 text-sm leading-6 text-muted">訂單已建立。請依下方資訊完成匯款，並回填匯款末五碼與超商取貨資料。</p>
      </div>

      <section className="mt-8 border-b border-line pb-7">
        <h2 className="font-serif text-2xl">訂購明細</h2>
        <div className="mt-4 divide-y divide-line border-y border-line">
          {items.map((item) => <div key={item.product_id} className="flex justify-between gap-4 py-4 text-sm">
            <div><p>{item.name}</p><p className="mt-1 text-xs text-muted">{item.quantity} {item.unit_label} × {money(item.unit_price_twd)}</p></div>
            <p className="shrink-0">{money(Math.round(item.quantity * item.unit_price_twd))}</p>
          </div>)}
        </div>
        <div className="flex justify-between py-4 text-sm"><span>商品合計</span><strong className="font-medium">{money(order.total_twd - order.shipping_twd)}</strong></div>
        <div className="flex justify-between pb-4 text-sm"><span>7-ELEVEN 運費</span><span>{money(order.shipping_twd)}</span></div>
        <div className="flex justify-between border-t border-line pt-4"><span>訂單總額</span><strong>{money(order.total_twd)}</strong></div>
      </section>

      <section className="mt-8 border border-line p-5 sm:p-7">
        <p className="eyebrow text-clay">BANK TRANSFER</p>
        <h2 className="mt-2 font-serif text-2xl">台灣銀行轉帳資訊</h2>
        <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-3">
          <div><dt className="text-xs text-muted">銀行代碼</dt><dd className="mt-1">{bank.code || "請聯繫店主確認"}</dd></div>
          <div><dt className="text-xs text-muted">匯款帳號</dt><dd className="mt-1 break-all">{bank.account || "請聯繫店主確認"}</dd></div>
          <div><dt className="text-xs text-muted">戶名</dt><dd className="mt-1">{bank.accountName || "請聯繫店主確認"}</dd></div>
        </dl>
        <p className="mt-5 border-l-2 border-olive pl-3 text-xs leading-5 text-muted">請匯款 {money(order.total_twd)}，並保留轉帳紀錄。對帳完成後將更新付款狀態。</p>
      </section>

      <section id="payment-info" className="mt-10 scroll-mt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="eyebrow text-olive">NEXT / PAYMENT DETAILS</p><h2 className="mt-2 font-serif text-2xl">回填匯款與取貨資料</h2></div>
          <Link href={`/track?order=${encodeURIComponent(order.order_code)}`} className="text-xs underline underline-offset-4">前往查詢訂單 ↗</Link>
        </div>
        <PaymentPickupForm orderCode={order.order_code} initialStatus={order.payment_status} />
      </section>
      <div className="mt-8 text-center text-xs text-muted"><Link href={`/track?order=${encodeURIComponent(order.order_code)}`} className="underline underline-offset-4">查看訂單物流狀態</Link></div>
    </main>
  );
}

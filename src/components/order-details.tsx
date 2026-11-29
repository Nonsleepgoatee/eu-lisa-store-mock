"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";

type Order = {
  id: string;
  order_code: string;
  line_name: string;
  total_twd: number;
  payment_status: string;
  payment_last5: string | null;
  created_at: string;
};
type Item = { product_id: string; quantity: number; unit_price_twd: number; name: string; unit_label: string };

const money = (amount: number) => `NT$ ${new Intl.NumberFormat("zh-TW").format(amount)}`;

export function OrderDetails({ order, items, bank }: { order: Order; items: Item[]; bank: { code: string; account: string; accountName: string } }) {
  const [copied, setCopied] = useState(false);
  const [lineName, setLineName] = useState("");
  const [last5, setLast5] = useState(order.payment_last5 ?? "");
  const [recipientName, setRecipientName] = useState("");
  const [storeName, setStoreName] = useState("");
  const [storeCode, setStoreCode] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(order.order_code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch { setCopied(false); }
  }

  async function submitPaymentInfo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(order.order_code)}/payment-info`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ line_name: lineName, payment_last5: last5, recipient_name: recipientName, store_name: storeName, store_code: storeCode }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "資料送出失敗，請稍後再試。");
      setMessage("資料已收到，感謝你！我們確認匯款後會更新訂單狀態。 ");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "資料送出失敗，請稍後再試。");
    } finally { setBusy(false); }
  }

  const confirmed = order.payment_status === "confirmed";

  return (
    <main className="mx-auto min-h-[70vh] max-w-3xl px-5 py-10 sm:px-8 sm:py-16">
      <p className="eyebrow text-olive">LISA / ORDER CONFIRMATION</p>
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
        <div className="flex justify-between py-4 text-sm"><span>商品合計</span><strong className="font-medium">{money(order.total_twd)}</strong></div>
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
        {confirmed ? <p className="mt-5 border border-olive/30 bg-olive/5 p-4 text-sm leading-6">此訂單匯款已確認。如需修改取貨資料，請透過 LINE 聯繫我們。</p> : <form onSubmit={submitPaymentInfo} className="mt-5 grid gap-4 border border-line p-5 sm:grid-cols-2 sm:p-7">
          <label className="text-xs">LINE 顯示名稱（訂單核對）<input required maxLength={80} value={lineName} onChange={(e) => setLineName(e.target.value)} className="mt-2 min-h-12 w-full border border-line bg-transparent px-3 text-sm outline-none focus:border-clay" /></label>
          <label className="text-xs">匯款帳號末五碼<input required inputMode="numeric" pattern="[0-9]{5}" maxLength={5} value={last5} onChange={(e) => setLast5(e.target.value.replace(/\D/g, "").slice(0, 5))} className="mt-2 min-h-12 w-full border border-line bg-transparent px-3 text-sm outline-none focus:border-clay" placeholder="12345" /></label>
          <label className="text-xs">取貨人姓名<input required maxLength={100} value={recipientName} onChange={(e) => setRecipientName(e.target.value)} className="mt-2 min-h-12 w-full border border-line bg-transparent px-3 text-sm outline-none focus:border-clay" /></label>
          <label className="text-xs">7-ELEVEN 門市名稱<input required maxLength={120} value={storeName} onChange={(e) => setStoreName(e.target.value)} className="mt-2 min-h-12 w-full border border-line bg-transparent px-3 text-sm outline-none focus:border-clay" /></label>
          <label className="text-xs sm:col-span-2">7-ELEVEN 門市代碼／地址<input required maxLength={200} value={storeCode} onChange={(e) => setStoreCode(e.target.value)} className="mt-2 min-h-12 w-full border border-line bg-transparent px-3 text-sm outline-none focus:border-clay" /></label>
          {message && <p role="status" className="text-sm leading-6 text-olive sm:col-span-2">{message}</p>}
          <button disabled={busy} className="min-h-12 bg-ink px-5 text-xs tracking-[.13em] text-paper disabled:opacity-50 sm:col-span-2">{busy ? "送出中…" : "送出匯款與取貨資料"}</button>
          <p className="text-[11px] leading-5 text-muted sm:col-span-2">收件姓名與門市資料會以 AES-256-GCM 加密後儲存。</p>
        </form>}
      </section>
      <div className="mt-8 text-center text-xs text-muted"><Link href="/track" className="underline underline-offset-4">查看訂單物流狀態</Link></div>
    </main>
  );
}

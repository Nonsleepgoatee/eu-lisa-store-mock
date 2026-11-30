"use client";

import { FormEvent, useState } from "react";

const fieldClass = "mt-2 min-h-12 w-full border border-line bg-transparent px-3 text-sm outline-none focus:border-clay";

export function PaymentPickupForm({ orderCode, initialStatus }: { orderCode: string; initialStatus: string }) {
  const [last5, setLast5] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [store711, setStore711] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitted = initialStatus === "last5_submitted";
  const locked = ["confirmed", "refund_needed", "refunded"].includes(initialStatus);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(""); setIsError(false);
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(orderCode)}/confirm`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ payment_last5: last5, recipient_name: recipientName, store_711: store711 }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "資料送出失敗，請稍後再試。");
      setMessage("資料已安全送出，感謝你！我們確認匯款後會更新訂單狀態。");
    } catch (error) { setIsError(true); setMessage(error instanceof Error ? error.message : "資料送出失敗，請稍後再試。"); }
    finally { setBusy(false); }
  }

  if (locked) return <p className="mt-5 border border-olive/30 bg-olive/5 p-4 text-sm leading-6">此訂單目前不需要提交匯款資料。如有疑問，請透過 LINE 聯繫我們。</p>;
  return <form onSubmit={submit} className="mt-5 grid gap-4 border border-line p-5 sm:grid-cols-2 sm:p-7">
    {submitted && <p className="border border-olive/30 bg-olive/5 p-3 text-sm leading-6 sm:col-span-2">我們已收到你先前提交的資料。如需更新，重新填寫並送出即可。</p>}
    <label className="text-xs">匯款帳號末五碼<input required inputMode="numeric" autoComplete="off" pattern="[0-9]{5}" maxLength={5} value={last5} onChange={(event) => setLast5(event.target.value.replace(/\D/g, "").slice(0, 5))} placeholder="12345" className={fieldClass} /></label>
    <label className="text-xs">7-ELEVEN 取貨人姓名<input required maxLength={100} autoComplete="name" value={recipientName} onChange={(event) => setRecipientName(event.target.value)} className={fieldClass} /></label>
    <div className="sm:col-span-2"><p className="text-xs">選擇 7-ELEVEN 取貨門市</p><p className="mt-2 text-xs leading-5 text-muted">使用 7-ELEVEN 官方 i地圖搜尋地址、郵遞區號或門市名稱。選定後，請將門市名稱與店號貼到下方。</p><a href="https://emap.pcsc.com.tw/" target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-11 items-center border border-ink px-4 text-xs transition hover:bg-ink hover:text-paper">開啟 7-ELEVEN 官方門市地圖 ↗</a></div>
    <label className="text-xs sm:col-span-2">門市名稱與店號<input required maxLength={250} value={store711} onChange={(event) => setStore711(event.target.value)} placeholder="例如：台北○○門市（店號 123456）" className={fieldClass} /><span className="mt-1 block text-[11px] text-muted">請依官方地圖顯示資料填寫，方便我們核對門市。</span></label>
    {message && <p role="status" className={`text-sm leading-6 sm:col-span-2 ${isError ? "text-clay" : "text-olive"}`}>{message}</p>}
    <button disabled={busy} className="min-h-12 bg-ink px-5 text-xs tracking-[.13em] text-paper disabled:opacity-50 sm:col-span-2">{busy ? "送出中…" : submitted ? "更新匯款與取貨資料" : "送出匯款與取貨資料"}</button>
    <p className="text-[11px] leading-5 text-muted sm:col-span-2">取貨人姓名及門市資料會於伺服器端以 AES-256-GCM 加密後儲存。</p>
  </form>;
}

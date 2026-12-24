"use client";
import { PickCart } from "@/components/pick-cart";
import { GalleryEditor } from "@/components/gallery";
import { collections } from "@/lib/collections";


import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

type Section = "drops" | "gathering" | "orders";
type Drop = { fulfillment_mode:string; id: string; title: string; status: string; created_at?: string };
type Product = { supplier_url:string|null; supplier_tags:string[]; supplier_id:string|null; image_urls:string[]; collection_label:string; id: string; drop_id: string; name: string; description: string; poster_url: string | null; price_twd: number; unit_label: string; unit_step: number; is_available: boolean };
type Item = { id: string; product_id: string; name: string; unit_label: string; quantity: number; unit_price_twd: number; item_status: string };
type Order = { id: string; order_code: string; drop_id: string; line_name: string; total_twd: number; payment_last5: string | null; payment_status: string; fulfillment_status: string; eu_tracking_number: string | null; tw_711_tracking_number: string | null; active_tracking_source: string; status_note: string | null; created_at: string; items: Item[]; packing?: { recipient_name: string; store_711: string } };
const money = (value: number) => `NT$ ${new Intl.NumberFormat("zh-TW").format(value)}`;
const inputClass = "mt-1 min-h-11 w-full border border-line bg-transparent px-3 text-sm outline-none focus:border-clay";

export function AdminWorkspace({ section }: { section: Section }) {
  const [drops, setDrops] = useState<Drop[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState(section === "gathering" ? "gathering" : "all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [packing, setPacking] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [uploading,setUploading]=useState(false);
  const [version,setVersion] = useState(0);
  const [editing, setEditing] = useState<Product | null>(null);

  const loadCatalog = useCallback(async () => {
    const response = await fetch("/api/admin/drops", { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    setDrops(result.drops);
    setProducts(result.products);
  }, []);
  const loadOrders = useCallback(async () => {
    const params = new URLSearchParams();
    if (section === "gathering") params.set("status", "gathering");
    else if (section === "orders" && filter !== "all") params.set("status", filter);
    if (section === "orders" && packing) params.set("packing", "true");
    const response = await fetch(`/api/admin/orders?${params}`, { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    setOrders(result.orders);
  }, [filter, packing, section]);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      setLoading(true);
      try {
        if (section === "drops") await loadCatalog();
        else await loadOrders();
      } catch (error) { if (alive) setNotice(error instanceof Error ? error.message : "載入失敗。"); }
      finally { if (alive) setLoading(false); }
    };
    void load();
    return () => { alive = false; };
  }, [loadCatalog, loadOrders, section]);

  const selectedGathering = useMemo(() => orders.filter((order) => selected.includes(order.id) && order.fulfillment_status === "in_gathering_cart"), [orders, selected]);
  const aggregated = useMemo(() => {
    const totals = new Map<string, { name: string; unit: string; quantity: number }>();
    for (const order of selectedGathering) for (const item of order.items) {
      const current = totals.get(item.product_id) ?? { name: item.name, unit: item.unit_label, quantity: 0 };
      current.quantity += item.quantity;
      totals.set(item.product_id, current);
    }
    return [...totals.values()];
  }, [selectedGathering]);

  async function action(path: string, method: string, payload: unknown, success: string) {
    setBusy(true); setNotice("");
    try {
      const response = await fetch(path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "操作失敗。");
      setNotice(success);
      await loadOrders();
      return result;
    } catch (error) { setNotice(error instanceof Error ? error.message : "操作失敗。"); return null; }
    finally { setBusy(false); }
  }

  async function saveDrop(event: FormEvent<HTMLFormElement>) {
    const dropForm=event.currentTarget;
    event.preventDefault(); const form = new FormData(event.currentTarget);
    const result = await action("/api/admin/drops", "POST", { action: "create", title: form.get("title") }, "選品檔已建立。" );
    if (result) { dropForm.reset(); await loadCatalog(); }
  }
  async function setDropStatus(drop: Drop, status: string) {
    const response = await fetch("/api/admin/drops", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "status", id: drop.id, status }) });
    const result = await response.json(); setNotice(response.ok ? "選品檔狀態已更新。" : result.error);
    if (response.ok) await loadCatalog();
  }
  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setNotice("");
    const form = new FormData(event.currentTarget);
    if (editing?.id) { form.set("product_id", editing.id); form.set("existing_poster_url", editing.poster_url ?? ""); }
    try {
      const response = await fetch("/api/admin/products", { method: "POST", body: form });
      const result = await response.json(); if (!response.ok) throw new Error(result.error);
      setVersion(v=>v+1); setNotice("商品已儲存。"); setEditing(null); await loadCatalog();
    } catch (error) { setNotice(error instanceof Error ? error.message : "商品儲存失敗。"); }
    finally { setBusy(false); }
  }
  async function batchPlace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    const result = await action("/api/admin/gathering", "POST", { order_ids: selectedGathering.map((order) => order.id), eu_tracking_number: form.get("tracking"), status_note: form.get("note") }, "已標記採購，選取訂單已移出集貨清單。");
    if (result) { setSelected([]); await loadOrders(); }
  }
  async function orderAction(order: Order, actionName: string, itemId?: string) {
    const result = await action("/api/admin/orders", "PATCH", { action: actionName, order_id: order.id, ...(itemId ? { item_id: itemId } : {}) }, "訂單狀態已更新。");
    if (result && packing) await loadOrders();
  }
  async function saveFulfillment(event: FormEvent<HTMLFormElement>, order: Order) {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    await action("/api/admin/orders", "PATCH", { action: "update_fulfillment", order_id: order.id, fulfillment_status: form.get("fulfillment_status"), eu_tracking_number: form.get("eu_tracking_number"), tw_711_tracking_number: form.get("tw_711_tracking_number"), active_tracking_source: form.get("active_tracking_source"), status_note: form.get("status_note") }, "配送資料已更新。");
  }

  return <main className="mx-auto min-h-[70vh] max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
    <p className="eyebrow text-olive">Hygge / ADMIN WORKSPACE</p>
    <div className="mt-3 flex flex-wrap items-end justify-between gap-4"><div><h1 className="font-serif text-4xl">{section === "drops" ? "選品檔與商品" : section === "gathering" ? "採購集貨" : "訂單與包貨"}</h1><p className="mt-2 text-sm text-muted">安全管理工作區 · 管理操作皆由已驗證的伺服器端處理</p></div><Link href="/admin" className="border border-line px-4 py-3 text-xs hover:border-clay">← 管理總覽</Link></div>
    <nav className="mt-6 flex flex-wrap gap-2 border-y border-line py-3 text-xs">{[["/admin", "總覽"], ["/admin/drops", "選品檔與商品"], ["/admin/gathering", "採購集貨"], ["/admin/orders", "訂單與包貨"]].map(([href, label]) => <Link key={href} href={href} className="border border-line px-3 py-2 hover:border-clay">{label}</Link>)}</nav>
    {notice && <p role="status" className="mt-5 border-l-2 border-olive bg-olive/5 p-3 text-sm">{notice}</p>}
    {section==="drops" && !loading && <PickCart drops={drops} products={products} reload={loadCatalog}/>}
    {loading ? <div className="mt-8 h-48 animate-pulse bg-[#efede7]" /> : section === "drops" ? <section className="mt-8 grid gap-8 lg:grid-cols-[.8fr_1.2fr]">
      <div><form onSubmit={saveDrop} className="border border-line p-5"><p className="eyebrow text-clay">NEW EDIT</p><h2 className="mt-2 font-serif text-2xl">建立選品檔</h2><label className="mt-5 block text-xs">選品檔名稱<input required maxLength={120} name="title" className={inputClass} /></label><button disabled={busy} className="mt-4 min-h-11 w-full bg-ink px-4 text-xs tracking-wide text-paper">建立草稿</button></form>
      <form key={editing?.id ?? version} onSubmit={saveProduct} className="mt-5 space-y-3 border border-line p-5"><p className="eyebrow text-clay">{editing ? "EDIT PRODUCT" : "NEW PRODUCT"}</p><h2 className="font-serif text-2xl">{editing ? "編輯商品" : "新增商品"}</h2><label className="block text-xs">所屬選品檔<select required name="drop_id" defaultValue={editing?.drop_id ?? drops[0]?.id ?? ""} className={inputClass}>{drops.map((drop) => <option key={drop.id} value={drop.id}>{drop.title} · {drop.status}</option>)}</select></label><label className="block text-xs">Scandinavia Design 商品網址<input type="url" name="supplier_url" required={!editing || !!editing.supplier_url} defaultValue={editing?.supplier_url??""} className={inputClass}/></label>
      <label className="block text-xs">供應商標籤（逗號分隔）<input name="supplier_tags" list="supplier-tags" defaultValue={editing?.supplier_tags.join(", ")??""} className={inputClass}/></label>
      <label className="block text-xs">商品名稱<input required maxLength={180} name="name" defaultValue={editing?.name ?? ""} className={inputClass} /></label><label className="block text-xs">商品描述<textarea maxLength={2000} name="description" defaultValue={editing?.description ?? ""} rows={3} className={`${inputClass} py-2`} /></label><div className="grid grid-cols-2 gap-3"><label className="text-xs">價格（TWD）<input required type="number" min="0" step="1" name="price_twd" defaultValue={editing?.price_twd ?? ""} className={inputClass} /></label><label className="text-xs">單位<select name="unit_label" defaultValue={editing?.unit_label ?? "件"} className={inputClass}>{["件", "個", "碼", "公尺", "組"].map((unit) => <option key={unit}>{unit}</option>)}</select></label></div><div className="grid grid-cols-2 gap-3"><label className="text-xs">數量步進<input required type="number" min="0.01" max="100" step="0.01" name="unit_step" defaultValue={editing?.unit_step ?? 1} className={inputClass} /></label><label className="flex items-center gap-2 pt-6 text-xs"><input type="checkbox" name="is_available" value="true" defaultChecked={editing?.is_available ?? true} />可供下單</label></div><GalleryEditor product={editing} busy={busy} onLoading={setUploading} /><div className="flex gap-2"><button disabled={uploading || busy || !drops.length} className="min-h-11 flex-1 bg-ink px-4 text-xs text-paper">{busy ? "儲存中…" : "儲存商品"}</button>{editing && <button type="button" disabled={uploading || busy} onClick={() => setEditing(null)} className="border border-line px-4 text-xs">取消</button>}</div></form></div>
      <div className="space-y-4">{drops.map((drop) => <article key={drop.id} className="border border-line p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="eyebrow text-olive">DROP / {drop.status.toUpperCase()}</p><h2 className="mt-2 font-serif text-2xl">{drop.title}</h2></div><div className="flex flex-wrap gap-2">{drop.status !== "open" && <button onClick={() => void setDropStatus(drop, "open")} className="border border-olive/40 px-3 py-2 text-[10px]">開放下單</button>}{drop.status === "open" && <button onClick={() => void setDropStatus(drop, "closed")} className="border border-clay/40 px-3 py-2 text-[10px]">關閉下單</button>}{drop.status === "closed" && <button onClick={() => void setDropStatus(drop, "ordering")} className="border border-line px-3 py-2 text-[10px]">採購中</button>}</div></div><div className="mt-4 divide-y divide-line border-y border-line">{products.filter((product) => product.drop_id === drop.id).map((product) => <div key={product.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="text-sm">{product.name}</p><p className="mt-1 text-xs text-muted">{money(product.price_twd)} / {product.unit_label} · {collections.find(c=>c.id===product.collection_label)?.title} · {product.image_urls.length} 張圖片 · 步進 {product.unit_step} · {product.is_available ? "可下單" : "已售完"}</p></div><button disabled={uploading || busy} onClick={() => setEditing(product)} className="border border-line px-3 py-2 text-xs hover:border-clay">編輯</button></div>)}{products.every((product) => product.drop_id !== drop.id) && <p className="py-5 text-sm text-muted">此選品檔尚無商品。</p>}</div></article>)}{!drops.length && <p className="border border-line p-8 text-center text-sm text-muted">尚未建立選品檔。</p>}</div>
    </section> : section === "gathering" ? <section className="mt-8"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="eyebrow text-clay">EUROPEAN BUYING LIST</p><h2 className="mt-2 font-serif text-3xl">待採購訂單</h2></div><label className="text-xs">訂單範圍<select value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)} className="ml-2 min-h-10 border border-line bg-paper px-2"><option value="all">全部集貨中訂單</option><option value="confirmed">僅已確認付款</option></select></label></div><div className="mt-5 grid gap-5 lg:grid-cols-[1fr_.8fr]"><div className="border border-line p-5"><div className="flex items-center justify-between"><h3 className="font-serif text-2xl">合併採購清單</h3><button onClick={() => setSelected(orders.filter((order) => paymentFilter === "all" || order.payment_status === "confirmed").map((order) => order.id))} className="text-xs underline">全選符合條件</button></div>{aggregated.length ? <ul className="mt-4 divide-y divide-line border-y border-line">{aggregated.map((item) => <li key={item.name} className="flex justify-between py-3 text-sm"><span>{item.name}</span><strong>{item.quantity} {item.unit}</strong></li>)}</ul> : <p className="mt-4 border-y border-line py-5 text-sm text-muted">請先選取要一併採購的訂單。</p>}<form onSubmit={batchPlace} className="mt-5 space-y-3"><label className="block text-xs">歐洲物流追蹤號（選填）<input name="tracking" maxLength={120} className={inputClass} /></label><label className="block text-xs">採購／物流備註<input name="note" maxLength={2000} className={inputClass} /></label><button disabled={busy || !selectedGathering.length} className="min-h-12 w-full bg-ink px-4 text-xs tracking-wide text-paper disabled:opacity-40">標記歐洲已下單並清除集貨清單（{selectedGathering.length} 筆）</button></form></div><div className="space-y-3">{orders.filter((order) => paymentFilter === "all" || order.payment_status === "confirmed").map((order) => <label key={order.id} className="flex cursor-pointer gap-3 border border-line p-4"><input type="checkbox" checked={selected.includes(order.id)} onChange={(event) => setSelected((current) => event.target.checked ? [...current, order.id] : current.filter((id) => id !== order.id))} className="mt-1" /><span className="min-w-0 flex-1"><span className="flex flex-wrap justify-between gap-2 text-sm"><strong>{order.order_code}</strong><span>{order.payment_status === "confirmed" ? "已付款確認" : order.payment_status}</span></span><span className="mt-1 block text-xs text-muted">{order.line_name} · {money(order.total_twd)}</span><span className="mt-2 block text-xs text-muted">{order.items.map((item) => `${item.name} × ${item.quantity}${item.unit_label}`).join("、")}</span></span></label>)}{!orders.length && <p className="border border-line p-8 text-center text-sm text-muted">目前沒有待採購訂單。</p>}</div></div></section> : <section className="mt-8"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="eyebrow text-clay">ORDER RECONCILIATION / PACKING</p><h2 className="mt-2 font-serif text-3xl">訂單核對與 7-ELEVEN 包貨</h2></div><div className="flex flex-wrap gap-2"><select aria-label="依狀態篩選" value={filter} onChange={(e) => setFilter(e.target.value)} className="min-h-10 border border-line bg-paper px-3 text-xs">{[["all", "全部狀態"], ["pending_wire", "等待匯款"], ["last5_submitted", "待確認匯款"], ["confirmed", "已確認付款"], ["refund_needed", "待退款"], ["refunded", "已退款"], ["in_gathering_cart", "待採購"], ["ordered_eu", "歐洲已下單"], ["in_transit_eu_tw", "跨境運送中"], ["arrived_tw", "已抵台"], ["shipped_711", "已寄 7-11"], ["out_of_stock", "缺貨" ]].map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select><label className="flex items-center gap-2 border border-line px-3 text-xs"><input type="checkbox" checked={packing} onChange={(e) => setPacking(e.target.checked)} />解密包貨資料</label></div></div><p className="mt-3 text-xs leading-5 text-muted">收件人與門市資料只會在已驗證管理員主動開啟包貨檢視時解密並顯示。</p><div className="mt-5 space-y-4">{orders.map((order) => <OrderCard key={order.id} order={order} packing={packing} busy={busy} onAction={orderAction} onFulfillment={saveFulfillment} />)}{!orders.length && <p className="border border-line p-8 text-center text-sm text-muted">沒有符合條件的訂單。</p>}</div></section>}
  </main>;
}

function OrderCard({ order, packing, busy, onAction, onFulfillment }: { order: Order; packing: boolean; busy: boolean; onAction: (order: Order, action: string, itemId?: string) => void; onFulfillment: (event: FormEvent<HTMLFormElement>, order: Order) => void }) {
  return <article className="border border-line bg-white/20 p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="eyebrow text-olive">{order.payment_status} / {order.fulfillment_status}</p><h3 className="mt-2 font-serif text-2xl">{order.order_code}</h3><p className="mt-1 text-xs text-muted">{order.line_name} · {money(order.total_twd)} · {new Date(order.created_at).toLocaleDateString("zh-TW")}</p>{order.payment_last5 && <p className="mt-2 text-xs">匯款末五碼：<strong>{order.payment_last5}</strong></p>}</div><div className="flex flex-wrap gap-2">{order.payment_status === "last5_submitted" && <button disabled={busy} onClick={() => onAction(order, "confirm_payment")} className="bg-olive px-3 py-2 text-[10px] text-paper">確認銀行匯款</button>}{order.payment_status === "refund_needed" && <button disabled={busy} onClick={() => onAction(order, "refunded")} className="border border-clay px-3 py-2 text-[10px] text-clay">標記已退款</button>}<button disabled={busy} onClick={() => onAction(order, "refund_needed")} className="border border-clay/40 px-3 py-2 text-[10px] text-clay">整單缺貨／待退款</button></div></div>
    {packing && <div className="mt-4 grid gap-3 border border-olive/20 bg-olive/5 p-4 sm:grid-cols-2"><div><p className="eyebrow text-olive">7-ELEVEN PICKUP NAME</p><p className="mt-2 text-sm">{order.packing?.recipient_name || "尚未提供"}</p></div><div><p className="eyebrow text-olive">STORE</p><p className="mt-2 break-words text-sm">{order.packing?.store_711 || "尚未提供"}</p></div></div>}
    <div className="mt-4 divide-y divide-line border-y border-line">{order.items.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><span>{item.name} · {item.quantity} {item.unit_label} × {money(item.unit_price_twd)} {item.item_status === "out_of_stock" && <span className="ml-2 text-xs text-clay">缺貨</span>}</span>{item.item_status !== "out_of_stock" && <button disabled={busy} onClick={() => onAction(order, "refund_needed", item.id)} className="text-[10px] text-clay underline">標記此品缺貨／退款</button>}</div>)}</div>
    <form onSubmit={(event) => onFulfillment(event, order)} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><label className="text-[10px]">配送狀態<select name="fulfillment_status" defaultValue={order.fulfillment_status} className={inputClass}>{[["in_gathering_cart", "待採購"], ["ordered_eu", "歐洲已下單"], ["in_transit_eu_tw", "跨境運送中"], ["arrived_tw", "已抵台"], ["shipped_711", "已寄 7-ELEVEN"], ["out_of_stock", "缺貨"]].map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select></label><label className="text-[10px]">追蹤來源<select name="active_tracking_source" defaultValue={order.active_tracking_source} className={inputClass}>{[["none", "無"], ["eu", "歐洲物流"], ["tw_711", "7-ELEVEN 店到店"]].map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select></label><label className="text-[10px]">歐洲追蹤號<input name="eu_tracking_number" defaultValue={order.eu_tracking_number ?? ""} maxLength={120} className={inputClass} /></label><label className="text-[10px]">7-ELEVEN 追蹤號<input name="tw_711_tracking_number" defaultValue={order.tw_711_tracking_number ?? ""} maxLength={120} className={inputClass} /></label><label className="text-[10px] sm:col-span-2">訂單狀態備註<input name="status_note" defaultValue={order.status_note ?? ""} maxLength={2000} className={inputClass} /></label><button disabled={busy} className="min-h-11 bg-ink px-4 text-[10px] text-paper">儲存配送資料</button></form>
  </article>;
}

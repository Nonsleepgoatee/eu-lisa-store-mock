"use client";

import { FormEvent, useEffect, useRef, useState } from "react";

const fieldClass = "mt-2 min-h-12 w-full border border-line bg-transparent px-3 text-sm outline-none focus:border-clay";
const storesUrl = "/api/stores/711";

type SearchMode = "id" | "name" | "area" | "manual";
type Store = { id: string; name: string; address: string };
type City = { id: string; name: string };

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, cache: "no-store" });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "門市資料暫時無法載入，請使用手動填寫。");
  return result as T;
}

export function PaymentPickupForm({ orderCode, initialStatus }: { orderCode: string; initialStatus: string }) {
  const [revision, setRevision] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);

  function onSaved() {
    // Remount all fields and cancel any pending store searches.
    setRevision(value => value + 1);
    dialog.current?.showModal();
  }

  return <>
    <PickupFields key={orderCode + ":" + revision} orderCode={orderCode}
      initialStatus={revision && initialStatus === "pending_wire" ? "last5_submitted" : initialStatus}
      onSaved={onSaved} />
    <dialog ref={dialog} aria-labelledby="pickup-success" aria-describedby="pickup-next"
      className="m-auto w-[min(90vw,24rem)] border border-line bg-paper p-7 text-center text-ink shadow-xl backdrop:bg-ink/50">
      <p className="eyebrow text-olive">Hygge · {orderCode}</p>
      <h2 id="pickup-success" className="mt-4 text-xl font-medium">匯款與取貨資料已送出</h2>
      <p id="pickup-next" className="mt-3 text-sm leading-6 text-muted">謝謝你！我們已收到資料，對帳後會更新訂單狀態。無須重複送出。</p>
      <form method="dialog"><button className="mt-6 min-h-12 w-full bg-ink text-sm text-paper">我知道了</button></form>
    </dialog>
  </>;
}

function PickupFields({ orderCode, initialStatus, onSaved }: { orderCode: string; initialStatus: string; onSaved: () => void }) {
  const [last5, setLast5] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [store711, setStore711] = useState("");
  const [searchMode, setSearchMode] = useState<SearchMode>("area");
  const [query, setQuery] = useState("");
  const [cities, setCities] = useState<City[]>([]);
  const [city, setCity] = useState("");
  const [towns, setTowns] = useState<string[]>([]);
  const [town, setTown] = useState("");
  const [roads, setRoads] = useState<string[]>([]);
  const [road, setRoad] = useState("");
  const [stores, setStores] = useState<Store[]>([]);
  const [storesLoading, setStoresLoading] = useState(false);
  const [storesError, setStoresError] = useState("");
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [message, setMessage] = useState("");

  const [busy, setBusy] = useState(false);
  const submitted = initialStatus === "last5_submitted";
  const locked = ["confirmed", "refund_needed", "refunded"].includes(initialStatus);

  useEffect(() => {
    const controller = new AbortController();
    getJson<{ cities: City[] }>(`${storesUrl}?mode=cities`, controller.signal)
      .then(({ cities: result }) => setCities(result))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLocationError(error instanceof Error ? error.message : "無法載入縣市資料。");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!city) {
      setTowns([]);
      setTown("");
      return;
    }
    const controller = new AbortController();
    setLocationLoading(true);
    setLocationError("");
    setTowns([]);
    setTown("");
    getJson<{ towns: string[] }>(`${storesUrl}?mode=towns&cityId=${encodeURIComponent(city)}`, controller.signal)
      .then(({ towns: result }) => setTowns(result))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLocationError(error instanceof Error ? error.message : "無法載入行政區資料。");
      })
      .finally(() => { if (!controller.signal.aborted) setLocationLoading(false); });
    return () => controller.abort();
  }, [city]);

  useEffect(() => {
    if (!city || !town) {
      setRoads([]);
      setRoad("");
      return;
    }
    const controller = new AbortController();
    setLocationLoading(true);
    setLocationError("");
    setRoads([]);
    getJson<{ roads: string[] }>(`${storesUrl}?mode=roads&city=${encodeURIComponent(cities.find((item) => item.id === city)?.name ?? "")}&town=${encodeURIComponent(town)}`, controller.signal)
      .then(({ roads: result }) => setRoads(result))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLocationError(error instanceof Error ? error.message : "無法載入道路資料。");
      })
      .finally(() => { if (!controller.signal.aborted) setLocationLoading(false); });
    return () => controller.abort();
  }, [city, town, cities]);

  useEffect(() => {
    setStores([]);
    setStoresError("");
    if (searchMode === "manual") {
      setStoresLoading(false);
      return;
    }

    const trimmedQuery = query.trim();
    if ((searchMode === "id" && trimmedQuery.length < 3) || (searchMode === "name" && !trimmedQuery)) {
      setStoresLoading(false);
      return;
    }
    if (searchMode === "area" && (!city || !town)) {
      setStoresLoading(false);
      return;
    }

    const params = new URLSearchParams({ mode: searchMode });
    if (searchMode === "id" || searchMode === "name") params.set("q", trimmedQuery);
    if (searchMode === "area") {
      params.set("city", cities.find((item) => item.id === city)?.name ?? "");
      params.set("town", town);
      if (road) params.set("road", road);
    }

    const controller = new AbortController();
    setStoresLoading(true);
    const timer = window.setTimeout(() => {
      getJson<{ stores: Store[] }>(`${storesUrl}?${params.toString()}`, controller.signal)
        .then(({ stores: result }) => { if (!controller.signal.aborted) setStores(result); })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) setStoresError(error instanceof Error ? error.message : "門市資料暫時無法載入，請使用手動填寫。");
        })
        .finally(() => { if (!controller.signal.aborted) setStoresLoading(false); });
    }, searchMode === "id" ? 100 : 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchMode, query, city, town, road, cities]);

  function chooseStore(store: Store) {
    setStore711(`${store.name}（店號 ${store.id}）｜${store.address}`);
    setStores([]);
    setQuery("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(orderCode)}/confirm`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ payment_last5: last5, recipient_name: recipientName, store_711: store711 }),
      });
      const result = await response.json();
      if (!response.ok || result.ok !== true) throw new Error(result.error ?? "資料送出失敗，請稍後再試。");
      onSaved();
    } catch (error) { setMessage(error instanceof Error ? error.message : "資料送出失敗，請稍後再試。"); }
    finally { setBusy(false); }
  }

  if (locked) return <p className="mt-5 border border-olive/30 bg-olive/5 p-4 text-sm leading-6">此訂單目前不需要提交匯款資料。如有疑問，請透過 LINE 聯繫我們。</p>;

  const options: { value: SearchMode; label: string }[] = [
    { value: "name", label: "依門市名稱搜尋" },
    { value: "area", label: "依縣市／行政區搜尋" },
    { value: "id", label: "依店號搜尋" },
    { value: "manual", label: "手動輸入門市資料" },
  ];

  return <form onSubmit={submit} className="mt-5 grid gap-4 border border-line p-5 sm:grid-cols-2 sm:p-7">
    {submitted && <p className="border border-olive/30 bg-olive/5 p-3 text-sm leading-6 sm:col-span-2">我們已收到你先前提交的資料。如需更新，重新填寫並送出即可。</p>}
    <label className="text-xs">匯款帳號末五碼<input required inputMode="numeric" autoComplete="off" pattern="[0-9]{5}" maxLength={5} value={last5} onChange={(event) => setLast5(event.target.value)} className={fieldClass} /></label>
    <label className="text-xs">7-ELEVEN 取貨人姓名<input required maxLength={100} autoComplete="off" value={recipientName} onChange={(event) => setRecipientName(event.target.value)} className={fieldClass} /></label>

    <section className="grid gap-3 sm:col-span-2" aria-labelledby="store-search-title">
      <div>
        <p id="store-search-title" className="text-xs">選擇 7-ELEVEN 取貨門市</p>
        <p className="mt-1 text-[11px] leading-5 text-muted">搜尋全台門市並選取結果，或直接手動填寫門市名稱、店號與地址。</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((option) => <label key={option.value} className="flex min-h-11 items-center gap-2 border border-line px-3 text-xs">
          <input type="radio" name="store-search-mode" value={option.value} checked={searchMode === option.value} onChange={() => { setSearchMode(option.value); setQuery(""); setStores([]); setStoresError(""); }} />
          {option.label}
        </label>)}
      </div>

      {searchMode === "id" && <label className="text-xs">門市店號（輸入 3 碼即顯示建議）<input inputMode="numeric" autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value.normalize("NFKC").replace(/\D/g, "").slice(0, 6))} placeholder="請輸入 3 至 6 位數字" className={fieldClass} /></label>}
      {searchMode === "name" && <label className="text-xs">門市名稱<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="輸入門市名稱的一部分" className={fieldClass} /></label>}
      {searchMode === "area" && <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-xs">縣市／縣<input list="store-cities" value={cities.find((item) => item.id === city)?.name ?? ""} onChange={(event) => { const selected = cities.find((item) => item.name === event.target.value); setCity(selected?.id ?? ""); setRoad(""); }} placeholder="選擇縣市" className={fieldClass} /><datalist id="store-cities">{cities.map((item) => <option key={item.id} value={item.name} />)}</datalist></label>
        <label className="text-xs">行政區<select value={town} onChange={(event) => { setTown(event.target.value); setRoad(""); }} disabled={!city || locationLoading} className={fieldClass}><option value="">{locationLoading && city ? "載入中…" : "請選擇行政區"}</option>{towns.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
        <label className="text-xs">道路（選填）<select value={road} onChange={(event) => setRoad(event.target.value)} disabled={!town || roads.length === 0} className={fieldClass}><option value="">不限道路</option>{roads.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
      </div>}
      {locationError && searchMode === "area" && <p role="alert" className="text-xs text-clay">{locationError}</p>}
      {searchMode !== "manual" && <div aria-live="polite" className="grid max-h-72 gap-2 overflow-y-auto">
        {storesLoading && <p className="text-xs text-muted">正在搜尋門市…</p>}
        {storesError && <p role="alert" className="text-xs text-clay">{storesError}</p>}
        {!storesLoading && !storesError && stores.length === 0 && ((searchMode === "area" && city && town) || (searchMode === "id" && query.length >= 3) || (searchMode === "name" && query.trim())) && <p className="text-xs text-muted">找不到符合的門市，請調整條件或手動填寫。</p>}
        {stores.map((store) => <button key={store.id} type="button" onClick={() => chooseStore(store)} className="border border-line p-3 text-left transition hover:border-clay">
          <span className="block text-sm">{store.name} <span className="text-muted">（店號 {store.id}）</span></span>
          <span className="mt-1 block text-xs leading-5 text-muted">{store.address}</span>
        </button>)}
      </div>}
    </section>

    <label className="text-xs sm:col-span-2">門市名稱與店號（必填；可手動輸入）<input required maxLength={250} value={store711} onChange={(event) => setStore711(event.target.value)} placeholder="例如：台北○○門市（店號 123456），台北市○○區○○路…" className={fieldClass} /><span className="mt-1 block text-[11px] text-muted">選擇搜尋結果會自動填入門市名稱、店號與地址；也可直接手動填寫。</span></label>
    {message && <p role="alert" className="text-sm leading-6 text-clay sm:col-span-2">{message}</p>}
    <button disabled={busy} className="min-h-12 bg-ink px-5 text-xs tracking-[.13em] text-paper disabled:opacity-50 sm:col-span-2">{busy ? "送出中…" : submitted ? "更新匯款與取貨資料" : "送出匯款與取貨資料"}</button>
    <p className="text-[11px] leading-5 text-muted sm:col-span-2">取貨人姓名及門市資料會在伺服器端以 AES-256-GCM 加密後儲存。</p>
  </form>;
}

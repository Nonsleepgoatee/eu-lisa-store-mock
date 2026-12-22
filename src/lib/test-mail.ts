import "server-only";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

const copy: Record<string, string> = {
  created: "訂單成立，請查看訂單頁面的匯款及取貨說明",
  pending_wire: "等待匯款",
  last5_submitted: "已收到匯款資料，等待對帳",
  confirmed: "已確認收款",
  refund_needed: "退款待處理，請透過 LINE 聯繫我們",
  refunded: "退款已完成",
  in_gathering_cart: "已加入採購清單",
  ordered_eu: "已向歐洲供應商下單",
  in_transit_eu_tw: "商品已從歐洲出發",
  arrived_tw: "商品已抵達台灣",
  shipped_711: "商品已透過 7-ELEVEN 寄出",
  out_of_stock: "商品缺貨，請透過 LINE 告知是否等待補貨或退款",
};

export function testConfig() {
  const to = process.env.RESEND_TEST_TO?.trim();
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key || !to || !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(to)) return null;
  return { key, to };
}

type Receipt = {
  total_twd: number; shipping_twd: number;
  drops: { fulfillment_mode: string };
  order_items: {quantity: number; unit_price_twd: number; products: {name: string; poster_url: string | null} | null}[];
};
export type MailRow = {id:string;event:string;order_code:string;attempts:number;accepted_at:string|null;last_error:string|null;order_contacts:{orders:Receipt}};
export const mailFields = "id,event,order_code,attempts,accepted_at,last_error,order_contacts(orders(total_twd,shipping_twd,drops(fulfillment_mode),order_items(quantity,unit_price_twd,products(name,poster_url))))";

const esc = (s: string) => s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const money = (n:number) => "NT$ " + n.toLocaleString("zh-TW");
export function preview(event: string, code: string, order: Receipt) {
  const title = copy[event] ?? "訂單進度更新";
  const local = order.drops.fulfillment_mode === "local";
  const steps = local ? ["訂單成立","確認付款","台灣備貨","超商出貨"] : ["訂單成立","確認付款","歐洲採購","國際運送","抵達台灣","超商出貨"];
  const index = ({created:0,pending_wire:0,last5_submitted:0,confirmed:1,ordered_eu:2,
    in_transit_eu_tw:3,arrived_tw:local?2:4,shipped_711:steps.length-1} as Record<string,number>)[event];
  const url = "https://" + (process.env.VERCEL_URL || "eu-lisa-store-mock-git-test-order-email-wil-n-liz.vercel.app") + "/track?order=" + encodeURIComponent(code);
  const rows = order.order_items.map(i=>{
    const src = i.products?.poster_url;
    const image = src && (src.startsWith(process.env.NEXT_PUBLIC_SUPABASE_URL + "/storage/v1/object/public/product-posters/") || /^https:\/\/images\.unsplash\.com\//.test(src)) ? `<img src="${esc(src)}" width="56" height="64" alt="" style="display:block;object-fit:cover;border-radius:4px">` : "";
    const name = i.products?.name || "商品";
    return {text:name+" × "+i.quantity+" · "+money(i.unit_price_twd*i.quantity),
      html:`<tr><td width="66" style="padding:10px 0">${image}</td><td>${esc(name)}<br><small>${i.quantity} × ${money(i.unit_price_twd)}</small></td><td align="right">${money(i.quantity*i.unit_price_twd)}</td></tr>`};
  });
  const costs = [["商品合計",money(order.total_twd-order.shipping_twd)],["7-ELEVEN 運費",money(order.shipping_twd)],["訂單總額",money(order.total_twd)]];
  const note = event==="created" ? "測試時請在訂單頁填寫模擬匯款末五碼與取貨門市，無需實際轉帳。" : "如需協助，請透過 LINE 提供訂單編號。";
  const text = ["Hygge · 測試通知，請勿實際匯款",code,title,note,...rows.map(r=>r.text),...costs.map(c=>c.join(" ")),url].join("\n");
  const html = `<!doctype html><html lang="zh-Hant"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;background:#efece4;color:#302e26;font:14px/1.65 Arial,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:18px 8px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fffdf8">
<tr><td align="center" bgcolor="#354638" style="padding:24px;color:#fffaf0"><div style="font:40px Georgia,serif;letter-spacing:9px">Hygge</div><small style="letter-spacing:3px">EUROPEAN FINDS</small></td></tr>
<tr><td style="padding:24px"><div style="color:#94482f;font-size:12px;letter-spacing:1px">TEST · 測試通知，請勿實際匯款</div>
<h1 style="font-size:21px;line-height:1.45;margin:10px 0">${esc(title)}</h1>${note}
${index===undefined?"":`<p style="background:#f2efe6;padding:12px;color:#48533c;font-size:12px">${steps.map((label,i)=>i===index?"<b>● "+label+"</b>":label).join("　›　")}</p>`}
<p style="border-bottom:1px solid #ded9cc;padding-bottom:10px">${local?"台灣現貨":"歐洲選品"} · ${esc(code)}</p>
<table width="100%" cellpadding="0" cellspacing="0" style="font-size:14px">${rows.map(r=>r.html).join("")}
${costs.map(([k,v],i)=>`<tr style="font-weight:${i===2?"bold":"normal"}"><td colspan="2" style="border-top:1px solid #eae4d8;padding:9px 0">${k}</td><td align="right" style="white-space:nowrap;border-top:1px solid #eae4d8">${v}</td></tr>`).join("")}</table>
<p style="text-align:center;margin:24px 0 0"><a href="${esc(url)}" style="display:inline-block;background:#354638;color:white;text-decoration:none;padding:13px 32px">查看訂單進度 →</a></p>
</td></tr><tr><td align="center" style="padding:18px;color:#756952;font:italic 15px Georgia,serif">A little Europe, gathered for you.</td></tr></table></td></tr></table></body></html>`;
  return {subject:"[TEST] Hygge | "+title,text,html};
}
// No customer address is fetched or accepted by the sender.
export async function flushTestMail() {
  const config = testConfig();
  if (!config) return;
  const db = createAdminClient();
  const {data, error} = await db.from("test_mail_events")
    .select(mailFields).is("accepted_at", null)
    .order("created_at").limit(10).overrideTypes<MailRow[], {merge:false}>();
  if (error) throw new Error("Cannot read test queue");
  for (const row of data) {
    let failure = "";
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST", signal: AbortSignal.timeout(5000),
        headers: { Authorization: "Bearer " + config.key, "Content-Type": "application/json",
          "Idempotency-Key": "hygge-test/" + row.id },
        body: JSON.stringify({from: "Hygge <onboarding@resend.dev>", to: [config.to],
          ...preview(row.event, row.order_code, row.order_contacts.orders)})
      });
      if (!response.ok) failure = "Resend HTTP " + response.status;
    } catch { failure = "Network error"; }
    const result = await db.from("test_mail_events").update({
      attempts: row.attempts + 1, last_error: failure || null,
      accepted_at: failure ? null : new Date().toISOString()
    }).eq("id", row.id).is("accepted_at", null);
    if (result.error || failure) break;
    if (row !== data.at(-1)) await new Promise(resolve => setTimeout(resolve, 600));
  }
}

export function scheduleTestMail() {
  after(async () => {
    try { await flushTestMail(); }
    catch { console.error("Test mail queued for retry"); }
  });
}

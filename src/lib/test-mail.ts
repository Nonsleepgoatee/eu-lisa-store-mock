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

export function preview(event: string, code: string) {
  const title = copy[event] ?? "訂單進度更新";
  return {
    subject: "[TEST] LISA | " + title,
    text: ["LISA · 測試通知，請勿實際匯款", "", "訂單編號 " + code, title,
      "", "請在 LISA 網站的「訂單查詢」查看最新進度。如有疑問，請透過 LINE 聯繫我們。"].join("\n")
  };
}

// No customer address is fetched or accepted by the sender.
export async function flushTestMail() {
  const config = testConfig();
  if (!config) return;
  const db = createAdminClient();
  const {data, error} = await db.from("test_mail_events")
    .select("id,event,order_code,attempts").is("accepted_at", null)
    .order("created_at").limit(10);
  if (error) throw new Error("Cannot read test queue");
  for (const row of data) {
    let failure = "";
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST", signal: AbortSignal.timeout(5000),
        headers: { Authorization: "Bearer " + config.key, "Content-Type": "application/json",
          "Idempotency-Key": "lisa-test/" + row.id },
        body: JSON.stringify({from: "LISA <onboarding@resend.dev>", to: [config.to],
          ...preview(row.event, row.order_code)})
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

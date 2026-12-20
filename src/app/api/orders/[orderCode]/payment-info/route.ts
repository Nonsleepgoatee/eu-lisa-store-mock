import { scheduleTestMail } from "@/lib/test-mail";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { encryptPII } from "@/lib/crypto";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ orderCode: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  const { orderCode } = await params;
  if (!/^ORD-[0-9]{8}-[A-F0-9]{4}$/.test(orderCode)) {
    return NextResponse.json({ error: "訂單編號格式不正確。" }, { status: 400 });
  }

  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "請確認填寫資料。" }, { status: 400 });
  }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "請確認填寫資料。" }, { status: 400 });
  const data = body as Record<string, unknown>;
  const lineName = typeof data.line_name === "string" ? data.line_name.trim() : "";
  const last5 = typeof data.payment_last5 === "string" ? data.payment_last5 : "";
  const recipientName = typeof data.recipient_name === "string" ? data.recipient_name.trim() : "";
  const storeName = typeof data.store_name === "string" ? data.store_name.trim() : "";
  const storeCode = typeof data.store_code === "string" ? data.store_code.trim() : "";
  if (lineName.length < 1 || lineName.length > 80 || !/^\d{5}$/.test(last5) || recipientName.length < 1 || recipientName.length > 100 || storeName.length < 1 || storeName.length > 120 || storeCode.length < 1 || storeCode.length > 200) {
    return NextResponse.json({ error: "請完整填寫 LINE 名稱、末五碼、取貨人及 7-ELEVEN 門市資料。" }, { status: 400 });
  }

  try {
    const supabase = createAdminClient();
    const lookup = await supabase.from("orders").select("id, line_name, payment_status").eq("order_code", orderCode).maybeSingle();
    if (lookup.error) throw lookup.error;
    if (!lookup.data || lookup.data.line_name.trim().toLocaleLowerCase() !== lineName.toLocaleLowerCase()) {
      return NextResponse.json({ error: "訂單編號或 LINE 顯示名稱不符，請確認後再試。" }, { status: 404 });
    }
    if (lookup.data.payment_status === "confirmed") {
      return NextResponse.json({ error: "此訂單已完成匯款確認，如需修改請透過 LINE 聯繫我們。" }, { status: 409 });
    }

    const update = await supabase.from("orders").update({
      payment_last5: last5,
      recipient_name_enc: encryptPII(recipientName),
      store_711_enc: encryptPII(JSON.stringify({ name: storeName, code_or_address: storeCode })),
      payment_status: "last5_submitted",
    }).eq("id", lookup.data.id).select("id").single();
    if (update.error) throw update.error;
    scheduleTestMail();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Payment info submission failed:", error);
    return NextResponse.json({ error: "目前無法送出資料，請稍後再試。" }, { status: 503 });
  }
}

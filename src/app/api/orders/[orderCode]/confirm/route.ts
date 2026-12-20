import { scheduleTestMail } from "@/lib/test-mail";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { encryptPII } from "@/lib/crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ orderCode: string }> };
const codePattern = /^ORD-[0-9]{8}-[A-F0-9]{4}$/;

function errorResponse(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request, { params }: RouteContext) {
  const { orderCode } = await params;
  if (!codePattern.test(orderCode)) return errorResponse("訂單編號格式不正確。", 400);

  let body: unknown;
  try { body = await request.json(); } catch { return errorResponse("請確認填寫資料。", 400); }
  if (!body || typeof body !== "object") return errorResponse("請確認填寫資料。", 400);

  const data = body as Record<string, unknown>;
  const last5 = typeof data.payment_last5 === "string" ? data.payment_last5.trim() : "";
  const recipientName = typeof data.recipient_name === "string" ? data.recipient_name.trim() : "";
  const store711 = typeof data.store_711 === "string" ? data.store_711.trim() : "";
  if (!/^\d{5}$/.test(last5)) return errorResponse("匯款帳號末五碼須為 5 位數字。", 400);
  if (recipientName.length < 1 || recipientName.length > 100) return errorResponse("取貨人姓名請填寫 1–100 個字元。", 400);
  if (store711.length < 1 || store711.length > 250) return errorResponse("請填寫 7-ELEVEN 門市名稱或門市代碼。", 400);

  try {
    const supabase = createAdminClient();
    const lookup = await supabase.from("orders")
      .select("id, payment_status")
      .eq("order_code", orderCode)
      .maybeSingle();
    if (lookup.error) throw lookup.error;
    if (!lookup.data) return errorResponse("找不到此訂單，請確認訂單編號。", 404);
    if (["confirmed", "refund_needed", "refunded"].includes(lookup.data.payment_status)) {
      return errorResponse("此訂單目前無法再提交匯款資料，請聯繫店主協助。", 409);
    }

    const result = await supabase.from("orders").update({
      payment_last5: last5,
      recipient_name_enc: encryptPII(recipientName),
      store_711_enc: encryptPII(store711),
      payment_status: "last5_submitted",
    }).eq("id", lookup.data.id).select("id").single();
    if (result.error) throw result.error;

    scheduleTestMail();
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Order confirmation submission failed:", error);
    return errorResponse("目前無法送出資料，請稍後再試。", 503);
  }
}

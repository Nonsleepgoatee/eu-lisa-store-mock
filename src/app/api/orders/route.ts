import { scheduleTestMail } from "@/lib/test-mail";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const MAX_LINES = 40;
const MAX_QUANTITY = 1000;

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("請確認訂購資料格式。", 400);
  }

  if (!body || typeof body !== "object") return jsonError("請確認訂購資料。", 400);
  const data = body as { email?: unknown; email_confirmation?: unknown; marketing?: unknown; line_name?: unknown; drop_id?: unknown; items?: unknown };
  const email = typeof data.email === "string" ? data.email.trim() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof data.email_confirmation !== "string" || data.email_confirmation.trim() !== email) {
    return jsonError("請確認兩次輸入的電子郵件正確且一致。", 400);
  }
  const lineName = typeof data.line_name === "string" ? data.line_name.trim() : "";
  const dropId = typeof data.drop_id === "string" ? data.drop_id : "";
  if (lineName.length < 1 || lineName.length > 80) return jsonError("LINE 顯示名稱請填寫 1–80 個字元。", 400);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(dropId)) {
    return jsonError("本期選品資料無效，請重新整理頁面。", 400);
  }
  if (!Array.isArray(data.items) || data.items.length < 1 || data.items.length > MAX_LINES) {
    return jsonError("購物車商品數量無效。", 400);
  }

  const quantities = new Map<string, number>();
  for (const rawItem of data.items) {
    if (!rawItem || typeof rawItem !== "object") return jsonError("購物車商品資料無效。", 400);
    const item = rawItem as { product_id?: unknown; quantity?: unknown };
    if (typeof item.product_id !== "string" || !/^[0-9a-f-]{36}$/i.test(item.product_id)) {
      return jsonError("商品資料無效，請重新整理頁面。", 400);
    }
    const quantity = Number(item.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > MAX_QUANTITY) {
      return jsonError("商品數量無效。", 400);
    }
    quantities.set(item.product_id, (quantities.get(item.product_id) ?? 0) + quantity);
  }

  try {
    const supabase = createAdminClient();
    const { data: result, error } = await supabase.rpc("create_shipped_email_order", {
      p_email: email, p_opt_in: data.marketing === true,
      p_drop_id: dropId,
      p_line_name: lineName,
      p_items: Array.from(quantities, ([product_id, quantity]) => ({ product_id, quantity })),
    });
    if (error) {
      console.error("Order creation RPC failed:", error.message);
      if (error.message.includes("DROP_NOT_OPEN") || error.message.includes("PRODUCT_UNAVAILABLE")) {
        return jsonError("部分商品已售完或本期收單，請更新購物車後再試。", 409);
      }
      if (error.message.includes("INVALID_ORDER")) return jsonError("訂單內容無效，請檢查商品數量。", 400);
      return jsonError("目前無法建立訂單，請稍後再試。", 500);
    }
    const orderCode = typeof result === "string" ? result : result?.order_code;
    if (typeof orderCode !== "string") return jsonError("目前無法建立訂單，請稍後再試。", 500);
    scheduleTestMail();
    return NextResponse.json({ order_code: orderCode }, { status: 201 });
  } catch (error) {
    console.error("Order creation unavailable:", error);
    return jsonError("目前無法建立訂單，請稍後再試。", 503);
  }
}

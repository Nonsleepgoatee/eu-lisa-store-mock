import { scheduleTestMail } from "@/lib/test-mail";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDenied, requireAdmin } from "@/lib/admin-auth";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (isDenied(auth)) return auth.response;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "資料格式錯誤。" }, { status: 400 }); }
  const ids = Array.isArray(body.order_ids) ? [...new Set(body.order_ids.filter((id): id is string => typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id)))] : [];
  if (ids.length < 1 || ids.length > 250) return NextResponse.json({ error: "請選擇 1–250 筆待採購訂單。" }, { status: 400 });
  const tracking = typeof body.eu_tracking_number === "string" ? body.eu_tracking_number.trim().slice(0, 120) : "";
  const note = typeof body.status_note === "string" ? body.status_note.trim().slice(0, 2000) : "";
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.from("orders").update({ fulfillment_status: "ordered_eu", eu_tracking_number: tracking || null, active_tracking_source: tracking ? "eu" : "none", status_note: note || null }).in("id", ids).eq("fulfillment_status", "in_gathering_cart").select("id");
    if (error) throw error;
    scheduleTestMail();
    return NextResponse.json({ updated: data?.length ?? 0 }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Gathering batch update failed:", error);
    return NextResponse.json({ error: "無法更新採購清單。" }, { status: 503 });
  }
}

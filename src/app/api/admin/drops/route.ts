import { createAdminClient } from "@/lib/supabase/admin";
import { isDenied, requireAdmin } from "@/lib/admin-auth";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdmin();
  if (isDenied(auth)) return auth.response;
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.from("drops").select("id, title, status, fulfillment_mode, created_at").order("created_at", { ascending: false }).limit(100);
    if (error) throw error;
    const drops = data ?? [];
    const ids = drops.map((drop) => drop.id);
    const { data: products, error: productsError } = ids.length ? await admin.from("products").select("id, drop_id, supplier_id, supplier_url, supplier_tags, name, description, poster_url, collection_label, image_urls, price_twd, unit_label, unit_step, is_available").in("drop_id", ids).order("created_at", { ascending: true }) : { data: [], error: null };
    if (productsError) throw productsError;
    return NextResponse.json({ drops, products }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Admin drop list failed:", error);
    return NextResponse.json({ error: "無法載入選品資料。" }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (isDenied(auth)) return auth.response;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "資料格式錯誤。" }, { status: 400 }); }
  const action = body.action;
  const admin = createAdminClient();
  if (action === "create") {
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title || title.length > 120) return NextResponse.json({ error: "選品檔名稱請填寫 1–120 個字元。" }, { status: 400 });
    const result = await admin.from("drops").insert({ title, status: "closed" }).select("id, title, status").single();
    if (result.error) return NextResponse.json({ error: "建立選品檔失敗。" }, { status: 500 });
    return NextResponse.json({ drop: result.data }, { status: 201 });
  }
  if (action === "status") {
    const id = typeof body.id === "string" ? body.id : "";
    const status = body.status;
    if (!/^[0-9a-f-]{36}$/i.test(id) || !["open", "closed", "ordering", "shipped"].includes(String(status))) return NextResponse.json({ error: "選品檔狀態或 ID 無效。" }, { status: 400 });
    if (status === "open") {
      const {data: target} = await admin.from("drops").select("fulfillment_mode").eq("id",id).single();
      if (!target) return NextResponse.json({error:"找不到選品檔。"},{status:404});
      const closeOthers = await admin.from("drops").update({ status: "closed" }).eq("status", "open").eq("fulfillment_mode",target.fulfillment_mode).neq("id", id);
      if (closeOthers.error) return NextResponse.json({ error: "無法切換開放中的選品檔。" }, { status: 500 });
    }
    const result = await admin.from("drops").update({ status }).eq("id", id).select("id, status").single();
    if (result.error) return NextResponse.json({ error: "更新選品檔狀態失敗。" }, { status: 500 });
    return NextResponse.json({ drop: result.data });
  }
  return NextResponse.json({ error: "不支援的操作。" }, { status: 400 });
}

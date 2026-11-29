import { createAdminClient } from "@/lib/supabase/admin";
import { isDenied, requireAdmin } from "@/lib/admin-auth";
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const imageTypes = new Map([["image/jpeg", "jpg"], ["image/png", "png"], ["image/webp", "webp"], ["image/avif", "avif"]]);

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (isDenied(auth)) return auth.response;
  const form = await request.formData();
  const dropId = String(form.get("drop_id") ?? "");
  const productId = String(form.get("product_id") ?? "");
  const name = String(form.get("name") ?? "").trim();
  const description = String(form.get("description") ?? "").trim();
  const unitLabel = String(form.get("unit_label") ?? "件").trim();
  const price = Number(form.get("price_twd"));
  const step = Number(form.get("unit_step"));
  const available = String(form.get("is_available")) === "true";
  if (!/^[0-9a-f-]{36}$/i.test(dropId) || name.length < 1 || name.length > 180 || description.length > 2000 || !Number.isSafeInteger(price) || price < 0 || !["件", "個", "碼", "公尺"].includes(unitLabel) || !Number.isFinite(step) || step <= 0 || step > 100) {
    return NextResponse.json({ error: "請檢查商品名稱、價格、單位與數量步進。" }, { status: 400 });
  }

  const admin = createAdminClient();
  let posterUrl = String(form.get("existing_poster_url") ?? "") || null;
  const image = form.get("poster");
  if (image instanceof File && image.size > 0) {
    const extension = imageTypes.get(image.type);
    if (!extension || image.size > MAX_IMAGE_BYTES) return NextResponse.json({ error: "海報僅支援 JPEG、PNG、WEBP 或 AVIF，檔案需小於 5 MB。" }, { status: 400 });
    const path = `${dropId}/${randomUUID()}.${extension}`;
    const upload = await admin.storage.from("product-posters").upload(path, image, { contentType: image.type, upsert: false, cacheControl: "3600" });
    if (upload.error) return NextResponse.json({ error: "海報上傳失敗，請確認 Supabase Storage 設定。" }, { status: 503 });
    posterUrl = admin.storage.from("product-posters").getPublicUrl(path).data.publicUrl;
  }

  const values = { drop_id: dropId, name, description, poster_url: posterUrl, price_twd: price, unit_label: unitLabel, unit_step: step, is_available: available };
  const result = productId
    ? await admin.from("products").update(values).eq("id", productId).select("id").single()
    : await admin.from("products").insert(values).select("id").single();
  if (result.error) {
    console.error("Product save failed:", result.error);
    return NextResponse.json({ error: "商品儲存失敗，請確認選品檔。" }, { status: 500 });
  }
  return NextResponse.json({ product_id: result.data.id }, { status: productId ? 200 : 201 });
}

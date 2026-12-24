import { supplierURL, supplierId, tags } from "@/lib/supplier";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDenied, requireAdmin } from "@/lib/admin-auth";
import { NextResponse } from "next/server";
import { collections } from "@/lib/collections";

export const runtime = "nodejs";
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
  if (!/^[0-9a-f-]{36}$/i.test(dropId) || name.length < 1 || name.length > 180 || description.length > 2000 || !Number.isSafeInteger(price) || price < 0 || !["件", "個", "碼", "公尺", "組"].includes(unitLabel) || !Number.isFinite(step) || step <= 0 || step > 100) {
    return NextResponse.json({ error: "請檢查商品名稱、價格、單位與數量步進。" }, { status: 400 });
  }

  const admin = createAdminClient();
  const source=supplierURL(form.get("supplier_url"));
  if(!source){
    const legacy=productId ? (await admin.from("products").select("supplier_id").eq("id",productId).single()).data : null;
    if(!legacy || legacy.supplier_id || form.get("supplier_url"))return NextResponse.json({error:"請輸入 Scandinavia Design 單一商品網址。"},{status:400});
  }
  const label = String(form.get("collection_label"));
  let images: unknown;
  try { images = JSON.parse(String(form.get("image_urls"))); } catch { images = null; }
  const base = admin.storage.from("product-posters").getPublicUrl("").data.publicUrl;
  if (!collections.some(c=>c.id===label) || !Array.isArray(images) ||
    images.some(url=>typeof url !== "string" || !(supplierURL(url,true) || url.startsWith(base) || url.startsWith("https://images.unsplash.com/")))) {
    return NextResponse.json({error:"請確認圖片上傳完成並選擇商品分類。"},{status:400});
  }
  const posterUrl = images[0] ?? null;

  const values = {supplier_url:source||null,supplier_id:supplierId(source)||null,supplier_tags:tags(String(form.get("supplier_tags")??"")), drop_id: dropId, name, description, poster_url: posterUrl, image_urls: images, collection_label: label, price_twd: price, unit_label: unitLabel, unit_step: step, is_available: available };
  const result = productId
    ? await admin.from("products").update(values).eq("id", productId).select("id").single()
    : await admin.from("products").insert(values).select("id").single();
  if (result.error) {
    console.error("Product save failed:", result.error);
    return NextResponse.json({ error: "商品儲存失敗，請確認選品檔。" }, { status: 500 });
  }
  return NextResponse.json({ product_id: result.data.id }, { status: productId ? 200 : 201 });
}

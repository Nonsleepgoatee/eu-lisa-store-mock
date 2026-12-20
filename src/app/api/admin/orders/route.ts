import { scheduleTestMail } from "@/lib/test-mail";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDenied, requireAdmin } from "@/lib/admin-auth";
import { decryptPII } from "@/lib/crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type OrderRow = {
  id: string;
  order_code: string;
  drop_id: string;
  line_name: string;
  total_twd: number;
  payment_last5: string | null;
  payment_status: string;
  fulfillment_status: string;
  eu_tracking_number: string | null;
  tw_711_tracking_number: string | null;
  active_tracking_source: string;
  status_note: string | null;
  created_at: string;
  recipient_name_enc?: string | null;
  store_711_enc?: string | null;
};
type ItemRow = {
  id: string;
  order_id: string;
  product_id: string;
  quantity: number | string;
  unit_price_twd: number;
  item_status: string;
};
type ProductRow = { id: string; name: string; unit_label: string };

function decryptValue(value: string) {
  const decrypted = decryptPII(value);
  try {
    const parsed: unknown = JSON.parse(decrypted);
    if (parsed && typeof parsed === "object" && "name" in parsed && "code_or_address" in parsed) {
      return `${String(parsed.name)} / ${String(parsed.code_or_address)}`;
    }
  } catch { /* Older records may store the store detail as plain encrypted text. */ }
  return decrypted;
}

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (isDenied(auth)) return auth.response;
  const { searchParams } = new URL(request.url);
  const filter = searchParams.get("status") ?? "all";
  const packing = searchParams.get("packing") === "true";
  const admin = createAdminClient();

  try {
    let query = admin.from("orders")
      .select("id, order_code, drop_id, line_name, total_twd, payment_last5, payment_status, fulfillment_status, eu_tracking_number, tw_711_tracking_number, active_tracking_source, status_note, created_at" + (packing ? ", recipient_name_enc, store_711_enc" : ""))
      .order("created_at", { ascending: false })
      .limit(250);
    if (filter === "gathering") query = query.eq("fulfillment_status", "in_gathering_cart");
    else if (["pending_wire", "last5_submitted", "confirmed", "refund_needed", "refunded"].includes(filter)) query = query.eq("payment_status", filter);
    else if (["in_gathering_cart", "ordered_eu", "in_transit_eu_tw", "arrived_tw", "shipped_711", "out_of_stock"].includes(filter)) query = query.eq("fulfillment_status", filter);

    const { data, error } = await query;
    if (error) throw error;
    // This project does not yet provide generated Supabase Database types. Keep
    // query results narrowed at this boundary instead of propagating its generic error type.
    const orders = (data ?? []) as unknown as OrderRow[];
    const ids = orders.map((order) => order.id);
    const { data: itemData, error: itemsError } = ids.length
      ? await admin.from("order_items").select("id, order_id, product_id, quantity, unit_price_twd, item_status").in("order_id", ids)
      : { data: [], error: null };
    if (itemsError) throw itemsError;
    const rows = (itemData ?? []) as unknown as ItemRow[];
    const productIds = [...new Set(rows.map((item) => item.product_id))];
    const { data: productData, error: productsError } = productIds.length
      ? await admin.from("products").select("id, name, unit_label").in("id", productIds)
      : { data: [], error: null };
    if (productsError) throw productsError;
    const products = (productData ?? []) as unknown as ProductRow[];
    const productMap = new Map(products.map((product) => [product.id, product]));
    const itemsByOrder = new Map<string, Array<Record<string, unknown>>>();
    for (const item of rows) {
      const list = itemsByOrder.get(item.order_id) ?? [];
      list.push({
        ...item,
        quantity: Number(item.quantity),
        name: productMap.get(item.product_id)?.name ?? "商品",
        unit_label: productMap.get(item.product_id)?.unit_label ?? "件",
      });
      itemsByOrder.set(item.order_id, list);
    }

    const result = orders.map((order) => {
      const { recipient_name_enc, store_711_enc, ...safeOrder } = order;
      let packingData: { recipient_name: string; store_711: string } | undefined;
      if (packing) {
        try {
          packingData = {
            recipient_name: recipient_name_enc ? decryptValue(recipient_name_enc) : "",
            store_711: store_711_enc ? decryptValue(store_711_enc) : "",
          };
        } catch {
          packingData = { recipient_name: "資料無法解密", store_711: "資料無法解密" };
        }
      }
      return { ...safeOrder, items: itemsByOrder.get(order.id) ?? [], ...(packingData ? { packing: packingData } : {}) };
    });
    return NextResponse.json({ orders: result }, { headers: { "Cache-Control": "no-store, private" } });
  } catch (error) {
    console.error("Admin order list failed:", error);
    return NextResponse.json({ error: "無法載入訂單資料。" }, { status: 503 });
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (isDenied(auth)) return auth.response;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "資料格式錯誤。" }, { status: 400 }); }
  const orderId = typeof body.order_id === "string" ? body.order_id : "";
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return NextResponse.json({ error: "訂單 ID 無效。" }, { status: 400 });
  const admin = createAdminClient();
  const action = body.action;

  if (action === "confirm_payment") {
    const { error } = await admin.from("orders").update({ payment_status: "confirmed" }).eq("id", orderId).eq("payment_status", "last5_submitted");
    if (error) return NextResponse.json({ error: "確認付款失敗。" }, { status: 500 });
  } else if (action === "refund_needed" || action === "refunded") {
    const itemId = typeof body.item_id === "string" ? body.item_id : "";
    if (itemId) {
      const { error } = await admin.from("order_items").update({ item_status: "out_of_stock" }).eq("id", itemId).eq("order_id", orderId);
      if (error) return NextResponse.json({ error: "更新缺貨商品失敗。" }, { status: 500 });
    } else if (action === "refund_needed") {
      const { error } = await admin.from("order_items").update({ item_status: "out_of_stock" }).eq("order_id", orderId);
      if (error) return NextResponse.json({ error: "標記整筆訂單缺貨失敗。" }, { status: 500 });
      const { error: orderError } = await admin.from("orders").update({ fulfillment_status: "out_of_stock" }).eq("id", orderId);
      if (orderError) return NextResponse.json({ error: "更新整筆訂單缺貨狀態失敗。" }, { status: 500 });
    }
    const { error } = await admin.from("orders").update({ payment_status: action }).eq("id", orderId);
    if (error) return NextResponse.json({ error: "更新退款狀態失敗。" }, { status: 500 });
  } else if (action === "update_fulfillment") {
    const fulfillment = String(body.fulfillment_status ?? "");
    const source = String(body.active_tracking_source ?? "none");
    const eu = typeof body.eu_tracking_number === "string" ? body.eu_tracking_number.trim().slice(0, 120) : "";
    const tw = typeof body.tw_711_tracking_number === "string" ? body.tw_711_tracking_number.trim().slice(0, 120) : "";
    const note = typeof body.status_note === "string" ? body.status_note.trim().slice(0, 2000) : "";
    if (!["in_gathering_cart", "ordered_eu", "in_transit_eu_tw", "arrived_tw", "shipped_711", "out_of_stock"].includes(fulfillment) || !["none", "eu", "tw_711"].includes(source)) return NextResponse.json({ error: "配送狀態或追蹤來源無效。" }, { status: 400 });
    const { error } = await admin.from("orders").update({ fulfillment_status: fulfillment, eu_tracking_number: eu || null, tw_711_tracking_number: tw || null, active_tracking_source: source, status_note: note || null }).eq("id", orderId);
    if (error) return NextResponse.json({ error: "更新配送狀態失敗。" }, { status: 500 });
  } else return NextResponse.json({ error: "不支援的操作。" }, { status: 400 });
  scheduleTestMail();
  return NextResponse.json({ ok: true });
}

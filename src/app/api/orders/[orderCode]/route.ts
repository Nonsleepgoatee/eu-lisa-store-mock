import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ orderCode: string }> };
const codePattern = /^ORD-[0-9]{8}-[A-F0-9]{4}$/;

export async function GET(_request: Request, { params }: RouteContext) {
  const { orderCode } = await params;
  const headers = { "Cache-Control": "no-store, private", "X-Content-Type-Options": "nosniff" };
  if (!codePattern.test(orderCode)) {
    return NextResponse.json({ error: "訂單編號格式不正確。" }, { status: 400, headers });
  }

  try {
    const supabase = createAdminClient();
    // Explicit allow-list: encrypted pickup columns and customer identity are never selected.
    const { data: order, error } = await supabase.from("orders")
      .select("id, order_code, shipping_twd, total_twd, payment_status, fulfillment_status, active_tracking_source, eu_tracking_number, tw_711_tracking_number, status_note, created_at")
      .eq("order_code", orderCode)
      .maybeSingle();
    if (error) throw error;
    if (!order) return NextResponse.json({ error: "找不到此訂單，請確認訂單編號。" }, { status: 404, headers });

    const { data: orderItems, error: itemsError } = await supabase.from("order_items")
      .select("product_id, quantity, unit_price_twd, item_status")
      .eq("order_id", order.id);
    if (itemsError) throw itemsError;

    const productIds = [...new Set((orderItems ?? []).map((item) => item.product_id))];
    let products = new Map<string, { name: string; unit_label: string; is_available: boolean }>();
    if (productIds.length) {
      const { data, error: productsError } = await supabase.from("products")
        .select("id, name, unit_label, is_available")
        .in("id", productIds);
      if (productsError) throw productsError;
      products = new Map((data ?? []).map((product) => [product.id, {
        name: product.name,
        unit_label: product.unit_label,
        is_available: product.is_available,
      }]));
    }

    return NextResponse.json({
      order: {
        order_code: order.order_code,
        total_twd: order.total_twd, shipping_twd: order.shipping_twd,
        payment_status: order.payment_status,
        fulfillment_status: order.fulfillment_status,
        active_tracking_source: order.active_tracking_source,
        eu_tracking_number: order.eu_tracking_number,
        tw_711_tracking_number: order.tw_711_tracking_number,
        status_note: order.status_note,
        created_at: order.created_at,
      },
      items: (orderItems ?? []).map((item) => {
        const product = products.get(item.product_id);
        return {
          product_id: item.product_id,
          name: product?.name ?? "商品",
          unit_label: product?.unit_label ?? "件",
          quantity: item.quantity,
          unit_price_twd: item.unit_price_twd,
          item_status: item.item_status,
          is_available: product?.is_available ?? false,
        };
      }),
    }, { headers });
  } catch (error) {
    console.error("Public order status lookup failed:", error);
    return NextResponse.json({ error: "目前無法查詢訂單，請稍後再試。" }, { status: 503, headers });
  }
}

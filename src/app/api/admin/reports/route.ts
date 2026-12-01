import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDenied, requireAdmin } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const csvCell = (value: string | number) => {
  // Prevent spreadsheet formula injection for all text sourced from customer/catalog data.
  const text = String(value).replace(/[\r\n]+/g, " ");
  const safe = /^[=+\-@\t]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};
const csvRow = (values: Array<string | number>) => values.map(csvCell).join(",");

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (isDenied(auth)) return auth.response;

  const kind = new URL(request.url).searchParams.get("type");
  if (kind !== "items" && kind !== "customers") {
    return NextResponse.json({ error: "報表類型無效。" }, { status: 400 });
  }

  try {
    const admin = createAdminClient();
    const { data: drops, error: dropError } = await admin.from("drops")
      .select("id, title, created_at")
      .order("created_at", { ascending: false })
      .limit(1);
    if (dropError) throw dropError;

    const drop = drops?.[0];
    const lines: string[] = [];
    if (kind === "items") {
      lines.push(csvRow(["商品名稱", "總數量", "營收 (TWD)"]));
    } else {
      lines.push(csvRow(["客戶 LINE 名稱", "訂單編號", "商品名稱", "商品數量", "下單日期"]));
    }

    if (drop) {
      const orders: Array<{ id: string; order_code: string; line_name: string; created_at: string }> = [];
      const orderPageSize = 1000;
      for (let offset = 0; ; offset += orderPageSize) {
        const { data, error } = await admin.from("orders")
          .select("id, order_code, line_name, created_at")
          .eq("drop_id", drop.id)
          .order("created_at", { ascending: true })
          .range(offset, offset + orderPageSize - 1);
        if (error) throw error;
        const page = (data ?? []) as unknown as typeof orders;
        orders.push(...page);
        if (page.length < orderPageSize) break;
      }

      const quantitiesByOrder = new Map(orders.map((order) => [order.id, order]));
      const aggregated = new Map<string, { name: string; quantity: number; revenue: number }>();
      const orderIds = orders.map((order) => order.id);
      const itemPageSize = 1000;
      for (let offset = 0; offset < orderIds.length; offset += itemPageSize) {
        const idBatch = orderIds.slice(offset, offset + itemPageSize);
        const { data, error } = await admin.from("order_items")
          .select("order_id, product_id, quantity, unit_price_twd")
          .in("order_id", idBatch);
        if (error) throw error;
        const itemRows = (data ?? []) as unknown as Array<{ order_id: string; product_id: string; quantity: number | string; unit_price_twd: number }>;
        const productIds = [...new Set(itemRows.map((item) => item.product_id))];
        const { data: productData, error: productsError } = productIds.length
          ? await admin.from("products").select("id, name").in("id", productIds)
          : { data: [], error: null };
        if (productsError) throw productsError;
        const productNames = new Map(((productData ?? []) as unknown as Array<{ id: string; name: string }>).map((product) => [product.id, product.name]));

        for (const item of itemRows) {
          const quantity = Number(item.quantity);
          const name = productNames.get(item.product_id) ?? "商品";
          const order = quantitiesByOrder.get(item.order_id);
          if (kind === "items") {
            const current = aggregated.get(item.product_id) ?? { name, quantity: 0, revenue: 0 };
            current.quantity += quantity;
            current.revenue += quantity * item.unit_price_twd;
            aggregated.set(item.product_id, current);
          } else if (order) {
            lines.push(csvRow([
              order.line_name,
              order.order_code,
              name,
              quantity,
              new Date(order.created_at).toISOString(),
            ]));
          }
        }
      }

      if (kind === "items") {
        for (const row of aggregated.values()) {
          lines.push(csvRow([row.name, Number(row.quantity.toFixed(3)), Math.round(row.revenue)]));
        }
      }
    }

    const filename = kind === "items" ? "current-drop-items.csv" : "current-drop-customers.csv";
    return new NextResponse(`\uFEFF${lines.join("\r\n")}\r\n`, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store, private",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Admin CSV export failed:", error);
    return NextResponse.json({ error: "無法產生報表，請稍後再試。" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

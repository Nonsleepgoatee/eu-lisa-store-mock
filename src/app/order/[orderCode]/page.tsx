import { notFound } from "next/navigation";
import { OrderDetails } from "@/components/order-details";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
type PageProps = { params: Promise<{ orderCode: string }> };

export default async function OrderPage({ params }: PageProps) {
  const { orderCode } = await params;
  if (!/^ORD-[0-9]{8}-[A-F0-9]{4}$/.test(orderCode)) notFound();

  try {
    const supabase = createAdminClient();
    const { data: order, error } = await supabase.from("orders")
      .select("id, order_code, shipping_twd, total_twd, payment_status, created_at")
      .eq("order_code", orderCode).maybeSingle();
    if (error) throw error;
    if (!order) notFound();

    const { data: orderItems, error: itemsError } = await supabase.from("order_items")
      .select("product_id, quantity, unit_price_twd")
      .eq("order_id", order.id);
    if (itemsError) throw itemsError;

    const productIds = [...new Set((orderItems ?? []).map((item) => item.product_id))];
    let names = new Map<string, { name: string; unit_label: string }>();
    if (productIds.length) {
      const { data, error: productsError } = await supabase.from("products").select("id, name, unit_label").in("id", productIds);
      if (productsError) throw productsError;
      names = new Map((data ?? []).map((product) => [product.id, { name: product.name, unit_label: product.unit_label }]));
    }

    return <OrderDetails order={order} items={(orderItems ?? []).map((item) => ({
      ...item,
      quantity: Number(item.quantity),
      ...names.get(item.product_id) ?? { name: "商品", unit_label: "件" },
    }))} bank={{ code: process.env.NEXT_PUBLIC_BANK_CODE ?? "", account: process.env.NEXT_PUBLIC_BANK_ACCOUNT ?? "", accountName: process.env.NEXT_PUBLIC_BANK_ACCOUNT_NAME ?? "" }} />;
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    console.error("Order page data load failed:", error);
    return <main className="mx-auto min-h-[65vh] max-w-xl px-5 py-16"><p className="eyebrow text-clay">Hygge / ORDER</p><h1 className="mt-3 font-serif text-3xl">訂單暫時無法載入</h1><p className="mt-3 text-sm leading-6 text-muted">請稍後重新整理，或透過 LINE 聯繫我們。</p></main>;
  }
}

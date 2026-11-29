import { notFound } from "next/navigation";
import { OrderDetails } from "@/components/order-details";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ orderCode: string }> };

export default async function OrderPage({ params }: PageProps) {
  const { orderCode } = await params;
  if (!/^ORD-[0-9]{8}-[A-F0-9]{4}$/.test(orderCode)) notFound();

  let order: {
    id: string;
    order_code: string;
    line_name: string;
    total_twd: number;
    payment_status: string;
    payment_last5: string | null;
    created_at: string;
  } | null = null;
  let items: { product_id: string; quantity: number; unit_price_twd: number }[] = [];
  let productNames = new Map<string, string>();

  try {
    const supabase = createAdminClient();
    const orderResult = await supabase.from("orders")
      .select("id, order_code, line_name, total_twd, payment_status, payment_last5, created_at")
      .eq("order_code", orderCode).maybeSingle();
    if (orderResult.error) throw orderResult.error;
    order = orderResult.data;
    if (!order) notFound();

    const itemResult = await supabase.from("order_items")
      .select("product_id, quantity, unit_price_twd")
      .eq("order_id", order.id);
    if (itemResult.error) throw itemResult.error;
    items = itemResult.data ?? [];
    const productIds = [...new Set(items.map((item) => item.product_id))];
    if (productIds.length) {
      const productsResult = await supabase.from("products").select("id, name, unit_label").in("id", productIds);
      if (productsResult.error) throw productsResult.error;
      productNames = new Map((productsResult.data ?? []).map((product) => [product.id, `${product.name}|||${product.unit_label}`]));
    }
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    console.error("Order lookup failed:", error);
    return (
      <main className="mx-auto min-h-[65vh] max-w-xl px-5 py-16">
        <p className="eyebrow text-clay">LISA / ORDER</p>
        <h1 className="mt-3 font-serif text-3xl">訂單暫時無法載入</h1>
        <p className="mt-3 text-sm leading-6 text-muted">請稍後重新整理，或透過 LINE 聯繫我們。</p>
      </main>
    );
  }

  return <OrderDetails order={order!} items={items.map((item) => {
    const [name = "商品", unit = "件"] = (productNames.get(item.product_id) ?? "商品|||件").split("|||");
    return { ...item, name, unit_label: unit };
  })} bank={{ code: process.env.NEXT_PUBLIC_BANK_CODE ?? "", account: process.env.NEXT_PUBLIC_BANK_ACCOUNT ?? "", accountName: process.env.NEXT_PUBLIC_BANK_ACCOUNT_NAME ?? "" }} />;
}

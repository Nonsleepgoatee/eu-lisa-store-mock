import { StorefrontCatalog } from "@/components/storefront-catalog";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function ClearancePage() {
  let drop: { id: string; title: string; fulfillment_mode: "local"; products: { id: string; name: string; description: string; collection_label:string; image_urls:string[]; poster_url: string | null; price_twd: number; unit_label: string; unit_step: number }[] } | null = null;
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    try {
      const supabase = await createClient();
      const { data: drops, error } = await supabase.from("drops").select("id, title, created_at").eq("status", "open").eq("fulfillment_mode", "local").order("created_at", { ascending: false }).limit(1);
      if (error) throw error;
      const activeDrop = drops?.[0];
      if (activeDrop) {
        const { data: products, error: productError } = await supabase.from("products").select("id, name, description, poster_url, collection_label, image_urls, price_twd, unit_label, unit_step").eq("drop_id", activeDrop.id).eq("is_available", true).order("created_at", { ascending: true });
        if (productError) throw productError;
        drop = { id: activeDrop.id, title: activeDrop.title, fulfillment_mode: "local", products: (products ?? []).map((product) => ({ ...product, unit_step: Number(product.unit_step) })) };
      }
    } catch (error) { console.error("In-stock catalog could not be loaded:", error); }
  }
  return <main><section className="mx-auto max-w-[1440px] px-5 pb-5 pt-9 sm:px-8 sm:pt-12 lg:px-14"><p className="eyebrow text-clay">READY IN TAIWAN / 7-ELEVEN DELIVERY</p><h1 className="mt-3 font-serif text-4xl sm:text-5xl">現貨出清</h1><p className="mt-3 max-w-2xl text-sm leading-7 text-muted">已在台灣的日常好物，無須等待歐洲採購。下單後由台灣直接出貨，統一使用 7-ELEVEN 店到店。</p></section><StorefrontCatalog drop={drop} /></main>;
}

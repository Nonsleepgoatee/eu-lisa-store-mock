import { StorefrontCatalog } from "@/components/storefront-catalog";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type CatalogDrop = { id: string; title: string; fulfillment_mode: "europe" | "local"; products: { id: string; name: string; description: string; collection_label:string; image_urls:string[]; poster_url: string | null; price_twd: number; unit_label: string; unit_step: number }[] };

export default async function HomePage() {
  let drop: CatalogDrop | null = null;
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    try {
      const supabase = await createClient();
      const { data: drops, error } = await supabase.from("drops").select("id, title, created_at, fulfillment_mode").eq("status", "open").eq("fulfillment_mode", "europe").order("created_at", { ascending: false }).limit(1);
      if (error) throw error;
      const activeDrop = drops?.[0];
      if (activeDrop) {
        const { data: products, error: productError } = await supabase.from("products").select("id, name, description, poster_url, collection_label, image_urls, price_twd, unit_label, unit_step").eq("drop_id", activeDrop.id).eq("is_available", true).order("created_at", { ascending: true });
        if (productError) throw productError;
        drop = { id: activeDrop.id, title: activeDrop.title, fulfillment_mode: "europe", products: (products ?? []).map((product) => ({ ...product, unit_step: Number(product.unit_step) })) };
      }
    } catch (error) { console.error("Europe catalog could not be loaded:", error); }
  }

  return <main>
    
    <StorefrontCatalog drop={drop} />
    <section className="mx-auto grid max-w-[1440px] gap-7 px-5 py-12 sm:px-8 sm:py-16 md:grid-cols-3 lg:px-14">{[["01", "替你走進歐洲小店", "只挑選自己也想帶回家的物件。"], ["02", "清楚安心的代購流程", "每件商品價格與運送方式都先說明。"], ["03", "從店家到你手中", "由歐洲集運，再以台灣 7-ELEVEN 交付。"]].map(([number, title, copy]) => <div key={number} className="border-t border-line pt-4"><p className="eyebrow text-clay">{number} / HOW IT WORKS</p><h2 className="mt-4 font-serif text-xl">{title}</h2><p className="mt-2 text-sm leading-6 text-muted">{copy}</p></div>)}</section>
    <footer className="border-t border-line px-5 py-6 text-center text-[10px] tracking-[.13em] text-muted">Hygge STORE · THOUGHTFULLY SOURCED IN EUROPE · MADE FOR EVERYDAY</footer>
  </main>;
}

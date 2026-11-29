import { StorefrontCatalog } from "@/components/storefront-catalog";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let drop: { id: string; title: string; products: { id: string; name: string; description: string; poster_url: string | null; price_twd: number; unit_label: string; unit_step: number }[] } | null = null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (url && anonKey) {
    try {
      const supabase = await createClient();
      const { data: drops, error: dropError } = await supabase.from("drops").select("id, title, created_at").eq("status", "open").order("created_at", { ascending: false }).limit(1);
      if (dropError) throw dropError;
      const activeDrop = drops?.[0];
      if (activeDrop) {
        const { data: products, error: productError } = await supabase.from("products")
          .select("id, name, description, poster_url, price_twd, unit_label, unit_step")
          .eq("drop_id", activeDrop.id).eq("is_available", true).order("created_at", { ascending: true });
        if (productError) throw productError;
        drop = { id: activeDrop.id, title: activeDrop.title, products: (products ?? []).map((product) => ({ ...product, unit_step: Number(product.unit_step) })) };
      }
    } catch (error) {
      console.error("Public catalog could not be loaded:", error);
    }
  }

  return <main>
    <section className="mx-auto grid max-w-[1440px] gap-8 px-5 pb-9 pt-8 sm:px-8 sm:pb-12 sm:pt-12 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:gap-16 lg:px-14">
      <div className="order-2 max-w-xl lg:order-1">
        <p className="eyebrow mb-5 text-olive">A little Europe, gathered for you</p>
        <h1 className="font-serif text-[3.25rem] leading-[.98] tracking-[-.045em] sm:text-7xl lg:text-[6.5rem]">Objects with<br />a <em className="font-normal text-clay">story</em> to keep.</h1>
        <p className="mt-6 max-w-md text-sm leading-7 text-muted sm:mt-8 sm:text-base">從歐洲街角與獨立小店，替你慢慢挑選值得長久使用的日常物件。每一檔小小選品，都是一封寄給生活的信。</p>
        <a href="#collection" className="mt-8 inline-flex min-h-12 items-center bg-ink px-6 text-xs font-medium tracking-[.13em] text-paper transition hover:bg-clay sm:mt-10">探索本期選品 <span aria-hidden="true" className="ml-5">↗</span></a>
      </div>
      <div className="poster-image min-h-[320px] w-full bg-[#d8d1c4] sm:min-h-[480px] lg:min-h-[540px]" role="img" aria-label="陽光灑落在歐洲老宅餐桌與陶器上" style={{ backgroundImage: "linear-gradient(180deg, transparent 70%, rgba(32,32,28,.2)), url('https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1400&q=90')" }} />
    </section>
    <StorefrontCatalog drop={drop} />
    <section className="mx-auto grid max-w-[1440px] gap-7 px-5 py-12 sm:px-8 sm:py-16 md:grid-cols-3 lg:px-14">
      {[["01", "替你走進歐洲小店", "只挑選自己也想帶回家的物件。"], ["02", "清楚安心的代購流程", "每件商品價格與運送方式都先說明。"], ["03", "從店家到你手中", "由歐洲集運，再以台灣 7-ELEVEN 交付。"]].map(([number, title, copy]) => <div key={number} className="border-t border-line pt-4"><p className="eyebrow text-clay">{number} / HOW IT WORKS</p><h2 className="mt-4 font-serif text-xl">{title}</h2><p className="mt-2 text-sm leading-6 text-muted">{copy}</p></div>)}
    </section>
    <footer className="border-t border-line px-5 py-6 text-center text-[10px] tracking-[.13em] text-muted">LISA STORE · THOUGHTFULLY SOURCED IN EUROPE · MADE FOR EVERYDAY</footer>
  </main>;
}

import Link from "next/link";
import { ProductCard } from "@/components/product-card";

const picks = [
  {
    name: "La Maison de Lilo — 亞麻小巾",
    detail: "法國・諾曼第 / 預購選品",
    price: "NT$ 680",
    image:
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85",
    tone: "#d8d1c4",
  },
  {
    name: "Atelier September — 陶器花器",
    detail: "丹麥・哥本哈根 / 限量 8 件",
    price: "NT$ 1,480",
    image:
      "https://images.unsplash.com/photo-1578500494198-246f612d3b3d?auto=format&fit=crop&w=900&q=85",
    tone: "#ded6ca",
  },
  {
    name: "Olive Objects — 餐桌小盤",
    detail: "葡萄牙・里斯本 / 預購選品",
    price: "NT$ 920",
    image:
      "https://images.unsplash.com/photo-1610701596007-11502861dcfa?auto=format&fit=crop&w=900&q=85",
    tone: "#d8d5c6",
  },
];

export default function HomePage() {
  return (
    <main>
      <section className="mx-auto grid max-w-[1440px] gap-8 px-5 pb-12 pt-9 sm:px-8 sm:pb-20 sm:pt-14 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:gap-16 lg:px-14">
        <div className="order-2 max-w-xl lg:order-1">
          <p className="eyebrow mb-5 text-olive">A little Europe, gathered for you</p>
          <h1 className="font-serif text-[3.4rem] leading-[.98] tracking-[-.045em] sm:text-7xl lg:text-[6.5rem]">
            Objects with<br />a <em className="font-normal text-clay">story</em> to keep.
          </h1>
          <p className="mt-6 max-w-md text-sm leading-7 text-muted sm:mt-8 sm:text-base">
            從歐洲街角與獨立小店，替你慢慢挑選值得長久使用的日常物件。每一檔小小選品，都是一封寄給生活的信。
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-5 sm:mt-10">
            <Link href="#collection" className="inline-flex min-h-12 items-center bg-ink px-6 text-xs font-medium tracking-[.13em] text-paper transition hover:bg-clay">
              探索本期選品 <span aria-hidden="true" className="ml-5">↗</span>
            </Link>
            <span className="text-xs text-muted">EUROPE → TAIWAN</span>
          </div>
        </div>
        <div className="order-1 relative lg:order-2">
          <div
            className="poster-image min-h-[360px] w-full sm:min-h-[520px]"
            role="img"
            aria-label="陽光灑落在歐洲老宅餐桌與陶器上"
            style={{ backgroundImage: "linear-gradient(180deg, transparent 70%, rgba(32,32,28,.2)), url('https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1400&q=90')", backgroundColor: "#d8d1c4" }}
          />
          <div className="absolute bottom-4 left-4 bg-paper/90 px-4 py-3 backdrop-blur-sm sm:bottom-6 sm:left-6">
            <p className="eyebrow text-clay">The current edit</p>
            <p className="mt-1 font-serif text-lg">慢日子的餐桌</p>
          </div>
          <span className="absolute right-4 top-4 text-[10px] tracking-[.16em] text-white sm:right-6 sm:top-6">ISSUE Nº 04 / 2026</span>
        </div>
      </section>

      <section id="collection" className="border-y border-line bg-[#f1efe9]">
        <div className="mx-auto max-w-[1440px] px-5 py-12 sm:px-8 sm:py-16 lg:px-14">
          <div className="mb-7 flex items-end justify-between sm:mb-10">
            <div>
              <p className="eyebrow mb-3 text-olive">The current edit / 04</p>
              <h2 className="font-serif text-3xl tracking-tight sm:text-4xl">帶一點歐洲回家</h2>
            </div>
            <span className="hidden text-xs text-muted sm:block">本檔收單至 06.18</span>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-10">
            {picks.map((product) => <ProductCard key={product.name} {...product} />)}
            <Link href="/about" className="col-span-2 flex min-h-44 flex-col justify-between border border-line bg-paper p-5 transition hover:border-clay sm:col-span-1 sm:min-h-0 sm:aspect-[4/5] sm:p-6">
              <span className="eyebrow text-clay">A slower way to shop</span>
              <span>
                <span className="block font-serif text-2xl leading-tight sm:text-3xl">少一點匆忙，<br />多一點喜歡。</span>
                <span className="mt-4 inline-block text-xs text-muted">認識 LISA <span aria-hidden="true">↗</span></span>
              </span>
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-[1440px] gap-7 px-5 py-12 sm:px-8 sm:py-16 md:grid-cols-3 lg:px-14">
        {[
          ["01", "替你走進歐洲小店", "只挑選自己也想帶回家的物件。"],
          ["02", "清楚安心的代購流程", "每件商品價格與運送方式都先說明。"],
          ["03", "從店家到你手中", "由歐洲集運，再以台灣 7-ELEVEN 交付。"],
        ].map(([number, title, copy]) => (
          <div key={number} className="border-t border-line pt-4">
            <p className="eyebrow text-clay">{number} / HOW IT WORKS</p>
            <h3 className="mt-4 font-serif text-xl">{title}</h3>
            <p className="mt-2 text-sm leading-6 text-muted">{copy}</p>
          </div>
        ))}
      </section>
      <footer className="border-t border-line px-5 py-6 text-center text-[10px] tracking-[.13em] text-muted sm:px-8">
        LISA STORE · THOUGHTFULLY SOURCED IN EUROPE · MADE FOR EVERYDAY
      </footer>
    </main>
  );
}

import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "關於Hygge — Hygge STORE",
  description: "認識 Hygge：把歐洲日常裡的小小美好，帶進你的生活。",
};

export default function AboutPage() {
  return (
    <main><section className="mx-auto grid max-w-[1440px] gap-8 px-5 pb-9 pt-8 sm:px-8 sm:pb-12 sm:pt-12 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:gap-16 lg:px-14">
      <div className="order-2 max-w-xl lg:order-2"><p className="eyebrow mb-5 text-olive">A little Europe, gathered for you</p><h1 className="font-serif text-[3.25rem] leading-[.98] tracking-[-.045em] sm:text-7xl lg:text-[6.5rem]">Objects with<br />a <em className="font-normal text-clay">story</em> to keep.</h1><p className="mt-6 max-w-md text-sm leading-7 text-muted sm:mt-8 sm:text-base">從歐洲街角與獨立小店，替你慢慢挑選值得長久使用的日常物件。每一檔小小選品，都是一封寄給生活的信。</p><a href="/#collection" className="mt-8 inline-flex min-h-12 items-center bg-ink px-6 text-xs font-medium tracking-[.13em] text-paper transition hover:bg-clay sm:mt-10">探索本期選品 <span aria-hidden="true" className="ml-5">↗</span></a></div>
      <div className="poster-image min-h-[320px] w-full bg-[#d8d1c4] sm:min-h-[480px] lg:min-h-[540px]" role="img" aria-label="陽光灑落在歐洲老宅餐桌與陶器上" style={{ backgroundImage: "linear-gradient(180deg, transparent 70%, rgba(32,32,28,.2)), url('https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1400&q=90')" }} />
    </section><section className="mx-auto grid min-h-[calc(100vh-76px)] max-w-[1440px] items-center gap-10 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-2 lg:gap-20 lg:px-14 lg:py-20">
      <div className="order-2 max-w-xl lg:order-1">
        <p className="eyebrow text-olive">A slower kind of everyday</p>
        <h2 className="mt-5 font-serif text-5xl leading-[1.05] tracking-[-.04em] sm:text-6xl">關於Hygge</h2>
        <p className="mt-7 text-base leading-8 text-muted sm:text-lg sm:leading-9">
          Hygge 相信，讓生活變得更好的，不一定是什麼大事；可能只是一只在南法小鎮手作、盛著晨光的陶器香氛燈。我們走訪歐洲獨立工坊，挑選兼具實用與溫度的日常物件，再把這些靈感帶回台灣，讓每個平凡的角落，都多一點值得停留的美好。
        </p>
        <Link href="/#collection" className="mt-8 inline-flex border-b border-ink pb-2 text-sm transition-colors hover:border-clay hover:text-clay">
          探索本期選品 <span aria-hidden="true" className="ml-3">↗</span>
        </Link>
      </div>
      <div
        role="img"
        aria-label="Hygge 精選的手作陶器香氛燈產品插畫"
        className="poster-image order-1 min-h-[360px] w-full bg-[#e8e2d7] sm:min-h-[520px] lg:order-2"
        style={{ backgroundImage: "url('/hygge-product.svg')" }}
      />
    </section></main>
  );
}

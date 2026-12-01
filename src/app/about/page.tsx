import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "關於 LISA — LISA STORE",
  description: "認識 LISA：把歐洲日常裡的小小美好，帶進你的生活。",
};

export default function AboutPage() {
  return (
    <main className="mx-auto grid min-h-[calc(100vh-76px)] max-w-[1440px] items-center gap-10 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-2 lg:gap-20 lg:px-14 lg:py-20">
      <div className="order-2 max-w-xl lg:order-1">
        <p className="eyebrow text-olive">A slower kind of everyday</p>
        <h1 className="mt-5 font-serif text-5xl leading-[1.05] tracking-[-.04em] sm:text-6xl">關於 LISA</h1>
        <p className="mt-7 text-base leading-8 text-muted sm:text-lg sm:leading-9">
          LISA 相信，讓生活變得更好的，不一定是什麼大事；可能只是一只在南法小鎮手作、盛著晨光的陶器香氛燈。我們走訪歐洲獨立工坊，挑選兼具實用與溫度的日常物件，再把這些靈感帶回台灣，讓每個平凡的角落，都多一點值得停留的美好。
        </p>
        <Link href="/#collection" className="mt-8 inline-flex border-b border-ink pb-2 text-sm transition-colors hover:border-clay hover:text-clay">
          探索本期選物 <span aria-hidden="true" className="ml-3">↗</span>
        </Link>
      </div>
      <div
        role="img"
        aria-label="LISA 精選的手作陶器香氛燈產品插畫"
        className="poster-image order-1 min-h-[360px] w-full bg-[#e8e2d7] sm:min-h-[520px] lg:order-2"
        style={{ backgroundImage: "url('/lisa-product.svg')" }}
      />
    </main>
  );
}

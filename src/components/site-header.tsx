import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-paper">
      <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between px-5 sm:h-[76px] sm:px-8 lg:px-14">
        <Link href="/" aria-label="LISA 首頁" className="group flex items-center gap-2">
          <span className="font-serif text-[1.75rem] tracking-[-.08em]">lisa<span className="text-clay">.</span></span>
          <span className="hidden border-l border-line pl-2 text-[9px] leading-[1.4] tracking-[.12em] text-muted sm:block">EUROPEAN<br />FINDS</span>
        </Link>
        <nav aria-label="主要導覽" className="flex items-center gap-5 text-[11px] tracking-[.08em] sm:gap-9 sm:text-xs">
          <Link className="transition hover:text-clay" href="/#collection">本期選品</Link>
          <Link className="hidden transition hover:text-clay sm:block" href="/about">關於 LISA</Link>
          <Link className="border border-ink px-3 py-2 transition hover:bg-ink hover:text-paper sm:px-4" href="/orders">查詢訂單</Link>
        </nav>
      </div>
    </header>
  );
}

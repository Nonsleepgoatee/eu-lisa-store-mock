import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-paper">
      <div className="mx-auto flex min-h-[68px] max-w-[1440px] items-center justify-between gap-4 px-5 sm:min-h-[76px] sm:px-8 lg:px-14">
        <Link href="/" className="font-serif text-2xl tracking-[0.12em]" aria-label="LISA STORE 首頁">
          LISA
        </Link>
        <nav aria-label="主要導覽" className="flex items-center gap-4 text-xs sm:gap-8 sm:text-sm">
          <Link href="/#collection" className="transition-colors hover:text-clay">本期選物</Link>
          <Link href="/clearance" className="transition-colors hover:text-clay">現貨出清</Link>
          <Link href="/about" className="transition-colors hover:text-clay">關於LISA</Link>
          <Link href="/track" className="transition-colors hover:text-clay">訂單查詢</Link>
        </nav>
      </div>
    </header>
  );
}

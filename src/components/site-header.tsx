import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-paper">
      <div className="mx-auto flex min-h-[68px] max-w-[1440px] flex-wrap items-center justify-between gap-2 py-3 px-5 sm:min-h-[76px] sm:px-8 lg:px-14">
        <Link href="/" className="font-serif text-2xl tracking-[0.12em]" aria-label="Hygge STORE 首頁">
          Hygge
        </Link>
        <nav aria-label="主要導覽" className="flex flex-wrap items-center gap-3 text-xs sm:gap-8 sm:text-sm">
          <Link href="/" className="transition-colors hover:text-clay">本期選品</Link>
          <Link href="/clearance" className="transition-colors hover:text-clay">現貨出清</Link>
          <Link href="/about" className="transition-colors hover:text-clay">關於Hygge</Link>
          <Link href="/track" className="transition-colors hover:text-clay">訂單查詢</Link>
        </nav>
      </div>
    </header>
  );
}

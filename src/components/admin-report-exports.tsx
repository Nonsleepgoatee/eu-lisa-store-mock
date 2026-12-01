export function AdminReportExports() {
  return (
    <section className="mt-8 border border-line bg-white/30 p-5 sm:p-6">
      <p className="eyebrow text-clay">CURRENT DROP / CSV EXPORTS</p>
      <h2 className="mt-2 font-serif text-2xl">本期報表下載</h2>
      <p className="mt-2 text-sm leading-6 text-muted">報表僅提供已登入管理員下載，資料範圍與「本期訂單總數」相同。</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <a href="/api/admin/reports?type=items" className="flex min-h-12 items-center justify-between border border-ink px-4 text-xs tracking-wide transition hover:bg-ink hover:text-paper">
          <span>下載商品銷售報表</span><span aria-hidden="true">CSV ↗</span>
        </a>
        <a href="/api/admin/reports?type=customers" className="flex min-h-12 items-center justify-between border border-ink px-4 text-xs tracking-wide transition hover:bg-ink hover:text-paper">
          <span>下載顧客訂單明細</span><span aria-hidden="true">CSV ↗</span>
        </a>
      </div>
      <p className="mt-3 text-[11px] leading-5 text-muted">商品報表含品名、合計數量與營收；顧客明細含 LINE 名稱、訂單編號、商品、數量與下單時間。</p>
    </section>
  );
}

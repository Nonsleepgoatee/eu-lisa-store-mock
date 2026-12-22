import { Suspense } from "react";
import { AdminLoginForm } from "@/components/admin-login-form";

export default function AdminLoginPage() {
  return (
    <main className="mx-auto min-h-[calc(100vh-68px)] max-w-md px-5 py-16 sm:min-h-[calc(100vh-76px)] sm:py-24">
      <p className="eyebrow text-clay">Hygge / PRIVATE AREA</p>
      <h1 className="mt-3 font-serif text-4xl">管理員登入</h1>
      <p className="mt-3 text-sm leading-6 text-muted">請使用已建立於 Supabase Auth 的管理員帳號。</p>
      <Suspense fallback={<div className="mt-8 h-64 animate-pulse bg-[#efede7]" />}>
        <AdminLoginForm />
      </Suspense>
    </main>
  );
}

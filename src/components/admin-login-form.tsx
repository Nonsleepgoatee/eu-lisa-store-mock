"use client";

import { FormEvent, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function AdminLoginForm() {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const setupRequired = searchParams.get("setup") === "required";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) throw signInError;
      const next = searchParams.get("next");
      window.location.assign(next?.startsWith("/admin") ? next : "/admin");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to sign in.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 space-y-5">
      {setupRequired && <p role="alert" className="border border-clay/40 bg-clay/10 p-3 text-sm">Add your Supabase URL and anon key to the server environment before using the admin console.</p>}
      <label className="block text-xs tracking-wide">Email
        <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 min-h-12 w-full border border-line bg-transparent px-3 outline-none focus:border-clay" />
      </label>
      <label className="block text-xs tracking-wide">Password
        <input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 min-h-12 w-full border border-line bg-transparent px-3 outline-none focus:border-clay" />
      </label>
      {error && <p role="alert" className="text-sm text-clay">{error}</p>}
      <button disabled={busy || setupRequired} className="min-h-12 w-full bg-ink px-5 text-xs tracking-[.14em] text-paper disabled:opacity-50">{busy ? "登入中…" : "登入管理後台"}</button>
    </form>
  );
}

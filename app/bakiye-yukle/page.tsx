"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Plus, Wallet } from "lucide-react";
import "./wallet.css";
import Link from "next/link";
import { getSupabase } from "@/lib/supabase";

const currency = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });

export default function TopUpPage() {
  const [balance, setBalance] = useState<number | null>(null);
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const request = useRef<{ amount: number; id: string } | null>(null);

  useEffect(() => {
    async function load() {
      const client = getSupabase();
      if (!client) throw new Error();
      const { data: { user } } = await client.auth.getUser();
      if (!user) { window.location.replace("/giris/"); return; }
      const { data, error } = await client.from("account_balances").select("balance").eq("user_id", user.id).maybeSingle();
      if (error) throw error;
      setBalance(Number(data?.balance ?? 0));
    }
    void load().catch(() => setMessage("Bakiye alınamadı. Sayfayı yenileyin."));
  }, []);

  async function loadBalance(event: FormEvent) {
    event.preventDefault();
    const client = getSupabase();
    if (!client || pending.current || balance === null) return;
    pending.current = true;
    setBusy(true);
    setMessage("");
    try {
      const value = Number(amount);
      if (request.current?.amount !== value) request.current = { amount: value, id: crypto.randomUUID() };
      const { data, error } = await client.rpc("demo_top_up", { amount: value, request_id: request.current.id });
      if (error) throw error;
      setBalance(Number(data));
      setMessage(currency.format(value) + " demo bakiyesi yüklendi.");
      setAmount("");
      request.current = null;
    } catch {
      setMessage("Yükleme doğrulanamadı. Aynı tutarla tekrar deneyin.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="wallet-page container">
      <Link className="back-link" href="/ayarlar/"><ArrowLeft size={17} /> Hesap ayarları</Link>
      <h1>Bakiye yükle</h1>
      <div className="wallet-layout">
        <section className="wallet-summary" aria-labelledby="balance-title">
          <Wallet size={28} aria-hidden="true" />
          <h2 id="balance-title">Kullanılabilir bakiye</h2>
          <strong>{balance === null ? "—" : currency.format(balance)}</strong>
        </section>
        <form onSubmit={loadBalance} className="wallet-form">
          <h2><label htmlFor="amount">Yüklenecek tutar</label></h2>
          <div className="wallet-amount">
            <input id="amount" type="number" inputMode="decimal" required min="0.01" max="10000" step="0.01"
              placeholder="0,00" aria-describedby="amount-limit" value={amount} disabled={busy}
              onChange={event => setAmount(event.target.value)} />
            <span>TL</span>
          </div>
          <small id="amount-limit">Tek işlemde en fazla 10.000 TL yükleyebilirsin.</small>
          <p>Demo bakiyesi hesabına eklenir. Gerçek ödeme alınmaz.</p>
          <button className="primary-button" disabled={busy || balance === null}>
            <Plus size={18} /> {busy ? "Yükleniyor…" : "Bakiye yükle"}
          </button>
          <div role="status" className="wallet-status">{message}</div>
        </form>
      </div>
    </main>
  );
}

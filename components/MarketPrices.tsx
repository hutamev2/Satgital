"use client";

import { useEffect, useState, type FormEvent } from "react";
import { getSupabase } from "@/lib/supabase";
import styles from "./MarketPrices.module.css";

export function MarketPrices() {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const db = getSupabase();
    if (db) void db.rpc("can_record_market_price").then(({ data }) => setReady(data === true));
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const db = getSupabase();
    if (!db || busy || !ready) return;
    const title = String(values.get("title")).trim();
    const date = new Date(String(values.get("date")));
    const age = Date.now() - date.getTime();
    if (!Number.isFinite(age) || age < 0 || age >= 7 * 86400000 || title.length < 2) {
      setMessage("Model adını ve son yedi gün içinde bir gözlem zamanı gir.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await db.from("comparison_offers").upsert({
        source: values.get("source"),
        source_listing_id: values.get("id"),
        title,
        price_try: Number(values.get("price")),
        observed_at: date.toISOString(),
      }, { onConflict: "source,source_listing_id" });
      if (error) throw error;
      setMessage(title + " için fiyat kaydedildi.");
      form.reset();
    } catch {
      setMessage("Kaydedilemedi. Bağlantıyı ve kayıt yetkisini kontrol et.");
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return null;
  return <section className={styles.card}>
    <h2>Piyasa fiyatı ekle</h2>
    <p>Yalnızca kullanım iznin olan fiyatları gir. Aynı kaynak ve ilan numarası mevcut kaydı günceller. Fiyatlar gözlemden itibaren 7 gün kullanılır.</p>
    <form onSubmit={save}>
      <label>Kaynak<select name="source"><option>Sahibinden</option><option>Letgo</option><option>Dolap</option></select></label>
      <label>İlan numarası<input name="id" required pattern="[A-Za-z0-9_\-]{1,80}" maxLength={80}/></label>
      <label>Marka ve model<input name="title" required minLength={2} maxLength={100} placeholder="iPhone 13 128 GB"/></label>
      <label>İlan fiyatı (TL)<input name="price" type="number" required min="0.01" max="9999999999.99" step="0.01"/></label>
      <label>Gözlem zamanı<input name="date" type="datetime-local" required/></label>
      <button className="primary-button" disabled={busy}>{busy ? "Kaydediliyor…" : "Fiyatı kaydet"}</button>
    </form>
    <div role="status">{message}</div>
  </section>;
}

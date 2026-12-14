"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";

const filters = [
  { id: "sent", label: "Verdiğim" },
  { id: "pending", label: "Bekleyen" },
  { id: "received", label: "Gelen" },
  { id: "accepted", label: "Kabul edilen" },
  { id: "rejected", label: "Reddedilen" },
] as const;

const statusLabels = {
  pending: "Yanıt bekliyor",
  accepted: "Kabul edildi",
  rejected: "Reddedildi",
};

const currency = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });

export default function OffersPage() {
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>("sent");
  const [message, setMessage] = useState("Teklifler yükleniyor…");

  async function readOffers(userId: string) {
    const db = getSupabase();
    if (!db) throw new Error("Bağlantı kurulamadı.");
    const { data, error } = await db.from("listing_offers")
      .select("id,amount,status,buyer_id,seller_id,listing_id,listing:listings(title,status)")
      .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
      .order("amount", { ascending: false });
    if (error) throw error;
    return data as unknown as {
      id: string;
      amount: number;
      status: keyof typeof statusLabels;
      buyer_id: string;
      listing_id: string;
      listing: { title: string; status: string } | null;
    }[];
  }

  const [offers, setOffers] = useState<Awaited<ReturnType<typeof readOffers>>>([]);
  const [viewer, setViewer] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      const db = getSupabase();
      if (!db) throw new Error();
      const { data: { user } } = await db.auth.getUser();
      if (!active) return;
      if (!user) { window.location.replace("/giris/?next=/tekliflerim/"); return; }
      const rows = await readOffers(user.id);
      if (!active) return;
      setViewer(user.id);
      setOffers(rows);
      setMessage("");
    }
    void load().catch(() => { if (active) setMessage("Teklifler alınamadı. Sayfayı yenile."); });
    return () => { active = false; };
  }, []);

  const groups = {
    sent: offers.filter(offer => offer.buyer_id === viewer),
    pending: offers.filter(offer => offer.status === "pending" && offer.listing?.status === "published"),
    accepted: offers.filter(offer => offer.status === "accepted"),
    rejected: offers.filter(offer => offer.status === "rejected"),
    received: offers.filter(offer => offer.buyer_id !== viewer),
  };

  return <main className="page-shell"><div className="container">
    <header className="page-intro"><h1>Tekliflerim</h1></header>
    <div className="listing-filters" aria-label="Teklif filtreleri">
      {filters.map(({ id, label }) => <button key={id} type="button"
        className={filter === id ? "active" : undefined} aria-pressed={filter === id}
        onClick={() => setFilter(id)}>{label} <span>{groups[id].length}</span></button>)}
    </div>
    {message && <p role="status">{message}</p>}
    {!message && groups[filter].length === 0 && <div className="my-listings-empty">
      <p>Bu bölümde henüz teklif yok.</p>
      <Link className="manage-button" href="/ilanlar/">İlanlara göz at</Link>
    </div>}
    <div className="managed-listing-grid offer-list">
      {groups[filter].map(offer => {
        const published = offer.listing?.status === "published";
        return <article className="form-section offer-card" key={offer.id}>
          <h2>{offer.listing?.title ?? "Yayında olmayan ilan"}</h2>
          <p><strong>{currency.format(offer.amount)}</strong> · {offer.buyer_id === viewer ? "Verdiğin teklif" : "Gelen teklif"}</p>
          <p>{published ? statusLabels[offer.status] : "İlan yayında değil"}</p>
          {published && <Link className="manage-button" href={`/ilan-detay/?id=${offer.listing_id}`}>
            {offer.status === "pending" && offer.buyer_id !== viewer ? "Teklifi değerlendir" : "İlanı aç"}
          </Link>}
        </article>;
      })}
    </div>
  </div></main>;
}

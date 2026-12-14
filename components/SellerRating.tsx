"use client";

import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { getSupabase } from "@/lib/supabase";

type Summary = { score: number | null; count: number };

export function SellerRating({ listingId = null }: { listingId?: string | null }) {
  const [summary, setSummary] = useState<Summary | null>(null);
  useEffect(() => {
    let active = true;
    const db = getSupabase();
    if (!db) return;
    void db.rpc("seller_summary", { item_id: listingId }).then(({ data }) => {
      if (active) setSummary(data);
    });
    return () => { active = false; };
  }, [listingId]);

  if (!summary) return listingId ? <span>İlan sahibi</span> : null;
  return <span className="seller-rating"><Star size={16} fill="currentColor" />
    {summary.score === null ? "Henüz puan yok" :
      `${summary.score.toLocaleString("tr-TR", { minimumFractionDigits: 1 })} / 5 · ${summary.count} değerlendirme`}
  </span>;
}

export function PurchaseRating({ orderId, initial }: { orderId: string; initial?: number }) {
  const [rating, setRating] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function save(score: number) {
    const db = getSupabase();
    if (!db || busy) return;
    setBusy(true);
    try {
      const { error } = await db.rpc("rate_purchase", { purchase_id: orderId, score });
      setFailed(Boolean(error));
      if (!error) setRating(score);
    } finally { setBusy(false); }
  }
  return <div className="purchase-rating" role="group" aria-label="Satıcıyı puanla">
    <span aria-live="polite">{failed ? "Puan kaydedilemedi. Tekrar dene." : rating ? `Satıcıya verdiğin puan ${rating}/5` : "Satıcıyı puanla"}</span>
    {[1, 2, 3, 4, 5].map(score =>
      <button key={score} type="button" disabled={busy} aria-label={`${score} yıldız`}
        aria-pressed={rating === score} onClick={() => void save(score)}>
        <Star size={22} fill={score <= (rating ?? 0) ? "currentColor" : "none"} />
      </button>
    )}
  </div>;
}

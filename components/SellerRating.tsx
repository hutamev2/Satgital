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

export type Review = { stars: number; text: string };

export function PurchaseRating({ orderId, initial }: { orderId: string; initial?: Review }) {
  const [saved, setSaved] = useState(initial);
  const [stars, setStars] = useState(initial?.stars ?? 0);
  const [text, setText] = useState(initial?.text ?? "");
  const [editing, setEditing] = useState(!initial);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function save() {
    const db = getSupabase();
    if (!db || busy || !stars) return;
    setBusy(true);
    try {
      const { error } = await db.rpc("review_purchase", { purchase_id: orderId, score: stars, feedback: text.trim() });
      setFailed(Boolean(error));
      if (!error) {
        setSaved({ stars, text: text.trim() });
        setEditing(false);
      }
    } finally { setBusy(false); }
  }
  if (!editing && saved) return <div className="sent-review" role="status">
    <strong>Değerlendirmen · {saved.stars}/5</strong>
    {saved.text && <p>{saved.text}</p>}
    <button className="manage-button" onClick={() => setEditing(true)}>Düzenle</button>
  </div>;
  return <form className="review-form" onSubmit={event => { event.preventDefault(); void save(); }}>
    <div className="purchase-rating" role="group" aria-label="Satıcıyı puanla">
      <span aria-live="polite">Satıcıyı puanla {stars > 0 && `· ${stars}/5`}</span>
      {[1, 2, 3, 4, 5].map(score =>
        <button key={score} type="button" disabled={busy} aria-label={`${score} yıldız`}
          aria-pressed={stars === score} onClick={() => setStars(score)}>
          <Star size={22} fill={score <= stars ? "currentColor" : "none"} />
        </button>
      )}
    </div>
    <label>Yorumun (isteğe bağlı)
      <textarea rows={3} maxLength={400} disabled={busy} value={text} onChange={e => setText(e.target.value)}
        placeholder="Ürün ve satıcıyla ilgili deneyimini paylaş." />
    </label>
    <small>Yorumun satıcı profilinde adın gizlenerek yayınlanır. Kişisel bilgi paylaşma.</small>
    {failed && <p role="alert">Değerlendirme kaydedilemedi. Tekrar dene.</p>}
    <div>
      <button className="primary-button" disabled={!stars || busy}>{busy ? "Kaydediliyor…" : "Değerlendirmeyi kaydet"}</button>
      {saved && <button type="button" className="manage-button" disabled={busy} onClick={() => {
        setEditing(false); setFailed(false); setStars(saved.stars); setText(saved.text);
      }}>Vazgeç</button>}
    </div>
  </form>;
}

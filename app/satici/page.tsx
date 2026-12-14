"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Check, Link2, MapPin, ShieldCheck, Star, Store } from "lucide-react";
import { ListingCard } from "@/components/ListingCard";
import { fetchPublishedListings } from "@/lib/live-listings";
import { getSupabase } from "@/lib/supabase";
import type { Listing } from "@/lib/data";

type Reputation = {
  count: number;
  score: number | null;
  sales: number;
  distribution: number[];
  reviews: { stars: number; text: string | null; date: string | null }[];
};
type Seller = { name: string; own: boolean; listings: Listing[] };

export default function SellerPage() {
  return <main className="page-shell seller-page"><div className="container">
    <Link href="/ilanlar/" className="back-link"><ArrowLeft size={17} /> İlanlara dön</Link>
    <Suspense fallback={<p>Profil yükleniyor…</p>}><SellerRoute /></Suspense>
  </div></main>;
}

function SellerRoute() {
  const id = useSearchParams().get("id") ?? "";
  if (!/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id)) return <p>Satıcı bulunamadı.</p>;
  return <SellerProfile id={id} key={id} />;
}

function SellerProfile({ id }: { id: string }) {
  const [seller, setSeller] = useState<Seller>();
  const [reputation, setReputation] = useState<Reputation>();
  const [ratingStatus, setRatingStatus] = useState("Değerlendirmeler yükleniyor…");
  const [error, setError] = useState("");
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [retry, setRetry] = useState(false);
  const [share, setShare] = useState("");
  const [category, setCategory] = useState("");

  useEffect(() => {
    let active = true;
    const db = getSupabase();
    if (!db) { setError("Bağlantı kurulamadı."); return; }
    void Promise.all([fetchPublishedListings(undefined, id), db.auth.getSession()]).then(([listings, auth]) => {
      if (!active) return;
      const me = auth.data.session?.user;
      const own = me?.id === id;
      if (!listings.length && !own) { setError("Bu satıcının şu anda yayında ilanı yok."); return; }
      const name = listings[0]?.sellerName || (own && String(me?.user_metadata.full_name ?? "")) || "Satgital Kullanıcısı";
      setSeller({ name, listings, own });
    }).catch(() => { if (active) setError("Profil yüklenemedi. Sayfayı yenileyip tekrar dene."); });
    void db.rpc("seller_reviews", { seller: id, page_index: 0 }).then(({ data, error }) => {
      if (!active) return;
      if (data) setReputation(data);
      else setRatingStatus(error?.code === "PGRST202" ? "Değerlendirme sistemi henüz etkin değil." : "Değerlendirmeler yüklenemedi.");
    });
    return () => { active = false; };
  }, [id]);

  async function loadMore() {
    const db = getSupabase();
    if (!db || !reputation || loading) return;
    setLoading(true);
    try {
      const { data } = await db.rpc("seller_reviews", { seller: id, page_index: reputation.reviews.length / 10 });
      setRetry(!data);
      if (data) setReputation({ ...data, reviews: [...reputation.reviews, ...data.reviews] });
    } finally { setLoading(false); }
  }
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(location.href);
      setShare("Bağlantı kopyalandı");
    } catch { setShare("Adres çubuğundaki bağlantıyı kopyalayabilirsin."); }
  }
  if (error) return <p role="status">{error}</p>;
  if (!seller) return <p role="status">Profil yükleniyor…</p>;
  const initials = seller.name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("").toLocaleUpperCase("tr");
  const cities = new Set(seller.listings.map(item => item.location));
  const categories = Array.from(new Set(seller.listings.map(row => row.category)));
  const rows = seller.listings.filter(row => !category || row.category === category);
  return <>
    <section className="seller-cover">
      <div className="seller-monogram" aria-hidden="true">{initials}</div>
      <div className="seller-name">
        <span><Store size={15} /> Satıcı profili</span>
        <h1>{seller.name}</h1>
        <div>
          <span><strong>{seller.listings.length}</strong> aktif ilan</span>
          {cities.size > 0 && <span className="seller-location"><MapPin size={14} />
            {cities.size === 1 ? seller.listings[0].location : `${cities.size} şehir`}</span>}
          {reputation && <span><strong>{reputation.sales}</strong> satış</span>}
          {reputation && reputation.score !== null &&
            <button onClick={() => setReviewsOpen(true)}><Star size={16} fill="currentColor" />
              {reputation.score.toFixed(1).replace(".", ",")} · {reputation.count} değerlendirme</button>}
        </div>
      </div>
      <div className="seller-tools">
        {seller.own && <Link href="/ilanlarim/">İlanlarımı yönet</Link>}
        {seller.listings.length > 0 && <button onClick={copyLink}>{share ? <Check /> : <Link2 />} {share || "Profili paylaş"}</button>}
      </div>
    </section>
    <div className="seller-tabs">
      <button aria-pressed={!reviewsOpen} onClick={() => setReviewsOpen(false)}>İlanlar ({seller.listings.length})</button>
      <button aria-pressed={reviewsOpen} onClick={() => setReviewsOpen(true)}>Değerlendirmeler {reputation && `(${reputation.count})`}</button>
    </div>
    {reviewsOpen ? <section className="seller-reviews">
      <div className="review-summary">
        <h2>Satıcı puanı</h2>
        {reputation?.score != null && <>
          <strong>{reputation.score.toFixed(1).replace(".", ",")} <small>/ 5</small></strong>
          {[5, 4, 3, 2, 1].map(stars => {
            const count = reputation.distribution[stars - 1];
            return <div className="rating-bar" key={stars}><span>{stars} ★</span>
              <progress max={reputation.count} value={count} aria-label={`${stars} yıldız`} /><span>{count}</span></div>;
          })}
        </>}
        <p><ShieldCheck size={19} /> Yalnızca alışverişini tamamlayan alıcılar değerlendirme yapabilir.</p>
      </div>
      <div className="review-list">
        {!reputation ? <p role="status">{ratingStatus}</p> :
          reputation.count === 0 ? <p>Henüz değerlendirme yok.</p> : <>
          {reputation.reviews.map(({ stars, text, date }, i) => <article key={i}>
            <div><span aria-label={`${stars} yıldız`}>{"★".repeat(stars)}{"☆".repeat(5-stars)}</span>
              {date && <time dateTime={date}>{new Date(date).toLocaleDateString("tr-TR")}</time>}</div>
            {text && <p>{text}</p>}
            <small><ShieldCheck size={16} /> Doğrulanmış alışveriş</small>
          </article>)}
          {reputation.reviews.length < reputation.count && <button className="manage-button" disabled={loading} onClick={loadMore}>
            {loading ? "Yükleniyor…" : retry ? "Tekrar dene" : "Daha fazla göster"}</button>}
        </>}
      </div>
    </section> : <>
      {categories.length > 1 && <div className="seller-categories">
        {["", ...categories].map(label => <button key={label} aria-pressed={category === label}
          onClick={() => setCategory(label)}>{label || "Tümü"}</button>)}
      </div>}
      {rows.length === 0 && <p>Henüz yayında ilanın yok. <Link href="/ilan-ver/">İlan ver</Link></p>}
      <div className="redesign-listing-grid seller-grid">{rows.map((row, index) => <ListingCard priority={index < 2} key={row.id} listing={row} />)}</div>
    </>}
  </>;
}

"use client";

import { ListingCard } from "@/components/ListingCard";
import {FavoriteButton} from "@/components/FavoriteButton";
import { ListingOffers } from "@/components/ListingOffers";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { ArrowLeft, CalendarDays, MapPin, MessageCircle, Share2, ShieldCheck, UserRound } from "lucide-react";
import type { Listing } from "@/lib/data";
import { fetchPublishedListing, fetchSimilarListings } from "@/lib/live-listings";

export default function LiveListingDetail() {
  return <Suspense fallback={<p role="status">İlan yükleniyor…</p>}><DetailRoute /></Suspense>;
}

function DetailRoute() {
  const id = useSearchParams().get("id");
  return <Detail key={id} id={id}/>;
}

function Detail({id}: {id:string | null}) {
  const [listing, setListing] = useState<Listing | null>(null);
  const photoDialog = useRef<HTMLDialogElement>(null);
  const [photo, setPhoto] = useState(0);
  const [similar, setSimilar] = useState<Listing[]>([]);
  const [shareMessage, setShareMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (!id) { setError("İlan kimliği bulunamadı."); return; }
    fetchPublishedListing(id).then(item => {
      if (!active) return;
      setListing(item);
      void fetchSimilarListings(item.id,item.categoryId).then(rows => { if (active) setSimilar(rows); }).catch(() => {});
    }).catch(() => setError("İlan bulunamadı veya yayından kaldırıldı."));
    return () => { active = false; };
  }, [id]);

  if (error) return <main className="page-shell"><div className="container"><Link className="back-link" href="/ilanlar"><ArrowLeft size={17} /> İlanlara dön</Link><p className="upload-error">{error}</p></div></main>;
  if (!listing) return <main className="page-shell"><div className="container"><p>İlan yükleniyor...</p></div></main>;

  const gallery = listing.images?.length ? listing.images : [listing.image];

  return (
    <main className="redesign-detail-page">
      <div className="container">
        <nav className="detail-breadcrumb" aria-label="Sayfa yolu"><Link href="/ilanlar/"><ArrowLeft /> İlanlar</Link><span>/</span><Link href={`/ilanlar/?category=${encodeURIComponent(listing.category)}`}>{listing.category}</Link></nav>
        <div className="redesign-detail-layout">
          <section className="detail-main-column">
            <div className="detail-gallery">
              <div className="detail-gallery-main"><img src={gallery[photo]} alt={`${listing.title} fotoğrafı`} /><button type="button" className="photo-expand" aria-label="Fotoğrafı büyüt" onClick={() => photoDialog.current?.showModal()} /><FavoriteButton id={listing.id} /><span>{photo + 1} / {gallery.length}</span></div>
              <dialog ref={photoDialog} className="photo-dialog" aria-label="Büyütülmüş ilan fotoğrafı" onClick={event => { if (event.target === event.currentTarget) photoDialog.current?.close(); }}>
                <button type="button" autoFocus onClick={() => photoDialog.current?.close()}>Kapat</button>
                <img src={gallery[photo]} alt={listing.title} />
              </dialog>
              {gallery.length > 1 && <div className="detail-gallery-thumbs">{gallery.map((image, index) => <button key={image} aria-label={`${index + 1}. fotoğrafı göster`} aria-pressed={photo === index} onClick={() => setPhoto(index)}><img src={image} alt="" /></button>)}</div>}
            </div>

            <article className="redesign-detail-info">
              <div className="detail-title-row"><div><span className="listing-category">{listing.category}</span><h1>{listing.title}</h1></div><button className="detail-share" aria-label="İlanı paylaş" onClick={async () => { try { await navigator.clipboard.writeText(location.href); setShareMessage("İlan bağlantısı kopyalandı."); } catch { setShareMessage("Bağlantıyı adres çubuğundan kopyalayabilirsin."); } }}><Share2 /></button></div>
              <div className="detail-meta"><span><MapPin /> {listing.location}</span><span><CalendarDays /> {listing.posted}</span></div>
              {shareMessage && <p className="share-status" role="status">{shareMessage}</p>}
              <div className="detail-description"><h2>İlan açıklaması</h2><p>{listing.description}</p></div>
              <div className="redesign-specs"><div><span>Ürün durumu</span><strong>{listing.condition}</strong></div><div><span>Kategori</span><strong>{listing.category}</strong></div><div><span>Teslimat</span><strong>Elden teslim</strong></div></div>
            </article>
          </section>

          <aside className="redesign-seller-card">
            <span className="detail-price-label">Satış fiyatı</span><strong className="detail-price">{listing.price}</strong>
            <div className="seller-profile"><div className="seller-avatar"><UserRound /></div><div><strong>{listing.sellerName ?? "Satgital Kullanıcısı"}</strong><span>İlan sahibi</span></div></div>
            <div className="detail-cta-stack"><ListingOffers listing={listing} /><Link className="primary-button full-button" href={`/mesajlar/?ilan=${encodeURIComponent(listing.id)}`}><MessageCircle /> Satıcıya mesaj gönder</Link></div>
            <div className="safe-note"><ShieldCheck /><p><strong>Güvenli alışveriş</strong>Ürünü görmeden ödeme yapma. Görüşmeleri Satgital içinde sürdür.</p></div>
          </aside>
        </div>
        {similar.length > 0 && <section className="redesign-similar"><div><span>Benzer seçenekler</span><h2>Bunlar da ilgini çekebilir</h2></div><div className="redesign-listing-grid">{similar.map((item) => <ListingCard key={item.id} listing={item} />)}</div></section>}
      </div>
    </main>
  );
}

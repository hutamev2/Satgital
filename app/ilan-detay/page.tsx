"use client";

import { modelFor, ProductView } from "@/components/showcase/Showcase";
import { ListingCard } from "@/components/ListingCard";
import {FavoriteButton} from "@/components/FavoriteButton";
import { SellerRating } from "@/components/SellerRating";
import { ListingOffers } from "@/components/ListingOffers";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { ArrowLeft, CalendarDays, MapPin, MessageCircle, Share2, ShieldCheck, UserRound, ChevronRight } from "lucide-react";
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
  const [preview3D, setPreview3D] = useState(false);
  const [zoom, setZoom] = useState(false);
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

  const model = modelFor(listing.title, listing.category);
  const gallery = listing.images?.length ? listing.images : [listing.image];

  return (
    <main className="redesign-detail-page">
      <div className="container">
        <nav className="detail-breadcrumb" aria-label="Sayfa yolu"><Link href="/ilanlar/"><ArrowLeft /> İlanlar</Link><span>/</span><Link href={`/ilanlar/?category=${encodeURIComponent(listing.category)}`}>{listing.category}</Link></nav>
        <div className="redesign-detail-layout">
          <section className="detail-main-column">
            <div className="detail-gallery">
              <div className="detail-gallery-main">{model && preview3D ? <ProductView kind={model} detail /> : <><img fetchPriority="high" src={gallery[photo]} alt={`${listing.title} fotoğrafı`} /><button type="button" className="photo-expand" aria-label="Fotoğrafı büyüt" onClick={() => photoDialog.current?.showModal()} /><span className="photo-index">{photo + 1} / {gallery.length}</span></>}
                <FavoriteButton id={listing.id} />
              </div>
              {model && <div className="gallery-options">
                <button className="manage-button" aria-pressed={!preview3D} onClick={() => setPreview3D(false)}>Fotoğraflar</button>
                <button className="manage-button" aria-pressed={preview3D} onClick={() => setPreview3D(true)}>360° temsili model</button>
              </div>}
              <dialog ref={photoDialog} className={zoom ? "photo-dialog zoomed" : "photo-dialog"} onClose={() => setZoom(false)} aria-label="Büyütülmüş ilan fotoğrafı" onClick={event => { if (event.target === event.currentTarget) photoDialog.current?.close(); }}>
                <button type="button" autoFocus onClick={() => photoDialog.current?.close()}>Kapat</button>
                <img src={gallery[photo]} alt={listing.title} role="button" tabIndex={0} aria-label={zoom ? "Fotoğrafı küçült" : "Fotoğrafa yaklaş"} onClick={() => setZoom(!zoom)}
                  onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setZoom(!zoom); } }} />
              </dialog>
              {!preview3D && gallery.length > 1 && <div className="detail-gallery-thumbs">{gallery.map((image, index) => <button key={image} aria-label={`${index + 1}. fotoğrafı göster`} aria-pressed={photo === index} onClick={() => setPhoto(index)}><img loading="lazy" fetchPriority="low" src={image} alt="" /></button>)}</div>}
            </div>

            <article className="redesign-detail-info">
              <div className="detail-title-row"><div><span className="listing-category">{listing.category}</span><h1>{listing.title}</h1></div><button className="detail-share" aria-label="İlanı paylaş" onClick={async () => { try { await navigator.clipboard.writeText(location.href); setShareMessage("İlan bağlantısı kopyalandı."); } catch { setShareMessage("Bağlantıyı adres çubuğundan kopyalayabilirsin."); } }}><Share2 /></button></div>
              <div className="detail-meta"><span><MapPin /> {listing.location}</span><span><CalendarDays /> {listing.posted}</span></div>
              {shareMessage && <p className="share-status" role="status">{shareMessage}</p>}
              <div className="detail-description"><h2>İlan açıklaması</h2><p>{listing.description}</p></div>
              <div className="redesign-specs"><div><span>Ürün durumu</span><strong>{listing.condition}</strong></div><div><span>Kategori</span><strong>{listing.category}</strong></div><div><span>Teslimat</span><strong>Elden teslim</strong></div></div>
              {!!listing.amount && <section className="market-chart">
                <h2>Fiyat karşılaştırması</h2>
                {similar.length > 0 && <PriceBars amount={listing.amount} similar={similar} />}
                <Link href={`/fiyat-karsilastir/?q=${encodeURIComponent(listing.title)}`}>Modelin piyasa fiyatını araştır →</Link>
              </section>}
            </article>
          </section>

          <aside className="redesign-seller-card">
            <span className="detail-price-label">Satış fiyatı</span><strong className="detail-price">{listing.price}</strong>
            <Link className="seller-profile seller-link" href={`/satici/?id=${listing.sellerId}`}><div className="seller-avatar"><UserRound /></div><div><strong>{listing.sellerName ?? "Satgital Kullanıcısı"}</strong><SellerRating listingId={listing.id} /><span className="profile-action">Satıcı profilini gör <ChevronRight size={14} /></span></div></Link>
            <div className="detail-cta-stack"><ListingOffers listing={listing} /><Link className="primary-button full-button" href={`/mesajlar/?ilan=${encodeURIComponent(listing.id)}`}><MessageCircle /> Satıcıya mesaj gönder</Link></div>
            <div className="safe-note"><ShieldCheck /><p><strong>Güvenli alışveriş</strong>Ürünü görmeden ödeme yapma. Görüşmeleri Satgital içinde sürdür.</p></div>
          </aside>
        </div>
        {similar.length > 0 && <section className="redesign-similar"><div><span>Benzer seçenekler</span><h2>Bunlar da ilgini çekebilir</h2></div><div className="redesign-listing-grid">{similar.map((item) => <ListingCard key={item.id} listing={item} />)}</div></section>}
      </div>
    </main>
  );
}


function PriceBars({ amount, similar }: { amount: number; similar: Listing[] }) {
  const prices = similar.map(item => item.amount).filter((value): value is number => !!value);
  if (!prices.length) return null;
  const average = prices.reduce((sum, price) => sum + price, 0) / prices.length;
  const maximum = Math.max(amount, average);
  return <>
    {[
      { label: "Bu ilan", price: amount },
      { label: `Aynı kategorideki ${prices.length} ilanın ortalaması`, price: average },
    ].map(({ label, price }) =>
      <div className="market-bar" key={label}>
        <div><span>{label}</span><strong>{price.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} TL</strong></div>
        <i style={{ width: `${price / maximum * 100}%` }} />
      </div>)}
  </>;
}

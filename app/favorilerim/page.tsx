"use client";

import Link from "next/link";
import { ArrowRight, Heart, ImageOff, MapPin } from "lucide-react";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { withCovers } from "@/lib/listing-images";
import styles from "./favorites.module.css";

type Favorite = {
  listing_id: string;
  title: string;
  price: number;
  status: string;
  listing: {
    city: string;
    listing_images: {object_path: string; sort_order: number}[];
  } | null;
};

const currency = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", minimumFractionDigits: 0 });

async function loadFavorites() {
  const db = getSupabase();
  if (!db) throw new Error();
  const { data: { user } } = await db.auth.getUser();
  if (!user) {
    window.location.replace("/giris/?next=/favorilerim/");
    return [];
  }
  const { data, error } = await db.from("favorites")
    .select("listing_id,title,price,status,listing:listings(city,listing_images(object_path,sort_order))")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .returns<Favorite[]>();
  if (error) throw error;
  return withCovers(data.map(row => ({
    ...row, listing_images: row.listing?.listing_images ?? null,
  })));
}

export default function Favorites() {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof loadFavorites>>>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState<string[]>([]);
  const [filter, setFilter] = useState("Tümü");

  useEffect(() => {
    let active = true;
    loadFavorites().then(items => {
      if (active) setRows(items);
    }).catch(() => {
      if (active) setError("Favoriler yüklenemedi.");
    });
    return () => { active = false; };
  }, []);

  async function remove(id: string) {
    const db = getSupabase();
    if (!db || pending.includes(id)) return;
    setPending(ids => [...ids, id]);
    setError("");
    try {
      const { error } = await db.from("favorites").delete().eq("listing_id", id).select("listing_id").single();
      if (error) throw error;
      setRows(items => items?.filter(item => item.listing_id !== id));
      window.dispatchEvent(new Event("satgital:favorites-changed"));
    } catch {
      setError("İlan favorilerden çıkarılamadı. Tekrar dene.");
    } finally {
      setPending(ids => ids.filter(item => item !== id));
    }
  }

  const groups: Record<string, NonNullable<typeof rows>> = {
    "Tümü": rows ?? [],
    "Yayında": rows?.filter(row => row.status === "published") ?? [],
    "Satıldı": rows?.filter(row => row.status === "sold") ?? [],
  };
  const visible = groups[filter];

  return <main className={`page-shell ${styles.page}`}>
    <div className="container">
      <header className={styles.heading}>
        <h1>Favorilerim</h1>
        <Link href="/ilanlar/">Keşfet <ArrowRight size={17}/></Link>
      </header>
      {error && <p role="alert">{error} {!rows && <button className="manage-button" onClick={() => location.reload()}>Tekrar dene</button>}</p>}
      {!rows && !error && <div className="catalog-skeleton" role="status" aria-label="Favoriler yükleniyor">{[1,2,3,4].map(i => <span key={i}/>)}</div>}
      {rows && <>
        {rows.length > 0 && <div className="listing-filters" aria-label="Favori filtreleri">
          {Object.entries(groups).map(([label, items]) => <button key={label} aria-pressed={filter === label}
            className={filter === label ? "active" : undefined} onClick={() => setFilter(label)}>
            {label} <span>{items.length}</span>
          </button>)}
        </div>}
        {!visible.length && <div className="my-listings-empty">
          <Heart size={36}/>
          <h2>{rows.length ? "Bu filtrede ilan yok" : "Henüz favori ilanın yok"}</h2>
          {rows.length ? <button className="secondary-button" onClick={() => setFilter("Tümü")}>Tümünü göster</button> :
            <><p>Beğendiğin ilanları kalp simgesine dokunarak burada saklayabilirsin.</p>
            <Link href="/ilanlar/" className="primary-button">İlanları keşfet <ArrowRight size={18}/></Link></>}
        </div>}
        <div className={styles.grid}>
          {visible.map(row => {
            const published = row.status === "published";
            return <article key={row.listing_id} className={styles.card}>
              <div className={styles.cover}>
                {row.imageUrl ? <img loading="lazy" src={row.imageUrl} alt="" onError={e => {
                  if (!e.currentTarget.src.endsWith("/showcase/missing.svg")) e.currentTarget.src = "/showcase/missing.svg";
                }}/> : <ImageOff/>}
                {!published && <span>{row.status === "sold" ? "Satıldı" : "Yayında değil"}</span>}
              </div>
              <button disabled={pending.includes(row.listing_id)} aria-label={`${row.title} ilanını favorilerden çıkar`}
                onClick={() => remove(row.listing_id)}><Heart size={20} fill="currentColor"/></button>
              <div className={styles.copy}>
                <h2>{published ? <Link href={`/ilan-detay/?id=${row.listing_id}`}>{row.title}</Link> : row.title}</h2>
                <strong>{currency.format(row.price)}</strong>
                {row.listing?.city && <small><MapPin size={14}/>{row.listing.city}</small>}
              </div>
            </article>;
          })}
        </div>
      </>}
    </div>
  </main>;
}

"use client";

import { photoFiles, withCovers } from "@/lib/listing-images";
import { MarketPrices } from "@/components/MarketPrices";
import {AdminCredit, type CreditUser} from "@/components/AdminCredit";
import styles from "./admin.module.css";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { Archive, Download, CheckCircle2, CircleDollarSign, ImageOff, ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, UserRound, LayoutDashboard, LogOut, ShieldCheck, ShoppingBag, Trash2, Users } from "lucide-react";
import { getSupabase } from "@/lib/supabase";

type ListingStatus = "draft" | "published" | "sold" | "archived";
type AdminListing = {
  id: string;
  title: string;
  price: number | string;
  city: string;
  status: ListingStatus;
  seller_display_name: string;
  created_at: string;
  listing_images: { object_path: string; sort_order: number }[] | null;
  imageUrl: string | null;
};

const statusLabels: Record<ListingStatus, string> = { draft: "Taslak", published: "Aktif", sold: "Satıldı", archived: "Pasif" };

function formatSupabaseError(value: unknown, fallback: string) {
  if (!value || typeof value !== "object") return fallback;
  const error = value as { code?: string; message?: string; hint?: string };
  const parts = [error.code, error.message, error.hint].filter(Boolean);
  return parts.length ? parts.join(" · ") : fallback;
}

export default function AdminPage() {
  const [visible, setVisible] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [listings, setListings] = useState<AdminListing[]>([]);
  const [userCount, setUserCount] = useState(0);
  const [users,setUsers]=useState<CreditUser[]>([]);

  async function verifyAdmin() {
    const supabase = getSupabase();
    if (!supabase) return false;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;
    const { data, error: roleError } = await supabase.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
    return !roleError && Boolean(data);
  }

  async function loadDashboard() {
    const supabase = getSupabase();
    if (!supabase) return;
    setLoading(true); setError("");
    try {
      const [listingResult, profileResult] = await Promise.all([
        supabase.from("listings").select("id,title,price,city,status,seller_display_name,created_at,listing_images(object_path,sort_order)").order("created_at", { ascending: false }),
        supabase.from("profiles").select("id,display_name,phone", { count: "exact" }).order("display_name"),
      ]);
      if (listingResult.error) {
        setError(`İlanlar yüklenemedi: ${formatSupabaseError(listingResult.error, "Bilinmeyen veritabanı hatası")}`);
        return;
      }
      if (profileResult.error) setNotice(`Kullanıcı sayacı alınamadı: ${formatSupabaseError(profileResult.error, "Yetki hatası")}`);
      const rows = (listingResult.data ?? []) as unknown as Omit<AdminListing, "imageUrl">[];
      const mapped = await withCovers(rows);
      setListings(mapped);
      setUserCount(profileResult.error ? 0 : profileResult.count ?? 0);
      setUsers(profileResult.error ? [] : (profileResult.data??[]) as CreditUser[]);
    } catch (dashboardError) {
      setError(formatSupabaseError(dashboardError, "Yönetim verileri yüklenemedi."));
    } finally { setLoading(false); }
  }

  useEffect(() => {
    void (async () => {
      const isAdmin = await verifyAdmin();
      setAuthorized(isAdmin);
      setChecking(false);
      if (isAdmin) await loadDashboard();
    })();
  }, []);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setLoading(true);
    const values = new FormData(event.currentTarget);
    const username = String(values.get("username") ?? "").trim();
    const password = String(values.get("password") ?? "");
    if (username.toLowerCase() !== "admin") { setError("Kullanıcı adı veya şifre hatalı."); setLoading(false); return; }
    const supabase = getSupabase();
    if (!supabase) { setError("Güvenli bağlantı kurulamadı."); setLoading(false); return; }
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: "admin@satgital.com.tr", password });
    if (signInError || !(await verifyAdmin())) {
      if (!signInError) await supabase.auth.signOut();
      setError("Kullanıcı adı veya şifre hatalı."); setLoading(false); return;
    }
    setVisible(false); setAuthorized(true); setLoading(false); await loadDashboard();
  }

  async function updateStatus(listing: AdminListing, status: ListingStatus) {
    const supabase = getSupabase();
    if (!supabase) return;
    setBusyId(listing.id); setError(""); setNotice("");
    const values = status === "published" ? { status, published_at: new Date().toISOString() } : { status };
    const { error: updateError } = await supabase.from("listings").update(values).eq("id", listing.id);
    if (updateError) setError(`İlan güncellenemedi: ${updateError.message}`);
    else { setListings((current) => current.map((item) => item.id === listing.id ? { ...item, status } : item)); setNotice("İlan durumu güncellendi."); }
    setBusyId(null);
  }

  async function deleteListing(listing: AdminListing) {
    if (!window.confirm(`“${listing.title}” ilanını kalıcı olarak silmek istediğinize emin misiniz?`)) return;
    const supabase = getSupabase();
    if (!supabase) return;
    setBusyId(listing.id); setError(""); setNotice("");
    const paths = (listing.listing_images ?? []).flatMap(photoFiles);
    if (paths.length) {
      const { error: storageError } = await supabase.storage.from("listing-images").remove(paths);
      if (storageError) { setError(`Fotoğraflar silinemedi: ${storageError.message}`); setBusyId(null); return; }
    }
    const { error: deleteError } = await supabase.from("listings").delete().eq("id", listing.id);
    if (deleteError) setError(`İlan silinemedi: ${deleteError.message}`);
    else { setListings((current) => current.filter((item) => item.id !== listing.id)); setNotice("İlan kalıcı olarak silindi."); }
    setBusyId(null);
  }

  async function logout() {
    await getSupabase()?.auth.signOut();
    setAuthorized(false); setListings([]); setNotice("");
  }

  if (checking) return <main className={styles.login}><p role="status">Yetki doğrulanıyor…</p></main>;

  if (!authorized) return (
    <main className={styles.login}>
      <section className={styles.card}>
        <div className={styles.cover}>
          <Link href="/"><img src="/brand/satgital-logo.png" alt="Satgital" width="150" height="38" /></Link>
          <div className={styles.art} aria-hidden="true" />
          <div className={styles.caption}>
            <h2>Yönetim merkezi</h2>
            <p>İlanları, kullanıcıları ve bakiyeleri tek bir panelden yönet.</p>
          </div>
        </div>
        <div className={styles.content}>
          <span className={styles.badge}><ShieldCheck size={16} /> Yetkili erişimi</span>
          <h1>Yönetici girişi</h1>
          <p>Devam etmek için hesap bilgilerini gir.</p>
          <form onSubmit={login}>
            <label htmlFor="admin-name">Kullanıcı adı</label>
            <div className={styles.field}>
              <UserRound />
              <input id="admin-name" name="username" autoComplete="username" required defaultValue="admin" />
            </div>
            <label htmlFor="admin-password">Şifre</label>
            <div className={styles.field}>
              <LockKeyhole />
              <input id="admin-password" name="password" type={visible ? "text" : "password"}
                autoComplete="current-password" required placeholder="Şifreni gir" />
              <button type="button" aria-label={visible ? "Şifreyi gizle" : "Şifreyi göster"} onClick={() => setVisible(!visible)}>
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
            {error && <p role="alert">{error}</p>}
            <button className={styles.submit} disabled={loading} type="submit">
              {loading ? "Doğrulanıyor…" : "Giriş yap"} <ArrowRight size={19} />
            </button>
          </form>
          <Link className={styles.back} href="/"><ArrowLeft size={16} /> Siteye dön</Link>
        </div>
      </section>
    </main>
  );

  const activeCount = listings.filter((listing) => listing.status === "published").length;
  const passiveCount = listings.filter((listing) => listing.status === "archived" || listing.status === "draft").length;
  const soldCount = listings.filter((listing) => listing.status === "sold").length;

  return <main className={`admin-page ${styles.panel}`}><div className="container admin-shell">
    <header className="admin-topbar"><Link href="/" className="brand"><img className="brand-logo" src="/brand/satgital-logo.png" width="859" height="216" alt="Satgital"/></Link><span><ShieldCheck/> Yönetici oturumu</span><div><Link className="secondary-button" href="/"><LayoutDashboard/> Siteye dön</Link><button className="admin-logout-button" onClick={() => void logout()}><LogOut/> Çıkış</button></div></header>
    <section className="admin-hero">
      <div>
        <span className="section-kicker">Yönetim merkezi</span>
        <h1>Genel bakış</h1>
        <p>Kullanıcı bakiyelerini ve ilanları yönet.</p>
      </div>
      <div className={styles.actions}>
        <a className={styles.jump} href="#ilanlar"><ShoppingBag size={17}/> İlanlara git</a>
        <a className={styles.jump} href="https://github.com/hutamev2/Satgital/archive/refs/heads/main.zip">
          <Download size={17}/> Kaynak kodunu indir (ZIP)
        </a>
      </div>
    </section>
    {error && <p className="upload-error" role="alert">{error}</p>}{notice && <p className="form-note" role="status">{notice}</p>}
    <section className="admin-stats"><article><span><Users/></span><div><small>Toplam kullanıcı</small><strong>{userCount}</strong></div></article><article><span><ShoppingBag/></span><div><small>Tüm ilanlar</small><strong>{listings.length}</strong></div></article><article><span><CheckCircle2/></span><div><small>Aktif ilan</small><strong>{activeCount}</strong></div></article><article><span><Archive/></span><div><small>Pasif ilan</small><strong>{passiveCount}</strong></div></article><article><span><CircleDollarSign/></span><div><small>Tamamlanan satış</small><strong>{soldCount}</strong></div></article></section>
    <MarketPrices/>
    <AdminCredit users={users}/>
    <section id="ilanlar" className="admin-listings"><div className="admin-section-title"><div><h2>İlan yönetimi</h2><p>Tüm ilanları incele, durumunu değiştir veya kaldır.</p></div><span>{loading ? "Yükleniyor..." : `${listings.length} ilan`}</span></div>
      {!loading && listings.length === 0 ? <div className="my-listings-empty"><ImageOff/><h2>Henüz ilan bulunmamaktadır.</h2></div> : <div className="admin-listing-grid">{listings.map((listing) => <article className="admin-listing-card" key={listing.id}><div className="admin-listing-image">{listing.imageUrl ? <img loading="lazy" decoding="async" src={listing.imageUrl} alt={listing.title}/> : <ImageOff/>}<span className={`listing-status status-${listing.status}`}>{statusLabels[listing.status]}</span></div><div className="admin-listing-copy"><div><small>{listing.seller_display_name}</small><h3>{listing.title}</h3><p>{listing.city} · {new Intl.DateTimeFormat("tr-TR").format(new Date(listing.created_at))}</p></div><strong>{new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(Number(listing.price))}</strong><div className="admin-listing-actions"><label>Durum<select value={listing.status} disabled={busyId === listing.id} onChange={(event) => void updateStatus(listing, event.target.value as ListingStatus)}><option value="draft">Taslak</option><option value="published">Aktif</option><option value="archived">Pasif</option><option value="sold">Satıldı</option></select></label><button className="manage-button danger" disabled={busyId === listing.id} onClick={() => void deleteListing(listing)}><Trash2/> Sil</button></div></div></article>)}</div>}
    </section>
  </div></main>;
}

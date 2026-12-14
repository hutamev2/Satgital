"use client";

import Link from "next/link";
import { Filter, LayoutGrid, List, Plus, Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";

import { ListingCard } from "@/components/ListingCard";
import { categoryTree } from "@/lib/market-categories";
import type { Listing } from "@/lib/data";
import { fetchPublishedListings } from "@/lib/live-listings";

const conditionOptions = ["Yeni gibi", "Çok iyi", "İyi", "Kullanılmış"];

function listingPrice(item: Listing) {
  return item.amount ?? Number(item.price.split(" ")[0].replaceAll(".", "").replace(",", "."));
}

export default function ListingsPage() {
  return <Suspense fallback={<p className="container" role="status">Katalog açılıyor…</p>}><Catalog /></Suspense>;
}

function Catalog() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const params = useSearchParams();
  const panel = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [sort, setSort] = useState("new");

  const get = (key: string) => params?.get(key) ?? "";
  const activeFilterCount = ["category", "city", "min", "max", "condition", "days"].filter((key) => get(key)).length;

  useEffect(() => {
    fetchPublishedListings()
      .then(setListings)
      .catch((error) => setLoadError(error instanceof Error ? error.message : "İlanlar yüklenemedi."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!filtersOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const desktop = matchMedia("(min-width: 901px)");
    const closeOnResize = () => { if (desktop.matches) setFiltersOpen(false); };
    const controls = () => Array.from(panel.current?.querySelectorAll<HTMLElement>("button,select,input,a[href]") ?? []);
    controls()[0]?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setFiltersOpen(false);
      if (event.key !== "Tab") return;
      const items = controls();
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
    desktop.addEventListener("change",closeOnResize);
    document.addEventListener("keydown",onKey);
    return () => {
      document.body.style.overflow = previous;
      desktop.removeEventListener("change",closeOnResize);
      document.removeEventListener("keydown",onKey);
      trigger.current?.focus();
    };
  }, [filtersOpen]);

  const visibleListings = useMemo(() => {
    const query = get("q").trim().toLocaleLowerCase("tr");
    const group = categoryTree.find((item) => item.label === get("category"));
    const rows = listings.filter((item) => {
      const searchable = [item.title, item.description, item.category, item.location].join(" ").toLocaleLowerCase("tr");
      const price = listingPrice(item);
      return searchable.includes(query)
        && (!get("category") || item.category === get("category") || group?.children.includes(item.category))
        && (!get("city") || item.location.split(",")[0] === get("city"))
        && (!get("condition") || item.condition === get("condition"))
        && (!get("days") || Boolean(item.publishedAt && Date.parse(item.publishedAt) >= Date.now() - Number(get("days")) * 86_400_000))
        && (!get("min") || price >= Number(get("min")))
        && (!get("max") || price <= Number(get("max")));
    });
    if (sort === "asc") return rows.sort((a, b) => listingPrice(a) - listingPrice(b));
    if (sort === "desc") return rows.sort((a, b) => listingPrice(b) - listingPrice(a));
    return rows;
  }, [listings, params, sort]);

  const cities = Array.from(new Set([...listings.map((item) => item.location.split(",")[0]), get("city")].filter(Boolean))).sort();
  const categories = Array.from(new Set([...categoryTree.map((item) => item.label), ...listings.map((item) => item.category), get("category")].filter(Boolean)));

  return (
    <main className="catalog-page">
      <section className="catalog-hero">
        <div className="container">
          <div><h1>{get("category") || "Tüm ilanlar"}</h1><p>Fiyata, konuma ve ürün durumuna göre filtrele.</p></div>
          {params && <form id="catalog-filter" key={params.toString()} className="catalog-main-search" action="/ilanlar/">
            <Search aria-hidden="true" />
            <input name="q" defaultValue={get("q")} aria-label="İlanlarda ara" placeholder="Ne arıyorsun?" />
            <button type="submit">Ara</button>
          </form>}
        </div>
      </section>

      <div className="container catalog-workspace">
        <button ref={trigger} aria-controls="catalog-filters" aria-expanded={filtersOpen} className="mobile-filter-trigger" type="button" onClick={() => setFiltersOpen(true)}>
          <SlidersHorizontal /> Filtrele {activeFilterCount > 0 && <span>{activeFilterCount}</span>}
        </button>
        {filtersOpen && <button className="filter-backdrop" type="button" aria-label="Filtreleri kapat" onClick={() => setFiltersOpen(false)} />}

        <aside ref={panel} id="catalog-filters" key={params.toString()} role={filtersOpen ? "dialog" : undefined} aria-modal={filtersOpen || undefined} className={`catalog-filters ${filtersOpen ? "is-open" : ""}`} aria-label="İlan filtreleri">
          <header><div><Filter /><strong>Filtreler</strong>{activeFilterCount > 0 && <span>{activeFilterCount}</span>}</div><button type="button" aria-label="Filtreleri kapat" onClick={() => setFiltersOpen(false)}><X /></button></header>
          <label>Kategori<select form="catalog-filter" name="category" defaultValue={get("category")}><option value="">Tüm kategoriler</option>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label>Konum<select form="catalog-filter" name="city" defaultValue={get("city")}><option value="">Tüm Türkiye</option>{cities.map((item) => <option key={item}>{item}</option>)}</select></label>
          <fieldset><legend>Fiyat aralığı</legend><div className="filter-price-row"><input form="catalog-filter" name="min" type="number" step="0.01" min="0" defaultValue={get("min")} aria-label="En düşük fiyat" placeholder="En az" /><input form="catalog-filter" name="max" type="number" step="0.01" min="0" defaultValue={get("max")} aria-label="En yüksek fiyat" placeholder="En çok" /></div></fieldset>
          <label>Ürün durumu<select form="catalog-filter" name="condition" defaultValue={get("condition")}><option value="">Tümü</option>{conditionOptions.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label>Yayın tarihi<select form="catalog-filter" name="days" defaultValue={get("days")}><option value="">Tüm zamanlar</option><option value="1">Son 24 saat</option><option value="7">Son 7 gün</option><option value="30">Son 30 gün</option></select></label>
          <div className="filter-actions"><button form="catalog-filter" className="primary-button">Sonuçları göster</button><Link href="/ilanlar/">Filtreleri temizle</Link></div>
        </aside>

        <section className="catalog-results" aria-live="polite">
          <Link className="manage-button" style={{marginBottom:16}} href="/ornek-ilanlar/">Örnek ilanları incele</Link>
          <div className="catalog-results-bar">
            <div><strong>{loading ? "İlanlar yükleniyor" : `${visibleListings.length} ilan bulundu`}</strong>{get("q") && <span>“{get("q")}” araması</span>}</div>
            <div className="catalog-controls">
              <div className="view-toggle" aria-label="Görünüm seçimi"><button type="button" aria-label="Grid görünümü" aria-pressed={view === "grid"} onClick={() => setView("grid")}><LayoutGrid /></button><button type="button" aria-label="Liste görünümü" aria-pressed={view === "list"} onClick={() => setView("list")}><List /></button></div>
              <select aria-label="İlanları sırala" value={sort} onChange={(event) => setSort(event.target.value)}><option value="new">En yeni</option><option value="asc">Fiyat artan</option><option value="desc">Fiyat azalan</option></select>
            </div>
          </div>

          {loadError && <div className="catalog-error" role="alert"><strong>İlanlar yüklenemedi</strong><p>{loadError}</p><button onClick={() => location.reload()}>Tekrar dene</button></div>}
          {loading && <div className="catalog-skeleton" aria-label="İlanlar yükleniyor">{Array.from({ length: 6 }, (_, index) => <span key={index} />)}</div>}
          {!loading && !loadError && visibleListings.length === 0 && <div className="catalog-empty"><span><SearchX /></span><h2>{listings.length ? "Aramana uygun ilan bulunamadı" : "Henüz yayında ilan yok"}</h2><p>{listings.length ? "Daha fazla sonuç için aramanı veya filtrelerini değiştir." : "İlk ilanı oluşturmak için ürününün fotoğrafını ekleyerek başla."}</p><div><Link className="primary-button" href="/ilan-ver/"><Plus /> Ücretsiz ilan ver</Link><Link href="/ilanlar/">Filtreleri temizle</Link></div></div>}
          {!loading && !loadError && <div className={`redesign-listing-grid ${view === "list" ? "is-list" : ""}`}>{visibleListings.map((listing, index) => <ListingCard priority={index < 2} key={listing.id} listing={listing} />)}</div>}
        </section>
      </div>
    </main>
  );
}

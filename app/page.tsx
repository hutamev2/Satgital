import Link from "next/link";
import { ArrowRight, Camera, FileText, Send, Search, TrendingUp } from "lucide-react";
import { RecentListings } from "@/components/RecentListings";
import { Showcase } from "@/components/showcase/Showcase";
import { categoryTree } from "@/lib/market-categories";

const thumbnails: Record<string, string> = { telefon: "phone", bilgisayar: "laptop", oyun: "controller" };

const steps = [
  { icon: Camera, title: "Fotoğrafları ekle", copy: "Ürününü farklı açılardan göster." },
  { icon: FileText, title: "Fiyatını belirle", copy: "Satgital AI önerisini incele, fiyatını belirle." },
  { icon: Send, title: "İlanını yayınla", copy: "Teklifleri incele ve alıcıyla konuş." },
];

export default function Home() {
  return (
    <main className="market-home">
      <section className="storefront">
        <div className="container storefront-grid">
          <div className="storefront-copy">
            <h1>İkinci elin<br /><span>yeni boyutu.</span></h1>
            <p>Aradığını bul, teklif ver veya kullanmadığın ürünleri kolayca sat.</p>
            <form className="market-search" action="/ilanlar/">
              <Search aria-hidden="true" />
              <input name="q" aria-label="İlanlarda ara" placeholder="Ne arıyorsun?" type="search" />
              <button className="primary-button" type="submit">Ara <ArrowRight size={18} /></button>
            </form>
            <div className="search-links">
              <TrendingUp size={17} aria-label="Popüler aramalar" />
              {["iPhone", "PlayStation", "MacBook", "Monitör"].map(term =>
                <Link key={term} href={`/ilanlar/?q=${encodeURIComponent(term)}`}>{term}</Link>)}
            </div>
          </div>
          <Showcase />
        </div>
      </section>

      <nav className="container category-rail" id="kategoriler" aria-label="Kategoriler">
        {categoryTree.map(({ id, label }) => (
          <Link key={id} href={`/ilanlar/?category=${encodeURIComponent(label)}`}>
            <img src={`/showcase/${thumbnails[id] ?? id}.webp`} alt="" width="78" height="78" />
            <span>{label}</span>
          </Link>
        ))}
      </nav>

      <section className="container latest">
        <div className="market-heading">
          <h2>Son ilanlar</h2>
          <Link href="/ilanlar/">Tüm ilanlar <ArrowRight size={17} /></Link>
        </div>
        <RecentListings />
      </section>
      <section id="nasil-calisir" className="container selling-guide">
        <div className="market-heading">
          <h2>Nasıl ilan verilir?</h2>
          <Link href="/ilan-ver/">İlan ver <ArrowRight size={17} /></Link>
        </div>
        <div>{steps.map(({icon: Icon, title, copy}) =>
          <article key={title}><Icon /><h3>{title}</h3><p>{copy}</p></article>)}</div>
      </section>
    </main>
  );
}

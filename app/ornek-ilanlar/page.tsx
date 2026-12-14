"use client";
import { useEffect, useState } from "react";
import { examples } from "@/lib/examples";

export default function Examples() {
  const [query,setQuery]=useState("");
  const [condition,setCondition]=useState("");
  useEffect(()=>{setQuery(new URLSearchParams(location.search).get("q") || "");},[]);
  const clean=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,"");
  const rows=examples.filter(row=>clean(row.title+" "+row.city).includes(clean(query)) && (!condition || row.condition===condition));
  return <main className="page-shell"><div className="container">
    <div className="page-intro"><h1>Örnek ilanlar</h1>
      <p>Fiyat önerisini denemek için hazırlanmış temsili ürünler ve fiyatlar. Satışa kapalıdır.</p></div>
    <div className="form-section form-grid">
      <input type="search" aria-label="Model ara" placeholder="Model veya şehir ara" value={query} onChange={e=>setQuery(e.target.value)}/>
      <select aria-label="Ürün durumu" value={condition} onChange={e=>setCondition(e.target.value)}>
        <option value="">Tüm durumlar</option>{["Yeni gibi","Çok iyi","İyi","Kullanılmış"].map(c=><option key={c}>{c}</option>)}
      </select>
    </div>
    <p role="status">{rows.length} örnek ilan</p>
    <div className="seller-grid">{rows.map(row=><article key={row.title} className="form-section" style={{padding:16,minWidth:0}}>
      <img src={"/showcase/"+row.image+".webp"} loading="lazy" style={{width:"100%",height:140,objectFit:"contain"}} alt="Temsili ürün"/>
      <small>{row.city} · {row.condition}</small><h3>{row.title}</h3>
      <strong>{row.price.toLocaleString("tr-TR")} TL</strong>
      <details><summary>İlan açıklaması</summary><p>{row.description}</p></details>
    </article>)}</div>
  </div></main>;
}

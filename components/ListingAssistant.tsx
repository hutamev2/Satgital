"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles, ScanLine } from "lucide-react";
import { categoryTree } from "@/lib/market-categories";
import { classify, inferCategory, readModel } from "@/lib/product-analysis";

type Draft = { title:string; category:string; description:string; file:File };
const sampleUrl = "/iphone-demo.jpg";
export function ListingAssistant({ apply }: { apply:(draft:Draft)=>void }) {
  const [file,setFile] = useState<File>();
  const [preview,setPreview] = useState("");
  const [status,setStatus] = useState("");
  const [busy,setBusy] = useState(false);
  const [category,setCategory] = useState("");
  const [name,setName] = useState("");
  const [notes,setNotes] = useState("");
  const [extras,setExtras] = useState("");
  const [done,setDone] = useState(false);
  const serial = useRef(0);
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => { URL.revokeObjectURL(url); serial.current++; };
  },[file]);

  useEffect(() => () => { serial.current++; }, []);

  async function scan(sample = false) {
    if (busy) return;
    const key = ++serial.current;
    let photo = file;
    if (sample) {
      setBusy(true);
      setStatus("Örnek fotoğraf yükleniyor…");
      try {
        const response = await fetch(sampleUrl);
        const blob = await response.blob();
        if (key !== serial.current) return;
        if (!response.ok || blob.type !== "image/jpeg") throw new Error();
        photo = new File([blob], "iphone-demo.jpg", {type:blob.type});
        setFile(photo);
      } catch {
        if (key !== serial.current) return;
        setBusy(false);
        setStatus("Örnek fotoğraf yüklenemedi. Tekrar dene.");
        return;
      }
    }
    const url = sample ? new URL(sampleUrl, window.location.origin).href : preview;
    if (!photo || !url) return;
    setBusy(true);
    setStatus("Ürün tanınıyor… İlk kullanımda model indiriliyor.");
    let visual = "", model = "";
    const failures:string[] = [];
    try { visual = await classify(url); } catch { failures.push("Görsel modeli çalışmadı."); }
    if (serial.current !== key) return;
    setStatus("Etiketteki marka ve model okunuyor…");
    try { model = await readModel(photo); } catch { failures.push("Etiket okunamadı."); }
    if (serial.current !== key) return;
    const suggestion = inferCategory(model) || visual;
    setCategory(suggestion);
    setName(model || suggestion);
    setStatus([...failures, suggestion ? "Kategori önerildi." : "Kategoriyi seç.",
      model ? "Okunan modeli kontrol et." : "Model netleşmedi. Marka ve modeli ekle."].join(" "));
    setBusy(false);
    setDone(true);
  }
  const title = name.trim();
  const description = [title && title + " satılıktır.",notes.trim(),
    extras.trim() && "Ürünle birlikte verilecekler: " + extras.trim(),
    "Ürünle ilgili sorularınız için Satgital üzerinden mesaj gönderebilirsiniz."].filter(Boolean).join("\n");
  return <section className="form-section ai-panel">
    <h2><Sparkles size={21}/> Satgital AI</h2>
    <p>Ürünün veya kutu üzerindeki model adının net göründüğü bir fotoğraf seç. Analiz cihazında yapılır. İlk kullanımda model dosyaları indirilir.</p>
    <label className={busy ? "scan-area scanning" : "scan-area"}>
      {preview ? <img src={preview} alt="Analiz edilecek ürün"/> : <ScanLine size={42}/>}
      <span>{file ? "Fotoğrafı değiştir" : "Fotoğraf çek veya seç"}</span>
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={event=>{
        const next = event.target.files?.[0];
        event.target.value="";
        if (!next) return;
        if (!["image/jpeg","image/png","image/webp"].includes(next.type) || next.size>10485760) {
          setStatus("En fazla 10 MB boyutunda JPG, PNG veya WebP seç."); return;
        }
        setFile(next); setDone(false); setStatus(""); setName(""); setNotes(""); setExtras(""); setCategory("");
      }}/>
    </label>
    <small role="status">{status}</small>
    {!file && !busy && <button className="ai-sample" type="button" onClick={()=>scan(true)}>
      <img src={sampleUrl} width={56} height={56} alt=""/>
      <span><strong>Örnek resmi tara</strong><small>iPhone 13 · 128 GB</small></span>
      <ScanLine aria-hidden="true"/>
    </button>}
    {preview && !done && !busy && <button className="primary-button" type="button" onClick={()=>scan()}>Fotoğrafı analiz et</button>}
    {busy && <ScanOrbit/>}
    {busy && <button type="button" className="manage-button" onClick={()=>{serial.current++;setBusy(false);setStatus("");}}>Vazgeç</button>}
    {done && <>
      <label>Kategori<select value={category} onChange={e=>setCategory(e.target.value)}>
        <option value="">Kategori seç</option>
        {categoryTree.map(group=><optgroup key={group.id} label={group.label}>{group.children.map(item=><option key={item}>{item}</option>)}</optgroup>)}
      </select></label>
      <label>Ürün adı ve modeli<input value={name} maxLength={80} onChange={e=>setName(e.target.value)} placeholder="Örn. iPhone 14 128 GB"/></label>
      <label>Ürünün durumu ve varsa kusurları<textarea value={notes} rows={2} maxLength={1200} onChange={e=>setNotes(e.target.value)}
        placeholder={category.includes("Telefon") ? "Pil sağlığı, ekran durumu ve değişen parçalar" : "Kullanım süresi ve varsa kusurlar"}/></label>
      <label>Yanında neler veriyorsun?<input value={extras} maxLength={200} onChange={e=>setExtras(e.target.value)} placeholder="Örn. Kutu, şarj kablosu"/></label>
      {title && <article><strong>{title}</strong><p>{description}</p></article>}
      <button type="button" className="primary-button" disabled={!category || title.length<3} onClick={()=>{
        if (file) apply({category,title,description,file});
      }}>Taslağı kullan ve fiyatı gör</button>
    </>}
  </section>;
}

function ScanOrbit() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let active = true;
    let dispose = () => {};
    void import("three").then(T => {
      if (!active) return;
      const renderer = new T.WebGLRenderer({canvas, alpha:true, antialias:true});
      const camera = new T.PerspectiveCamera(45,1,.1,20);
      camera.position.z = 4;
      const scene = new T.Scene();
      const shape = new T.IcosahedronGeometry(1.12,1);
      const material = new T.MeshBasicMaterial({color:0x49acff,wireframe:true});
      const orb = new T.Mesh(shape,material);
      scene.add(orb);
      renderer.setAnimationLoop(t=>{
        orb.rotation.set(t*.0005,t*.001,0);
        renderer.render(scene,camera);
      });
      dispose = () => {
        renderer.setAnimationLoop(null);
        shape.dispose(); material.dispose(); renderer.dispose();
      };
    }).catch(()=>{canvas.hidden=true;});
    return () => { active=false; dispose(); };
  },[]);
  return <canvas aria-hidden="true" ref={ref} width={128} height={128} style={{width:64,height:64,margin:"auto"}}/>;
}

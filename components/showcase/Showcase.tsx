"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Pause, Play, ArrowUpRight, ChevronLeft, ChevronRight, Rotate3D } from "lucide-react";
import type { Product } from "./models";

const products = [
  { kind: "headphones", label: "Kulaklık", href: "/ilanlar/?q=kulakl%C4%B1k" },
  { kind: "phone", label: "Cep telefonu", href: "/ilanlar/?category=Cep%20Telefonu" },
  { kind: "controller", label: "Oyun & Hobi", href: "/ilanlar/?category=Oyun%20%26%20Hobi" },
  { kind: "laptop", label: "Bilgisayar", href: "/ilanlar/?category=Bilgisayar" },
] as const;

export function ProductView({ kind, detail = false, paused = false, toggleMotion }: {
  kind: Product;
  detail?: boolean;
  paused?: boolean;
  toggleMotion?: () => void;
}) {
  const surface = useRef<HTMLCanvasElement>(null);
  useEffect(() => { surface.current?.dispatchEvent(new Event("motionchange")); }, [paused]);
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    const canvas = surface.current;
    if (!canvas) return;
    let active = true;
    let release: (() => void) | undefined;
    const lost = () => {
      if (!active) return;
      delete canvas.dataset.ready;
      release?.();
      release = undefined;
      setFallback(true);
    };
    canvas.addEventListener("webglcontextlost", lost);
    import("./stage").then(({ mountStage }) => {
      if (active) release = mountStage(canvas, kind, detail);
    }).catch(lost);
    return () => {
      active = false;
      canvas.removeEventListener("webglcontextlost", lost);
      release?.();
    };
  }, [kind, detail]);
  return <div className="product-view">
    <canvas data-paused={paused} hidden={fallback} key={kind} ref={surface} tabIndex={fallback ? -1 : 0}
      aria-label="3B modeli sürükleyerek veya sağ ve sol oklarla döndür" />
    <img src={`/showcase/${kind}.webp`} alt="" aria-hidden="true" />
    {!detail && !fallback && <button type="button" className="scene-motion" aria-label={paused ? "Hareketi başlat" : "Hareketi durdur"}
      onClick={toggleMotion}>
      {paused ? <Play size={15} /> : <Pause size={15} />}
    </button>}
    {detail && <small>{fallback ? "Temsili görsel" : "Temsili model · Döndürmek için sürükle"}</small>}
  </div>;
}

export function Showcase() {
  const [paused, setPaused] = useState(false);
  const [index, setIndex] = useState(0);
  const current = products[index];
  function step(delta: number) {
    setIndex(value => (value + delta + products.length) % products.length);
  }
  return <section className="showcase" aria-label="Üç boyutlu ürün vitrini">
    <div className="stage-glow" aria-hidden="true" />
    <div className="orbits" aria-hidden="true"><i /><i /><i /></div>
    <ProductView key={current.kind} kind={current.kind} paused={paused} toggleMotion={() => setPaused(!paused)} />
    <div className="scene-switcher">
      <button onClick={() => step(-1)} aria-label="Önceki model"><ChevronLeft /></button>
      <Link href={current.href} aria-live="polite"><Rotate3D size={17} /> {current.label} <ArrowUpRight size={15} /></Link>
      <button onClick={() => step(1)} aria-label="Sonraki model"><ChevronRight /></button>
    </div>
  </section>;
}

export function modelFor(title: string, category: string): Product | undefined {
  if (/kulaklık|headphones/i.test(title) && !/airpods|kulak içi/i.test(title)) return "headphones";
  if (/Cep Telefonu$/.test(category)) return "phone";
  if (category === "Dizüstü Bilgisayar") return "laptop";
  if (/gamepad|oyun kolu|dualsense/i.test(title)) return "controller";
}

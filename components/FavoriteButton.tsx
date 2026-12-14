"use client";
import {useEffect,useState} from "react";
import {Check,Heart} from "lucide-react";
import {getSupabase} from "@/lib/supabase";

// Cards mounted together share a single in-flight lookup per signed-in user.
const pending = new Map<string, Promise<Set<string>>>();

async function loadFavorites(userId: string) {
  const ids = new Set<string>();
  const db = getSupabase()!;
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await db.from("favorites").select("listing_id")
      .eq("user_id", userId).order("listing_id").range(offset, offset + 499);
    if (error) throw error;
    for (const row of data) ids.add(row.listing_id);
    if (data.length < 500) return ids;
  }
}

function favoritesFor(userId: string) {
  const existing = pending.get(userId);
  if (existing) return existing;
  const request = loadFavorites(userId).finally(() => pending.delete(userId));
  pending.set(userId, request);
  return request;
}

export function FavoriteButton({id}:{id:string}) {
  const [saved,setSaved]=useState(false);
  const [busy,setBusy]=useState(true);
  const [notice,setNotice]=useState("");
  useEffect(()=>{
    let current=true;
    const db=getSupabase();
    async function load(){
      try {
        const session = (await db?.auth.getSession())?.data.session;
        const favorite = session && (await favoritesFor(session.user.id)).has(id);
        if (current) setSaved(Boolean(favorite));
      } catch {
        if (current) setNotice("Favoriler yüklenemedi.");
      } finally {
        if (current) setBusy(false);
      }
    }
    void load();
    return ()=>{current=false};
  },[id]);
  async function toggle(){
    const db=getSupabase();
    if(!db)return;
    setBusy(true);
    try{
      if(!(await db.auth.getUser()).data.user){window.location.assign("/giris/?next="+encodeURIComponent(location.pathname+location.search));return;}
      const {error}=saved ? await db.from("favorites").delete().eq("listing_id",id) : await db.from("favorites").insert({listing_id:id});
      if(error && error.code!=="23505") window.alert(error.message);
      else {
        const next=!saved;
        setSaved(next);
        setNotice(next?"Favorilerine eklendi":"Favorilerinden çıkarıldı");
        window.dispatchEvent(new CustomEvent("satgital:favorites-changed"));
        window.setTimeout(()=>setNotice(""),2200);
      }
    }finally{setBusy(false);}
  }
  return <><button className={`favorite-button${saved?" is-saved":""}`} disabled={busy} onClick={toggle} aria-pressed={saved} aria-label={saved?"Favorilerden çıkar":"Favorilere ekle"}><Heart size={19} fill={saved?"currentColor":"none"}/></button>{notice&&<div className="favorite-toast" role="status"><Check size={16}/>{notice}</div>}</>;
}

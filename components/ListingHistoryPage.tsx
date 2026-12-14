"use client";

import { PurchaseRating, type Review } from "@/components/SellerRating";
import "./history.css";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CheckCircle2, Package, ShoppingBag, Store, Clock3, CircleX, ArrowRight, ChevronDown } from "lucide-react";
import { getSupabase } from "@/lib/supabase";

type HistoryMode = "bought" | "sold";
const orderLabels: Record<string,string> = {
  pending:"Satıcı onayı bekleniyor", accepted:"Teslim onayı bekleniyor", completed:"Tamamlandı", cancelled:"İptal edildi", rejected:"Satıcı reddetti"
};
type Order={id:string; listing_id:string; title:string; amount:number; status:string; cover_path:string|null; imageUrl?:string; created_at:string};
type ImageRow = { object_path: string; sort_order: number };
type SoldListing = {
  id: string;
  title: string;
  price: number | string;
  city: string;
  created_at: string;
  listing_images: ImageRow[] | null;
  imageUrl: string | null;
};

const pageCopy = {
  bought: {
    kicker: "Alışverişlerim",
    title: "Aldığım İlanlar",
    description: "Satın aldığın ilanları ve işlem geçmişini buradan takip et.",
    emptyTitle: "Satın aldığınız ilan bulunmamaktadır.",
    emptyText: "İhtiyacın olan ürünü güvenle bulmak için ilanları keşfet.",
  },
  sold: {
    kicker: "Satışlarım",
    title: "Sattığım İlanlar",
    description: "Satışını tamamladığın ilanları fotoğraflarıyla görüntüle.",
    emptyTitle: "Sattığınız ilan bulunmamaktadır.",
    emptyText: "Bir ilan satıldı olarak işaretlendiğinde burada görünecek.",
  },
} satisfies Record<HistoryMode, Record<string, string>>;

export function ListingHistoryPage({ mode }: { mode: HistoryMode }) {
  const copy = pageCopy[mode];
  const [orders,setOrders]=useState<Order[]>([]);
  const [ratings, setRatings] = useState<Record<string, Review> | null>(null);
  const [revision,setRevision]=useState(0);
  const [busy,setBusy]=useState(false);
  async function transition(id:string,action:string) {
    const db=getSupabase();
    if(!db)return;
    if(action==="confirm" && !window.confirm("Ürünü teslim aldın mı? Onayladığında bloke tutar satıcıya aktarılacak."))return;
    setBusy(true);
    try{
      const {error}=await db.rpc("market_transition",{order_id:id,action});
      if(error)setNotice(error.message);
      else {setNotice("");setRevision(n=>n+1);}
    }finally{setBusy(false);}
  }
  const [listings, setListings] = useState<SoldListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) { setNotice("Hesap bağlantısı kurulamadı."); setLoading(false); return; }
    void (async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) { window.location.replace("/giris/"); return; }
        const history=await supabase.from("market_orders").select("id,listing_id,title,amount,status,cover_path,created_at")
          .eq(mode==="bought"?"buyer_id":"seller_id",user.id).order("created_at",{ascending:false});
        if(history.error) throw new Error(history.error.message);
        const sales=await Promise.all((history.data??[]).map(async order=>{
          const cover=order.cover_path && await supabase.storage.from("listing-images").createSignedUrl(order.cover_path,3600);
          return {...order,imageUrl:cover?.data?.signedUrl};
        }));
        setOrders(sales);
        if (mode === "bought") {
          setListings([]);
          if (sales.some(order => order.status === "completed")) {
            const { data } = await supabase.rpc("my_purchase_reviews");
            setRatings(data);
          }
          return;
        }

        const { data, error } = await supabase
          .from("listings")
          .select("id,title,price,city,created_at,listing_images(object_path,sort_order)")
          .eq("seller_id", user.id)
          .eq("status", "sold")
          .order("created_at", { ascending: false });
        if (error) throw error;

        const rows = (data ?? []) as unknown as Omit<SoldListing, "imageUrl">[];
        const mapped = await Promise.all(rows.map(async (listing) => {
          const imagePath = [...(listing.listing_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0]?.object_path;
          if (!imagePath) return { ...listing, imageUrl: null };
          const { data: signed } = await supabase.storage.from("listing-images").createSignedUrl(imagePath, 3_600);
          return { ...listing, imageUrl: signed?.signedUrl ?? null };
        }));
        setListings(mapped.filter(row=>!history.data?.some(order=>order.listing_id===row.id && order.status==="completed")));
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "İlan geçmişi yüklenemedi.");
      } finally {
        setLoading(false);
      }
    })();
  }, [mode,revision]);

  const [filter,setFilter]=useState("all");
  const buying = mode === "bought";
  const rows = [
    ...orders.map(order=>({...order, manual:false})),
    ...listings.map(item=>({
      ...item, manual:true, amount:Number(item.price), status:"completed"
    }))
  ].sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at));
  const group=(status:string)=>status==="completed"?"done":["pending","accepted"].includes(status)?"open":"closed";
  const tabs=[["all","Tümü"],["open","Devam eden"],["done","Tamamlanan"],["closed","İptal / Ret"]];
  const visible=rows.filter(row=>filter==="all" || group(row.status)===filter);
  const amount=(value:number)=>value.toLocaleString("tr-TR",{maximumFractionDigits:2})+" TL";
  const total=orders.reduce((sum,row)=>row.status==="completed"?sum+Number(row.amount):sum,0);
  const Icon=buying?ShoppingBag:Store;

  return <main className="page-shell orders-page"><div className="container order-wrap">
    <nav aria-label="İşlem geçmişi" className="order-switch">
      <Link href="/aldigim-ilanlar/" aria-current={buying?"page":undefined}><ShoppingBag/> Alışlarım</Link>
      <Link href="/sattigim-ilanlar/" aria-current={!buying?"page":undefined}><Store/> Satışlarım</Link>
    </nav>
    <section className="order-hero">
      <div><h1>{copy.title}</h1>
        <span>{buying?"Tamamlanan alışveriş tutarı":"Tamamlanan sipariş tutarı"}</span>
        <strong>{loading || notice && !rows.length ? "—" : amount(total)}</strong>
      </div>
      <div className="order-symbol"><Icon strokeWidth={1.45}/></div>
    </section>
    {notice && <p className="form-note" role="status">{notice}</p>}
    {loading ? <p role="status">İşlemler yükleniyor…</p> : !rows.length ?
      <section className="order-empty"><Package/><h2>{copy.emptyTitle}</h2><p>{copy.emptyText}</p>
        <Link className="primary-button" href={buying?"/ilanlar/":"/ilanlarim/"}>{buying?"İlanları keşfet":"İlanlarımı yönet"}<ArrowRight size={17}/></Link>
      </section> : <>
      <div className="order-filters" role="group" aria-label="İşlem durumu">
        {tabs.map(([id,label])=><button key={id} aria-pressed={filter===id} onClick={()=>setFilter(id)}>
          {label} <b>{id==="all"?rows.length:rows.filter(row=>group(row.status)===id).length}</b>
        </button>)}
      </div>
      {!visible.length && <p role="status">Bu durumda bir işlem yok.</p>}
      {visible.map(row=>{
        const state=group(row.status);
        const Status=state==="done"?CheckCircle2:state==="open"?Clock3:CircleX;
        return <article className="order-card" key={row.id}>
          <header><span className={"order-state "+state}><Status size={15}/>{row.manual?"Satıldı":orderLabels[row.status]}</span>
            <time dateTime={row.created_at}>{new Date(row.created_at).toLocaleDateString("tr-TR",{day:"numeric",month:"short",year:"numeric"})}</time>
          </header>
          <div className="order-product">
            <div>{row.imageUrl?<img src={row.imageUrl} alt=""/>:<Package size={32}/>}</div>
            <section><small>{row.manual?"İlan":"Sipariş"} #{row.id.slice(0,8).toUpperCase()}</small>
              <h2>{row.title}</h2><strong>{amount(Number(row.amount))}</strong>
            </section>
          </div>
          {state==="open" && <footer>
            <p>{row.status==="pending"?(buying?"Satıcının siparişini onaylaması bekleniyor.":"Siparişi onaylayarak teslimata geçebilirsin."):
              (buying?"Ürünü kontrol ettikten sonra teslim aldığını onayla.":"Alıcı teslimatı onayladığında ödeme hesabına geçer.")}</p>
            <div>
              {!buying && row.status==="pending" && <button className="primary-button" disabled={busy} onClick={()=>transition(row.id,"accept")}>Kabul et</button>}
              {!buying && <button className="manage-button" disabled={busy} onClick={()=>transition(row.id,"reject")}>Reddet ve iade et</button>}
              {buying && row.status==="pending" && <button className="manage-button" disabled={busy} onClick={()=>transition(row.id,"cancel")}>İptal et</button>}
              {buying && row.status==="accepted" && <button className="primary-button" disabled={busy} onClick={()=>transition(row.id,"confirm")}>Teslim aldım</button>}
            </div>
          </footer>}
          {buying && state==="done" && ratings && <details>
            <summary>{ratings[row.id]?`Değerlendirmen · ${ratings[row.id].stars}/5`:"Satıcıyı değerlendir"}<ChevronDown size={18}/></summary>
            <PurchaseRating orderId={row.id} initial={ratings[row.id]} />
          </details>}
          {row.manual && <small>Satıldı olarak işaretlendi · İlan fiyatı toplama dahil değil</small>}
        </article>;
      })}
    </>}
  </div></main>;
}

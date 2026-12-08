"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { BuyButton } from "@/components/BuyButton";
import type { Listing } from "@/lib/data";
import { getSupabase } from "@/lib/supabase";

type Offer = { id: string; amount: number; status: "pending" | "accepted" | "rejected" };
const money = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });

async function readOffers(listingId: string) {
  const result = await getSupabase()!.from("listing_offers").select("id,amount,status").eq("listing_id", listingId);
  if (result.error) throw result.error;
  return result.data as Offer[];
}

export function ListingOffers({ listing }: { listing: Listing }) {
  const [viewer, setViewer] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [amount, setAmount] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      const db = getSupabase();
      if (!db) return;
      const { data } = await db.auth.getUser();
      if (!active) return;
      setViewer(data.user?.id ?? null);
      const rows = data.user ? await readOffers(listing.id) : [];
      if (active) { setOffers(rows); setLoaded(true); }
    }
    void load().catch(() => { if (active) setNotice("Teklifler yüklenemedi."); });
    return () => { active = false; };
  }, [listing.id]);

  const seller = viewer === listing.sellerId;
  const ownOffer = offers[0];
  const accepted = !seller && ownOffer?.status === "accepted" ? ownOffer : null;
  const checkout = accepted
    ? { ...listing, amount: Number(accepted.amount), price: money.format(accepted.amount) }
    : listing;

  async function submit(offer?: Offer, accept?: boolean) {
    const db = getSupabase();
    if (!db || busy) return;
    setBusy(true);
    setNotice("");
    try {
      const { error } = offer
        ? await db.rpc("answer_listing_offer", { item: listing.id, offer: offer.id, accept_offer: accept })
        : await db.rpc("make_listing_offer", { item: listing.id, offered_amount: Number(amount) });
      if (error) { setNotice(error.message); return; }
      setOffers(await readOffers(listing.id));
      setAmount("");
    } catch {
      setNotice("Teklif durumu alınamadı. Sayfayı yenile.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    {!seller && <BuyButton listing={checkout} offerId={accepted?.id} />}
    {loaded && !viewer && <Link className="secondary-button full-button" href={`/giris/?next=${encodeURIComponent(`/ilan-detay/?id=${listing.id}`)}`}>Teklif vermek için giriş yap</Link>}
    {loaded && seller && <section aria-label="Gelen teklifler">
      <h3>Gelen teklifler</h3>
      {offers.length === 0 && <p>Henüz teklif yok.</p>}
      {offers.map(offer => <div key={offer.id}>
        <strong>{money.format(offer.amount)}</strong>
        {offer.status === "pending" ? <div className="detail-cta-stack">
          <button className="primary-button" disabled={busy} onClick={() => void submit(offer, true)}>Kabul et</button>
          <button className="secondary-button" disabled={busy} onClick={() => void submit(offer, false)}>Reddet</button>
        </div> : <p>{offer.status === "accepted" ? "Kabul edildi" : "Reddedildi"}</p>}
      </div>)}
    </section>}
    {loaded && viewer && !seller && <>
      {ownOffer && <p>{money.format(ownOffer.amount)} teklifin {ownOffer.status === "accepted" ? "kabul edildi." : ownOffer.status === "rejected" ? "reddedildi." : "satıcının yanıtını bekliyor."}</p>}
      {(!ownOffer || ownOffer.status === "rejected") && (listing.amount ?? 0) > .01 &&
        <form className="detail-cta-stack" onSubmit={(event: FormEvent) => { event.preventDefault(); void submit(); }}>
          <label htmlFor="offer-amount">Teklif tutarı (TL)</label>
          <input id="offer-amount" type="number" inputMode="decimal" required step=".01" min=".01"
            max={((listing.amount ?? 0) - .01).toFixed(2)} value={amount} onChange={event => setAmount(event.target.value)} />
          <button className="secondary-button full-button" disabled={busy}>Teklif ver</button>
        </form>}
    </>}
    {loaded && viewer && <Link className="manage-button" href="/tekliflerim/">Tekliflerim</Link>}
    {notice && <p role="status">{notice}</p>}
  </>;
}

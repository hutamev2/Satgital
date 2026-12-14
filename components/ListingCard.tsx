"use client";

import Link from "next/link";
import {FavoriteButton} from "./FavoriteButton";
import { Clock3, MapPin } from "lucide-react";
import type { Listing } from "@/lib/data";

export function ListingCard({ listing, priority = false }: { listing: Listing; priority?: boolean }) {
  const href = listing.href;
  return (
    <article className="listing-card redesign-listing-card"
      onPointerMove={event => {
        if (event.pointerType !== "mouse") return;
        const card = event.currentTarget;
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--tilt-x", `${(0.5 - (event.clientY - rect.top) / rect.height) * 6}deg`);
        card.style.setProperty("--tilt-y", `${((event.clientX - rect.left) / rect.width - 0.5) * 7}deg`);
      }}
      onPointerLeave={event => {
        event.currentTarget.style.removeProperty("--tilt-x");
        event.currentTarget.style.removeProperty("--tilt-y");
      }}>
      <div className="listing-image-wrap"><Link href={href} aria-label={`${listing.title} ilanını aç`}>
        <img className="listing-image" src={listing.image} alt={listing.title} loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"} decoding="async"
          onError={event => {
            const img = event.currentTarget;
            if (!img.src.endsWith("/showcase/missing.svg")) img.src = "/showcase/missing.svg";
          }} />
        </Link>{listing.href && <FavoriteButton id={listing.id} />}
        <span className="condition-badge">{listing.condition}</span>
      </div>
      <div className="listing-content">
        <p className="listing-category">{listing.category}</p>
        <Link href={href}><h3>{listing.title}</h3></Link>
        <strong className="listing-price">{listing.price}</strong>
        <div className="listing-meta"><span><MapPin /> {listing.location}</span><span><Clock3 /> {listing.posted}</span></div>
      </div>
    </article>
  );
}

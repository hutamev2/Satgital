import type { Listing } from "@/lib/data";
import { getSupabase } from "@/lib/supabase";

type ListingRow = {
  id: string;
  title: string;
  description: string;
  condition: string;
  price: number | string;
  city: string;
  published_at: string | null;
  seller_display_name: string;
  seller_id: string;
  category_id: number;
  categories: { name: string } | { name: string }[] | null;
  listing_images: { object_path: string; sort_order: number }[] | null;
};

const fallbackImage = "/showcase/missing.svg";

function categoryName(value: ListingRow["categories"]) {
  return Array.isArray(value) ? value[0]?.name ?? "Diğer" : value?.name ?? "Diğer";
}

function postedAt(value: string | null) {
  if (!value) return "Yeni";
  const elapsed = Date.now() - new Date(value).getTime();
  const hours = Math.max(0, Math.floor(elapsed / 3_600_000));
  if (hours < 1) return "Az önce";
  if (hours < 24) return `${hours} saat önce`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "Dün" : `${days} gün önce`;
}

function imagePaths(row: ListingRow) {
  return [...(row.listing_images ?? [])].sort((a,b) => a.sort_order - b.sort_order).map(image => image.object_path);
}

async function signedImages(paths: string[]) {
  const urls = new Map<string,string>();
  if (!paths.length) return urls;
  const {data} = await getSupabase()!.storage.from("listing-images").createSignedUrls(paths,3600);
  for (const entry of data ?? []) if (entry.path && entry.signedUrl) urls.set(entry.path,entry.signedUrl);
  return urls;
}

async function mapCards(rows: ListingRow[]) {
  const covers = rows.map(row => imagePaths(row)[0]);
  const urls = await signedImages(covers.filter(Boolean));
  return rows.map((row,index) => mapListing(row,urls.get(covers[index])));
}

function mapListing(row: ListingRow, image = fallbackImage): Listing {
  return {
    id: row.id,
    amount: Number(row.price),
    title: row.title,
    description: row.description,
    condition: row.condition,
    price: `${new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(Number(row.price))} TL`,
    location: row.city,
    category: categoryName(row.categories),
    posted: postedAt(row.published_at),
    image,
    publishedAt: row.published_at,
    sellerName: row.seller_display_name,
    sellerId: row.seller_id,
    href: `/ilan-detay/?id=${encodeURIComponent(row.id)}`,
  };
}

const listingSelect = "id,category_id,title,description,condition,price,city,published_at,seller_id,seller_display_name,categories(name),listing_images(object_path,sort_order)";

export async function fetchPublishedListings(limit?: number, sellerId?: string) {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase bağlantısı kurulamadı.");
  const rows = new Map<string,Listing>();
  const pageSize = Math.min(limit ?? 100, 100);
  for (let offset = 0; ; offset += pageSize) {
    const query = supabase.from("listings").select(listingSelect).eq("status", "published");
    if (sellerId) query.eq("seller_id", sellerId);
    const { data, error } = await query.order("published_at", { ascending: false })
      .order("id").range(offset, Math.min(offset + pageSize, limit ?? Infinity) - 1);
    if (error) throw error;
    for (const card of await mapCards(data as unknown as ListingRow[])) rows.set(card.id,card);
    if (data.length < pageSize || (limit !== undefined && offset + data.length >= limit)) break;
  }
  return [...rows.values()];
}

export async function fetchPublishedListing(id: string) {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase bağlantısı kurulamadı.");
  const { data, error } = await supabase.from("listings").select(listingSelect).eq("id", id).eq("status", "published").single();
  if (error) throw error;
  const row = data as unknown as ListingRow;
  const paths = imagePaths(row);
  const urls = await signedImages(paths);
  const images = paths.flatMap(path => urls.get(path) ?? []);
  return { ...mapListing(row, images[0]), images, categoryId: row.category_id };
}

export async function fetchSimilarListings(id: string, categoryId: number) {
  const {data,error} = await getSupabase()!.from("listings").select(listingSelect)
    .eq("status","published").eq("category_id",categoryId).neq("id",id)
    .order("published_at", {ascending:false}).limit(4);
  if (error) throw error;
  return mapCards(data as unknown as ListingRow[]);
}

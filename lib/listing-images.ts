import { getSupabase } from "./supabase";

type Photo = { object_path: string; sort_order: number };
const thumbnail = (path: string) => path + ".thumb.webp";
export const photoFiles = (photo: Photo) => [photo.object_path, thumbnail(photo.object_path)];

export async function signedImages(paths: string[]) {
  const urls = new Map<string, string>();
  if (!paths.length) return urls;
  const bucket = getSupabase()!.storage.from("listing-images");
  const { data } = await bucket.createSignedUrls([...new Set(paths)], 3600);
  for (const entry of data ?? []) {
    if (entry.path && !entry.error && entry.signedUrl) urls.set(entry.path, entry.signedUrl);
  }
  return urls;
}

export async function coverUrls(paths: string[]) {
  const previews = await signedImages(paths.map(thumbnail));
  const urls = await signedImages(paths.filter(path => !previews.has(thumbnail(path))));
  for (const path of paths) {
    const preview = previews.get(thumbnail(path));
    if (preview) urls.set(path, preview);
  }
  return urls;
}

export async function withCovers<T extends { listing_images: Photo[] | null }>(rows: T[]) {
  const paths = rows.map(row => row.listing_images?.slice().sort((a,b) => a.sort_order - b.sort_order)[0]?.object_path);
  const urls = await coverUrls(paths.filter((path): path is string => !!path));
  return rows.map((row, index) => ({ ...row, imageUrl: urls.get(paths[index] ?? "") ?? null }));
}

async function previewBlob(file: File) {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", 0.8));
  } finally {
    bitmap.close();
  }
}

export async function uploadPhoto(path: string, file: File) {
  const bucket = getSupabase()!.storage.from("listing-images");
  const preview = previewBlob(file).catch(() => null);
  const result = await bucket.upload(path, file, { contentType: file.type });
  if (result.error) return result;
  const blob = await preview;
  // Older browsers or failed preview uploads can still use the original.
  if (blob?.type === "image/webp") {
    const { error } = await bucket.upload(thumbnail(path), blob, { contentType: blob.type });
    if (error) console.warn("Kapak oluşturulamadı", error.message);
  }
  return result;
}

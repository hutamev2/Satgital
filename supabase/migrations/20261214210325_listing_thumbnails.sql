-- Derivatives follow the visibility of their original image.
create policy listing_thumbnail_read on storage.objects for select to anon, authenticated
using (
  bucket_id = 'listing-images' and right(name, 11) = '.thumb.webp'
  and private.can_read_listing_image(left(name, -11))
);

-- Allow backfilling only derivatives of existing listing photos.
create policy listing_thumbnail_insert_admin on storage.objects for insert to authenticated
with check (
  bucket_id = 'listing-images' and right(name, 11) = '.thumb.webp'
  and (select private.is_admin())
  and exists (select 1 from public.listing_images li where li.object_path = left(storage.objects.name, -11))
);

-- A seller can remove an admin-generated thumbnail when removing the original.
create policy listing_thumbnail_delete_owner on storage.objects for delete to authenticated
using (
  bucket_id = 'listing-images' and right(name, 11) = '.thumb.webp'
  and exists (select 1 from public.listing_images li
    where li.object_path = left(storage.objects.name, -11) and li.owner_id = (select auth.uid()))
);

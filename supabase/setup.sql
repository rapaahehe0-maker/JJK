-- Jalankan sekali di Supabase Dashboard > SQL Editor.
-- Bucket privat; hanya pengguna yang sudah login dapat meminta URL sementara.
insert into storage.buckets (id, name, public)
values ('kenangan', 'kenangan', false)
on conflict (id) do update set public = false;

drop policy if exists "Logged-in users can read portfolio memories" on storage.objects;
create policy "Logged-in users can read portfolio memories"
on storage.objects
for select
to authenticated
using (bucket_id = 'kenangan');

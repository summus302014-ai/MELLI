-- MELLI private storage for voice messages and round video notes.
-- Run this script in the Supabase SQL Editor before using the recording controls.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('chat-media','chat-media',false,52428800,array['audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav','video/webm','video/mp4','video/quicktime'])
on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "MELLI chat members can read media" on storage.objects;
create policy "MELLI chat members can read media" on storage.objects for select to authenticated using (bucket_id='chat-media' and exists (select 1 from public.chat_members cm where cm.chat_id::text=(storage.foldername(name))[1] and cm.user_id=auth.uid()));
drop policy if exists "MELLI members can upload own chat media" on storage.objects;
create policy "MELLI members can upload own chat media" on storage.objects for insert to authenticated with check (bucket_id='chat-media' and (storage.foldername(name))[2]=auth.uid()::text and exists (select 1 from public.chat_members cm where cm.chat_id::text=(storage.foldername(name))[1] and cm.user_id=auth.uid()));
drop policy if exists "MELLI users can delete own chat media" on storage.objects;
create policy "MELLI users can delete own chat media" on storage.objects for delete to authenticated using (bucket_id='chat-media' and (storage.foldername(name))[2]=auth.uid()::text and exists (select 1 from public.chat_members cm where cm.chat_id::text=(storage.foldername(name))[1] and cm.user_id=auth.uid()));

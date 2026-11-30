-- MELLI social network: one profile, one post stream, followers.
alter table public.profiles add column if not exists bio text not null default '';
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '' check (char_length(content) <= 2000),
  image_url text,
  created_at timestamptz not null default now(),
  constraint posts_content_or_image check (char_length(trim(content)) > 0 or image_url is not null)
);
create index if not exists posts_created_at_idx on public.posts(created_at desc);
create index if not exists posts_author_created_idx on public.posts(author_id, created_at desc);
create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint follows_not_self check (follower_id <> following_id)
);
create index if not exists follows_following_idx on public.follows(following_id);
create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id,user_id)
);
create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(trim(content)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists post_comments_post_created_idx on public.post_comments(post_id,created_at);
alter table public.posts enable row level security;
alter table public.follows enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_comments enable row level security;
drop policy if exists "Posts are public to read" on public.posts;
create policy "Posts are public to read" on public.posts for select using (true);
drop policy if exists "Users create own posts" on public.posts;
create policy "Users create own posts" on public.posts for insert to authenticated with check (auth.uid() = author_id);
drop policy if exists "Users delete own posts" on public.posts;
create policy "Users delete own posts" on public.posts for delete to authenticated using (auth.uid() = author_id);
drop policy if exists "Follows are public to read" on public.follows;
create policy "Follows are public to read" on public.follows for select using (true);
drop policy if exists "Users manage own follows" on public.follows;
create policy "Users manage own follows" on public.follows for insert to authenticated with check (auth.uid() = follower_id);
drop policy if exists "Users unfollow" on public.follows;
create policy "Users unfollow" on public.follows for delete to authenticated using (auth.uid() = follower_id);
drop policy if exists "Post likes are public to read" on public.post_likes;
create policy "Post likes are public to read" on public.post_likes for select using (true);
drop policy if exists "Users like as themselves" on public.post_likes;
create policy "Users like as themselves" on public.post_likes for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users remove own likes" on public.post_likes;
create policy "Users remove own likes" on public.post_likes for delete to authenticated using (auth.uid() = user_id);
drop policy if exists "Post comments are public to read" on public.post_comments;
create policy "Post comments are public to read" on public.post_comments for select using (true);
drop policy if exists "Users create own comments" on public.post_comments;
create policy "Users create own comments" on public.post_comments for insert to authenticated with check (auth.uid() = author_id);
drop policy if exists "Users delete own comments" on public.post_comments;
create policy "Users delete own comments" on public.post_comments for delete to authenticated using (auth.uid() = author_id);
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('melli-posts','melli-posts',true,8388608,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=true,file_size_limit=8388608,allowed_mime_types=array['image/jpeg','image/png','image/webp'];
drop policy if exists "Post images are public" on storage.objects;
create policy "Post images are public" on storage.objects for select using (bucket_id='melli-posts');
drop policy if exists "Users upload own post images" on storage.objects;
create policy "Users upload own post images" on storage.objects for insert to authenticated with check (bucket_id='melli-posts' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "Users delete own post images" on storage.objects;
create policy "Users delete own post images" on storage.objects for delete to authenticated using (bucket_id='melli-posts' and (storage.foldername(name))[1]=auth.uid()::text);

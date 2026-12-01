-- MELLI pet profile and wardrobe. Additive only: preserves all existing accounts and data.
alter table public.profiles
  add column if not exists pet_name text not null default '',
  add column if not exists pet_room_color text not null default '#f1e8ff',
  add column if not exists pet_onboarding_done boolean not null default false,
  add column if not exists pet_hat text,
  add column if not exists pet_owned_hats text[] not null default '{}';

alter table public.profiles enable row level security;

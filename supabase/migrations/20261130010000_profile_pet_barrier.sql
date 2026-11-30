-- Add a shared per-profile setting for the MELLI word-thief pet.
-- Additive only: no existing rows, tables, accounts, or data are deleted.
alter table public.profiles
  add column if not exists pet_barrier_enabled boolean not null default false;

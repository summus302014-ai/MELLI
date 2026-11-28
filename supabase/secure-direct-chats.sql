-- MELLI: безопасное создание личных чатов
-- Выполни этот файл целиком в Supabase SQL Editor после основной схемы.

-- Убираем возможность самостоятельно вступить в любой чат по известному UUID.
do $$
declare p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname='public' and tablename='chat_members' and cmd='INSERT'
  loop
    execute format('drop policy if exists %I on public.chat_members', p.policyname);
  end loop;
end $$;

-- Добавлять участников напрямую может только создатель чата.
create policy "Chat creators can add members"
on public.chat_members for insert
to authenticated
with check (public.is_chat_creator(chat_id));

-- RPC: найти пользователя по нику и создать личный чат сразу для обоих.
create or replace function public.create_direct_chat(target_username text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_profile public.profiles%rowtype;
  existing_chat uuid;
  new_chat uuid;
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'Нужно войти в аккаунт.';
  end if;
  if target_username is null or target_username !~ '^[a-zA-Z0-9_]{3,20}$' then
    raise exception 'Некорректный ник.';
  end if;

  select * into target_profile
  from public.profiles
  where username = lower(target_username);

  if target_profile.id is null then
    raise exception 'Пользователь с таким ником не найден.';
  end if;
  if target_profile.id = current_user_id then
    raise exception 'Нельзя создать чат с самим собой.';
  end if;

  select cm1.chat_id into existing_chat
  from public.chat_members cm1
  join public.chat_members cm2 on cm2.chat_id = cm1.chat_id
  join public.chats c on c.id = cm1.chat_id
  where cm1.user_id = current_user_id
    and cm2.user_id = target_profile.id
    and c.is_group = false
  limit 1;

  if existing_chat is not null then
    return existing_chat;
  end if;

  insert into public.chats(title, is_group, created_by)
  values (target_profile.display_name, false, current_user_id)
  returning id into new_chat;

  insert into public.chat_members(chat_id, user_id)
  values (new_chat, current_user_id), (new_chat, target_profile.id);

  return new_chat;
end;
$$;

revoke all on function public.create_direct_chat(text) from public;
grant execute on function public.create_direct_chat(text) to authenticated;

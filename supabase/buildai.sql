-- Run once in a dedicated Supabase project. The public Data API exposes
-- functions to service_role only. Keep the tables out of exposed schemas.
begin;
create schema if not exists buildai_private;
revoke all on schema buildai_private from public,anon,authenticated;
create table if not exists buildai_private.current_book (
 singleton boolean primary key default true check(singleton),
 revision bigint not null default 0, body bytea,
 changed_at timestamptz not null default now(),
 check ((revision=0 and body is null) or (revision>0 and body is not null))
);
alter table buildai_private.current_book add column if not exists tag uuid not null default gen_random_uuid();
insert into buildai_private.current_book(singleton) values(true) on conflict do nothing;
create table if not exists buildai_private.documents (
 id uuid primary key, body bytea not null, created_at timestamptz not null default now()
);
create table if not exists buildai_private.daily (
 day date primary key, revision bigint not null, body bytea not null
);
alter table buildai_private.current_book enable row level security;
alter table buildai_private.documents enable row level security;
alter table buildai_private.daily enable row level security;
revoke all on all tables in schema buildai_private from public,anon,authenticated;

grant usage on schema buildai_private to service_role;
grant select,update on buildai_private.current_book to service_role;
grant select,insert on buildai_private.documents to service_role;
grant select,insert,delete on buildai_private.daily to service_role;

create or replace function public.buildai_read(day_to_read date default null, cached uuid default null)
returns jsonb language sql stable security invoker set search_path = '' as $$
 select jsonb_build_object('revision',revision,'tag',tag,'body',case when tag=cached then null else encode(body,'base64') end) from (
  select revision,body,tag from buildai_private.current_book where day_to_read is null
  union all select revision,body,null::uuid from buildai_private.daily where day=day_to_read
 ) as chosen;
$$;
create or replace function public.buildai_file(document_id uuid)
returns text language sql stable security invoker set search_path = '' as $$
 select encode(body,'base64') from buildai_private.documents where id=document_id;
$$;
create or replace function public.buildai_save(expected bigint, payload text, additions jsonb)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
 stamp date := (now() at time zone 'Asia/Kolkata')::date;
 current_version bigint;
begin
 select revision into strict current_version from buildai_private.current_book where singleton for update;
 if expected is distinct from current_version then return false; end if;
 insert into buildai_private.daily(day,revision,body)
 select stamp,revision,body from buildai_private.current_book where revision>0
 on conflict do nothing;
 delete from buildai_private.daily where day < stamp-6;
 insert into buildai_private.documents(id,body)
 select key::uuid,decode(value,'base64') from jsonb_each_text(additions);
 update buildai_private.current_book set revision=revision+1,tag=gen_random_uuid(),body=decode(payload,'base64'),changed_at=now() where singleton;
 return true;
end; $$;
revoke all on function public.buildai_read(date,uuid),public.buildai_file(uuid),public.buildai_save(bigint,text,jsonb) from public,anon,authenticated;
grant execute on function public.buildai_read(date,uuid),public.buildai_file(uuid),public.buildai_save(bigint,text,jsonb) to service_role;
notify pgrst,'reload schema';
commit;

-- A like is a public vote from one real person to another. One per pair.
create table likes (
  from_person uuid not null references people(id) on delete cascade,
  to_person uuid not null references people(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (from_person, to_person),
  check (from_person <> to_person)
);
create index likes_to_idx on likes (to_person, created_at desc);

alter table likes enable row level security;
grant select on likes to anon, authenticated;
grant insert, delete on likes to authenticated;

create policy likes_read on likes for select using (true);
create policy likes_give on likes for insert to authenticated with check (
  exists (select 1 from people p where p.id = from_person and p.user_id = (select auth.uid()))
  and exists (select 1 from people t where t.id = to_person and not t.is_sample)
);
create policy likes_take_back on likes for delete to authenticated using (
  exists (select 1 from people p where p.id = from_person and p.user_id = (select auth.uid()))
);

alter publication supabase_realtime add table likes;

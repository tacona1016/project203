-- Additive, installed DISABLED. No backfill and no existing table/RPC replacement.
begin;
create table public.member_notification_settings (
  singleton boolean primary key default true check(singleton),
  installed_at timestamptz not null default clock_timestamp(),
  activated_at timestamptz,
  presentation_quarters text[] not null default '{}',
  enabled boolean not null default false,
  check(not enabled or activated_at is not null)
);
insert into public.member_notification_settings(singleton) values(true);
create table public.member_notification_events (
  event_type text not null check(event_type in('board_post','board_comment','presentation_comment','poll')),
  source_id bigint not null check(source_id>0),
  recorded_at timestamptz not null default clock_timestamp(),
  published_at timestamptz,
  primary key(event_type,source_id)
);
create table public.member_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.participants(id) on delete cascade,
  event_type text not null,
  source_id bigint not null,
  created_at timestamptz not null default clock_timestamp(),
  read_at timestamptz,
  foreign key(event_type,source_id) references public.member_notification_events(event_type,source_id),
  unique(recipient_id,event_type,source_id)
);
create index member_notifications_unread on public.member_notifications(recipient_id,created_at desc,id desc) where read_at is null;
-- The UNIQUE index also supports per-member content reads; no redundant full-history index.
alter table public.member_notification_settings enable row level security;
alter table public.member_notification_events enable row level security;
alter table public.member_notifications enable row level security;
revoke all on public.member_notification_settings,public.member_notification_events,public.member_notifications from public,anon,authenticated,service_role;
grant select on public.member_notification_settings to service_role;
grant select,insert,update on public.member_notification_events,public.member_notifications to service_role;

create function public.emit_member_notification() returns trigger
language plpgsql security invoker set search_path='' as $$
declare kind text; author uuid; emitted timestamptz; allowed_quarters text[];
begin
  -- Use the activation row visible to this source statement. Installation is NOT activation.
  -- No row-lock clause: SELECT FOR SHARE would require UPDATE privilege on settings.
  select presentation_quarters into allowed_quarters from public.member_notification_settings where singleton and enabled;
  if not found then return new; end if;
  if tg_table_name='polls' then
    kind:='poll'; author:=null;
    if tg_op='INSERT' then
      -- Hidden polls born after activation are eligible for their first publication.
      insert into public.member_notification_events(event_type,source_id) values(kind,new.id) on conflict do nothing;
    end if;
    if new.is_hidden then return new; end if;
    update public.member_notification_events set published_at=clock_timestamp()
      where event_type=kind and source_id=new.id and published_at is null returning published_at into emitted;
    -- Existing pre-activation polls have NO event row, even on unhide.
    if not found then return new; end if;
  else
    if tg_table_name='board_posts' then
      if new.deleted_at is not null then return new; end if;
      kind:='board_post'; author:=new.author_id;
    elsif tg_table_name='board_post_comments' then
      if new.deleted_at is not null or not exists(select 1 from public.board_posts where id=new.post_id and deleted_at is null) then return new; end if;
      kind:='board_comment'; author:=new.author_id;
    else
      -- Registered/published quarters are checked again by the authenticated server on read.
      if new.quarter !~ '^[0-9]{4}-q[1-4]$' or not(new.quarter=any(allowed_quarters)) then return new; end if;
      kind:='presentation_comment'; author:=new.participant_id;
    end if;
    insert into public.member_notification_events(event_type,source_id,published_at) values(kind,new.id,clock_timestamp())
      on conflict do nothing returning published_at into emitted;
    if not found then return new; end if;
  end if;
  insert into public.member_notifications(recipient_id,event_type,source_id,created_at)
    select id,kind,new.id,emitted from public.participants where is_active and id is distinct from author
    on conflict(recipient_id,event_type,source_id) do nothing;
  return new;
end $$;
create trigger notify_board_post after insert on public.board_posts for each row execute function public.emit_member_notification();
create trigger notify_board_comment after insert on public.board_post_comments for each row execute function public.emit_member_notification();
create trigger notify_presentation_comment after insert on public.comments for each row execute function public.emit_member_notification();
create trigger notify_poll after insert or update of is_hidden on public.polls for each row execute function public.emit_member_notification();

-- Return only a live, accessible source, never a copied body/author/ballot/result.
create function public.member_notification_source(p_type text,p_id bigint,p_quarters text[]) returns table(title text,preview text,href text)
language sql stable security invoker set search_path='' as $$
  select case when b.post_type='notice' then '새 공지사항' else '새 게시글' end,left(b.title,160),'/board/'||b.id
    from public.board_posts b where p_type='board_post' and b.id=p_id and b.deleted_at is null
  union all
  select '새 게시판 댓글',left(b.title,160),'/board/'||b.id||'#comment-'||c.id
    from public.board_post_comments c join public.board_posts b on b.id=c.post_id
    where p_type='board_comment' and c.id=p_id and c.deleted_at is null and b.deleted_at is null
  union all
  select '발표자료 새 댓글',c.quarter||' 발표자료','/quarter/'||c.quarter||'#comment-'||c.id
    from public.comments c where p_type='presentation_comment' and c.id=p_id and c.quarter=any(p_quarters)
  union all
  select '새 투표',left(p.title,160),'/polls/'||p.slug from public.polls p
    where p_type='poll' and p.id=p_id and not p.is_hidden and p.slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(p.slug)<=100
$$;

create function public.get_member_notifications(p_actor_id uuid,p_quarters text[]) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare payload jsonb;
begin
  if not exists(select 1 from public.participants where id=p_actor_id and is_active) then raise exception using errcode='P4030',message='Active member required'; end if;
  if not exists(select 1 from public.member_notification_settings where enabled) then return jsonb_build_object('available',false,'unreadCount',0,'items','[]'::jsonb); end if;
  with visible as materialized (
    select n.id,n.event_type as type,n.source_id::text as "sourceId",s.title,s.preview,s.href,n.created_at as "createdAt",n.read_at as "readAt"
    from public.member_notifications n cross join lateral public.member_notification_source(n.event_type,n.source_id,p_quarters) s
    where n.recipient_id=p_actor_id and n.read_at is null
  ) select jsonb_build_object('available',true,'unreadCount',(select count(*) from visible),
    'items',coalesce((select jsonb_agg(to_jsonb(v) order by "createdAt" desc,id desc) from (select * from visible order by "createdAt" desc,id desc limit 20) v),'[]'::jsonb)) into payload;
  return payload;
end $$;

create function public.read_member_notifications(p_actor_id uuid,p_quarters text[],p_notification_id uuid default null,p_type text default null,p_source_ids bigint[] default null) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare target public.member_notifications%rowtype; link text; changed_ids uuid[]; changed integer; eligible_ids bigint[];
begin
  if not exists(select 1 from public.participants where id=p_actor_id and is_active) then raise exception using errcode='P4030',message='Active member required'; end if;
  if not exists(select 1 from public.member_notification_settings where enabled) then raise exception using errcode='55000',message='Notifications disabled'; end if;
  if p_notification_id is not null then
    if p_type is not null or p_source_ids is not null then raise exception using errcode='22023',message='Invalid read'; end if;
    select * into target from public.member_notifications where id=p_notification_id and recipient_id=p_actor_id for update;
    if not found then raise exception using errcode='P4040',message='Notification unavailable'; end if;
    select href into link from public.member_notification_source(target.event_type,target.source_id,p_quarters);
    if link is null then raise exception using errcode='P4040',message='Source unavailable'; end if;
    with updated as (update public.member_notifications set read_at=clock_timestamp() where id=target.id and read_at is null returning id)
      select coalesce(array_agg(id),'{}'::uuid[]),count(*) into changed_ids,changed from updated;
  else
    if p_type is null or p_type not in('board_post','board_comment','presentation_comment','poll') or cardinality(p_source_ids) not between 1 and 50 or p_source_ids is null
      or exists(select 1 from unnest(p_source_ids) i where i is null or i<=0) then raise exception using errcode='22023',message='Invalid sources'; end if;
    -- A source deleted in another tab must not block other actually visible rows in the batch.
    select coalesce(array_agg(distinct i),'{}'::bigint[]) into eligible_ids from unnest(p_source_ids) i
      where exists(select 1 from public.member_notification_source(p_type,i,p_quarters));
    if cardinality(eligible_ids)=0 then raise exception using errcode='P4040',message='Source unavailable'; end if;
    with updated as (update public.member_notifications set read_at=clock_timestamp()
      where recipient_id=p_actor_id and event_type=p_type and source_id=any(eligible_ids) and read_at is null returning id)
      select coalesce(array_agg(id),'{}'::uuid[]),count(*) into changed_ids,changed from updated;
  end if;
  return jsonb_build_object('href',link,'readIds',changed_ids,'changed',changed,'acceptedSourceIds',array(select i::text from unnest(eligible_ids) i));
end $$;

create function public.locate_notification_comment(p_type text,p_id bigint,p_quarters text[]) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare b public.board_post_comments%rowtype; c public.comments%rowtype; position bigint;
begin
  if p_type='board_comment' then
    select * into b from public.board_post_comments where id=p_id and deleted_at is null;
    if not found or not exists(select 1 from public.board_posts where id=b.post_id and deleted_at is null) then return null; end if;
    select count(*) into position from public.board_post_comments where post_id=b.post_id and deleted_at is null and (created_at,id)<(b.created_at,b.id);
    return jsonb_build_object('postId',b.post_id::text,'page',position/30+1);
  elsif p_type='presentation_comment' then
    select * into c from public.comments where id=p_id and quarter=any(p_quarters);
    if not found then return null; end if;
    select count(*) into position from public.comments where quarter=c.quarter and (created_at,id)>(c.created_at,c.id);
    return jsonb_build_object('quarter',c.quarter,'offset',position/20*20);
  end if;
  raise exception using errcode='22023',message='Invalid comment type';
end $$;

revoke all on function public.emit_member_notification(),public.member_notification_source(text,bigint,text[]),public.get_member_notifications(uuid,text[]),public.read_member_notifications(uuid,text[],uuid,text,bigint[]),public.locate_notification_comment(text,bigint,text[]) from public,anon,authenticated;
grant execute on function public.emit_member_notification(),public.member_notification_source(text,bigint,text[]),public.get_member_notifications(uuid,text[]),public.read_member_notifications(uuid,text[],uuid,text,bigint[]),public.locate_notification_comment(text,bigint,text[]) to service_role;
-- Activation is a separate operator-only step, AFTER deploying and verifying the app.
-- UPDATE public.member_notification_settings SET enabled=true,activated_at=coalesce(activated_at,clock_timestamp()),presentation_quarters=ARRAY['2026-q4'] WHERE singleton;
notify pgrst,'reload schema';
commit;

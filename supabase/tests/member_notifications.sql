-- This body requires the isolated pg_temp source tables from scripts/notification-test-sql.mjs.
-- No production rows, identity sequences, persistent functions or migrations are touched.
do $$ begin
  assert to_regclass('pg_temp.member_notifications') is not null,'TEMP test installation required';
end $$;
insert into pg_temp.participants values
 ('00000000-0000-4000-8000-000000000001',true,'Synthetic A'),
 ('00000000-0000-4000-8000-000000000002',true,'Synthetic B'),
 ('00000000-0000-4000-8000-000000000003',false,'Synthetic inactive');
insert into pg_temp.board_posts(id,author_id,title,post_type) values(100,'00000000-0000-4000-8000-000000000001','Before activation','general');
insert into pg_temp.polls(id,title,slug,is_hidden) values(200,'Old hidden poll','old-poll',true);
do $$ begin assert (select count(*) from pg_temp.member_notifications)=0,'Installation must not activate/backfill'; end $$;
update pg_temp.member_notification_settings set activated_at=clock_timestamp(),enabled=true,presentation_quarters=array['2026-q4'];
insert into pg_temp.board_posts(id,author_id,title,post_type) values
 (101,'00000000-0000-4000-8000-000000000001','New post','general'),
 (102,'00000000-0000-4000-8000-000000000002','New notice','notice');
insert into pg_temp.board_post_comments(id,post_id,author_id,content) values(301,101,'00000000-0000-4000-8000-000000000001','Own post comment'),(302,101,'00000000-0000-4000-8000-000000000002','Other comment');
insert into pg_temp.comments(id,quarter,participant_id,content) values
 (401,'2026-q4','00000000-0000-4000-8000-000000000001','Published'),
 (402,'2026-q3','00000000-0000-4000-8000-000000000001','Unpublished');
insert into pg_temp.polls(id,title,slug,is_hidden) values(201,'New hidden','new-hidden',true),(202,'New public','new-public',false);
do $$ begin
 assert (select count(*) from pg_temp.member_notifications where event_type='board_post')=2,'Post/notice recipients';
 assert not exists(select 1 from pg_temp.member_notifications where source_id=101 and recipient_id='00000000-0000-4000-8000-000000000001'),'Self excluded';
 assert (select count(*) from pg_temp.member_notifications where event_type='board_comment')=2,'All comments, not only own posts';
 assert (select count(*) from pg_temp.member_notifications where event_type='presentation_comment')=1,'Published quarter only';
 assert not exists(select 1 from pg_temp.member_notifications where recipient_id='00000000-0000-4000-8000-000000000003'),'Inactive excluded';
 assert not exists(select 1 from pg_temp.member_notifications where event_type='poll' and source_id=201),'Hidden pending';
 assert (select count(*) from pg_temp.member_notifications where event_type='poll' and source_id=202)=2,'Public poll all active members';
end $$;
update pg_temp.polls set is_hidden=false where id in(200,201);
update pg_temp.polls set is_hidden=true where id=201;
update pg_temp.polls set is_hidden=false where id=201;
update pg_temp.polls set title='Edited' where id=202;
update pg_temp.board_posts set title='Edited' where id=101;
update pg_temp.board_post_comments set content='Edited' where id=301;
do $$ begin
 assert (select count(*) from pg_temp.member_notifications where event_type='poll' and source_id=201)=2,'First unhide once';
 assert not exists(select 1 from pg_temp.member_notifications where event_type='poll' and source_id=200),'Old unhide never backfilled';
 assert (select count(*) from pg_temp.member_notifications where event_type='board_post')=2,'Post edit no notification';
 assert (select count(*) from pg_temp.member_notifications where event_type='board_comment')=2,'Comment edit no notification';
end $$;
insert into pg_temp.participants values('00000000-0000-4000-8000-000000000004',true,'New member');
insert into pg_temp.board_posts(id,author_id,title,post_type) values(103,'00000000-0000-4000-8000-000000000001','After new member','general');
do $$ declare result jsonb; n uuid; original_read timestamptz; other_count bigint; begin
 assert (select count(*) from pg_temp.member_notifications where recipient_id='00000000-0000-4000-8000-000000000004')=1,'New member next-event only';
 result:=pg_temp.get_member_notifications('00000000-0000-4000-8000-000000000002',array['2026-q4']);
 assert jsonb_array_length(result->'items')=(result->>'unreadCount')::int,'Eligible count/list';
 assert result::text not like '%participant_id%' and result::text not like '%recipient_id%' and result::text not like '%Own post comment%','Minimal payload';
 select id into n from pg_temp.member_notifications where recipient_id='00000000-0000-4000-8000-000000000002' and event_type='board_post' and source_id=101;
 select count(*) into other_count from pg_temp.member_notifications where recipient_id='00000000-0000-4000-8000-000000000001' and read_at is null;
 begin perform pg_temp.read_member_notifications('00000000-0000-4000-8000-000000000001',array['2026-q4'],n); assert false,'Cross-member read accepted'; exception when sqlstate 'P4040' then null; end;
 result:=pg_temp.read_member_notifications('00000000-0000-4000-8000-000000000002',array['2026-q4'],n);
 assert result->>'href'='/board/101' and (result->>'changed')::int=1,'Click ACK link';
 select read_at into original_read from pg_temp.member_notifications where id=n;
 result:=pg_temp.read_member_notifications('00000000-0000-4000-8000-000000000002',array['2026-q4'],n);
 assert (result->>'changed')::int=0 and original_read=(select read_at from pg_temp.member_notifications where id=n),'Idempotent immutable read_at';
 assert other_count=(select count(*) from pg_temp.member_notifications where recipient_id='00000000-0000-4000-8000-000000000001' and read_at is null),'Other member unchanged';
 result:=pg_temp.read_member_notifications('00000000-0000-4000-8000-000000000002',array['2026-q4'],null,'board_comment',array[301,301]::bigint[]);
 assert (result->>'changed')::int=1,'Content read deduplicated';
 begin perform pg_temp.get_member_notifications('00000000-0000-4000-8000-000000000003',array['2026-q4']); assert false,'Inactive accepted'; exception when sqlstate 'P4030' then null; end;
 begin perform pg_temp.read_member_notifications('00000000-0000-4000-8000-000000000002',array['2026-q4'],null,'poll',array[999]::bigint[]); assert false,'Unknown source accepted'; exception when sqlstate 'P4040' then null; end;
end $$;
update pg_temp.polls set is_hidden=true where id=202;
update pg_temp.board_post_comments set deleted_at=clock_timestamp() where id=302;
update pg_temp.board_posts set deleted_at=clock_timestamp() where id=103;
do $$ declare result jsonb; begin
 assert not exists(select 1 from pg_temp.member_notification_source('poll',202,array['2026-q4'])),'Hidden source inaccessible';
 assert not exists(select 1 from pg_temp.member_notification_source('board_comment',302,array['2026-q4'])),'Deleted comment inaccessible';
 assert not exists(select 1 from pg_temp.member_notification_source('board_post',103,array['2026-q4'])),'Deleted post inaccessible';
 assert not exists(select 1 from pg_temp.member_notification_source('presentation_comment',401,array['2026-q3'])),'Unpublished source inaccessible';
 result:=pg_temp.read_member_notifications('00000000-0000-4000-8000-000000000002',array['2026-q4'],null,'board_post',array[101,103]::bigint[]);
 assert result->'acceptedSourceIds'='["101"]'::jsonb,'Deleted source must not block accessible batch entries';
 result:=pg_temp.get_member_notifications('00000000-0000-4000-8000-000000000001',array['2026-q4']);
 assert not exists(select 1 from jsonb_array_elements(result->'items') i where i->>'href'='/polls/new-public'),'Hidden title not returned';
end $$;
-- Real triggers, SQL page location beyond initial page, equal timestamps ordered by ID.
insert into pg_temp.board_post_comments(id,post_id,author_id,content,created_at)
 select 500+i,101,'00000000-0000-4000-8000-000000000001','Synthetic pagination','2030-01-01' from generate_series(1,40) i;
insert into pg_temp.comments(id,quarter,participant_id,content,created_at)
 select 600+i,'2026-q4','00000000-0000-4000-8000-000000000001','Synthetic pagination','2030-01-01' from generate_series(1,25) i;
do $$ declare result jsonb; begin
 result:=pg_temp.locate_notification_comment('board_comment',540,array['2026-q4']); assert (result->>'page')::int=2,'Board page beyond first';
 result:=pg_temp.locate_notification_comment('presentation_comment',601,array['2026-q4']); assert (result->>'offset')::int=20,'Presentation offset beyond first';
 result:=pg_temp.get_member_notifications('00000000-0000-4000-8000-000000000002',array['2026-q4']);
 assert jsonb_array_length(result->'items')=20 and (result->>'unreadCount')::int>20,'Limit20, full unread count';
end $$;
-- A failing notification INSERT rolls back BOTH the source and its event in the same subtransaction.
do $$ begin
 begin
  alter table pg_temp.member_notifications add constraint synthetic_failure check(source_id<>9999);
  insert into pg_temp.board_posts(id,author_id,title,post_type) values(9999,'00000000-0000-4000-8000-000000000001','Must roll back','general');
  assert false,'Notification failure ignored';
 exception when check_violation then null; end;
 assert not exists(select 1 from pg_temp.board_posts where id=9999),'Source partially committed';
 assert not exists(select 1 from pg_temp.member_notification_events where source_id=9999),'Event partially committed';
 assert not has_table_privilege('anon','pg_temp.member_notifications','SELECT'),'Anon table access';
 assert not has_table_privilege('service_role','pg_temp.member_notification_settings','UPDATE'),'App must not activate itself';
 assert not has_table_privilege('service_role','pg_temp.member_notifications','DELETE'),'App must preserve read history';
 assert not has_function_privilege('authenticated','pg_temp.get_member_notifications(uuid,text[])','EXECUTE'),'Browser RPC access';
end $$;
-- Execute the actual Trigger with the app's restricted role, not only the owner.
do $$ begin execute format('grant usage on schema %I to service_role',pg_my_temp_schema()::regnamespace::text); end $$;
grant select,insert,update,delete on pg_temp.participants,pg_temp.board_posts,pg_temp.board_post_comments,pg_temp.comments,pg_temp.polls to service_role;
set local role service_role;
insert into pg_temp.board_posts(id,author_id,title,post_type) values(8888,'00000000-0000-4000-8000-000000000001','Restricted role trigger','general');
select pg_temp.get_member_notifications('00000000-0000-4000-8000-000000000002',array['2026-q4'])->>'available' as restricted_role_available;
select pg_temp.read_member_notifications('00000000-0000-4000-8000-000000000002',array['2026-q4'],null,'board_post',array[8888]::bigint[])->>'changed' as restricted_role_read;
reset role;
do $$ begin assert exists(select 1 from pg_temp.member_notifications where source_id=8888 and recipient_id='00000000-0000-4000-8000-000000000002' and read_at is not null),'Restricted server role must emit and acknowledge'; end $$;
select 'PASS: real PostgreSQL TEMP isolation, triggers, atomicity, visibility, per-member reads, pagination, disabled/no-backfill and grants' as notification_test;

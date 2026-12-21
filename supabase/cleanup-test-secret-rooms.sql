-- Inspect the legacy rooms and their child records before deleting.
select
  r.id,
  r.created_at,
  (select count(*) from public.secret_room_stories s where s.room_id = r.id) as story_count,
  (select count(*) from public.secret_room_photos p where p.room_id = r.id) as photo_count,
  (select count(*) from public.secret_room_videos v where v.room_id = r.id) as video_count
from public.secret_rooms r
where r.room_name is null
order by r.created_at;

-- Run only if the preview above shows exactly the three test rooms to remove.
-- Child table rows are removed by their ON DELETE CASCADE constraints.
do $$
declare
  legacy_room_count integer;
begin
  select count(*) into legacy_room_count
  from public.secret_rooms
  where room_name is null;

  if legacy_room_count <> 3 then
    raise exception 'Expected exactly 3 legacy test rooms, found %. Nothing was deleted.', legacy_room_count;
  end if;

  delete from public.secret_rooms
  where room_name is null;

  alter table public.secret_rooms
    alter column room_name set not null;
end;
$$;

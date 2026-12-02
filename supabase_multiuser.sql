-- 여러 사용자 지원 (1단계): 로그인한 사람마다 자기 계산 기록과 원시 파일만 보이게 한다.
-- Supabase 대시보드 > SQL Editor 에 붙여넣고 Run 하세요. 여러 번 실행해도 결과가 같습니다.
-- 먼저 supabase_setup.sql 이 실행되어 있어야 합니다 (reff_calcs 테이블).
-- 기존 기록은 지우지 않습니다. 주인이 없는(user_id 비어 있는) 기록은 이 SQL 뒤에는 아무에게도 보이지 않으며,
-- supabase_claim_old_rows.sql 로 관리자 계정에 옮길 수 있습니다.

-- 1. 기록에 주인(user_id), 엔진 버전, 함께 저장한 파일 목록 열 추가
alter table public.reff_calcs
  add column if not exists user_id uuid references auth.users (id) on delete cascade default auth.uid(),
  add column if not exists engine text,
  add column if not exists raw_files jsonb;

alter table public.reff_calcs drop constraint if exists reff_calcs_raw_files_small;
alter table public.reff_calcs add constraint reff_calcs_raw_files_small
  check (raw_files is null or pg_column_size(raw_files) < 2000);

create index if not exists reff_calcs_user_created_idx on public.reff_calcs (user_id, created_at desc);

-- 2. 누구나 읽고 쓰던 규칙을 없애고, 로그인한 본인 기록만 읽기·저장·삭제
drop policy if exists "anyone can read" on public.reff_calcs;
drop policy if exists "anyone can insert" on public.reff_calcs;
revoke all on public.reff_calcs from anon;
grant select, insert, delete on public.reff_calcs to authenticated;

drop policy if exists "own rows: read" on public.reff_calcs;
create policy "own rows: read" on public.reff_calcs
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "own rows: insert" on public.reff_calcs;
create policy "own rows: insert" on public.reff_calcs
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "own rows: delete" on public.reff_calcs;
create policy "own rows: delete" on public.reff_calcs
  for delete to authenticated using (user_id = (select auth.uid()));

-- 3. 원시 파일 저장소: 비공개 버킷 raw-data, 파일 하나 5 MB까지, 경로는 <user_id>/<파일>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('raw-data', 'raw-data', false, 5242880,
        array['text/csv', 'text/plain', 'application/vnd.ms-excel',
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "raw-data: own read" on storage.objects;
create policy "raw-data: own read" on storage.objects
  for select to authenticated
  using (bucket_id = 'raw-data' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "raw-data: own upload" on storage.objects;
create policy "raw-data: own upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'raw-data' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "raw-data: own delete" on storage.objects;
create policy "raw-data: own delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'raw-data' and (storage.foldername(name))[1] = (select auth.uid())::text);

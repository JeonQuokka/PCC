-- Pockels r_eff 계산 기록 테이블
-- Supabase 대시보드 > SQL Editor 에 붙여넣고 Run 하세요. (한 번만)
-- 로그인 없이 누구나 기록을 저장하고 볼 수 있습니다. 수정·삭제는 막아 둡니다.

create table if not exists public.reff_calcs (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  material   text,
  form       text,
  model      text,
  r_eff      double precision,
  u          double precision,
  r_vg       double precision,
  u_vg       double precision,
  grade      text,
  inputs     jsonb not null,
  -- 장난성 대용량 입력 방지
  constraint reff_calcs_inputs_small check (pg_column_size(inputs) < 4000)
);

alter table public.reff_calcs enable row level security;

grant select, insert on public.reff_calcs to anon, authenticated;

drop policy if exists "anyone can read" on public.reff_calcs;
create policy "anyone can read" on public.reff_calcs
  for select to anon, authenticated using (true);

drop policy if exists "anyone can insert" on public.reff_calcs;
create policy "anyone can insert" on public.reff_calcs
  for insert to anon, authenticated with check (true);

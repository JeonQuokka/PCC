-- (선택) 로그인 도입 전에 저장된 주인 없는 기록을 한 계정으로 옮긴다.
-- 1) 새 사이트에서 그 이메일로 한 번 로그인해 계정을 만든 뒤
-- 2) 아래 이메일을 바꿔서 SQL Editor 에서 Run 하세요.
update public.reff_calcs
set user_id = (select id from auth.users where email = '여기에_이메일@example.com')
where user_id is null
  and exists (select 1 from auth.users where email = '여기에_이메일@example.com');

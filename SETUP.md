# 여러 사용자 지원 설정 안내 (1단계)

이 브랜치를 병합하기 **전에** 아래 1~3을 Supabase 대시보드에서 한 번 해 주세요.
순서가 바뀌면(병합 먼저) 로그인 전까지 기록 저장이 실패할 수 있습니다. 계산 자체는 영향이 없습니다.

## 1. 데이터베이스 규칙 적용 (SQL 한 번 실행)

1. Supabase 대시보드 → 프로젝트 선택 → 왼쪽 **SQL Editor** → **New query**
2. 이 저장소의 `supabase_multiuser.sql` 내용을 전부 붙여넣고 **Run**
3. "Success. No rows returned" 가 나오면 끝입니다. 여러 번 실행해도 결과가 같습니다.

이 SQL이 하는 일
- 기록 표(`reff_calcs`)에 주인(`user_id`), 엔진 버전(`engine`), 함께 저장한 파일 목록(`raw_files`) 열을 더합니다.
- 누구나 읽고 쓰던 규칙을 지우고, **로그인한 본인의 기록만** 읽기·저장·삭제할 수 있게 합니다 (RLS).
- 비공개 파일 저장소 `raw-data`(파일 하나 5 MB까지, csv·txt·xls·xlsx)를 만들고, 각자 자기 폴더(`<user_id>/`)만 쓰게 합니다.
- 기존 기록은 지우지 않습니다. 다만 주인이 없어서 아무에게도 보이지 않게 됩니다 → 4번 참고.

## 2. 로그인 주소 설정

**Authentication → URL Configuration**
- **Site URL**: `https://pcc-phi-inky.vercel.app`
- **Redirect URLs** 에 추가:
  - `https://pcc-phi-inky.vercel.app/**`
  - (병합 전에 미리보기 주소에서 시험하려면) `https://*-jeonquokka.vercel.app/**` 처럼 Vercel 미리보기 주소

이 목록에 없는 주소에서 로그인 링크를 누르면 Site URL로 돌아갑니다.

## 3. 이메일 로그인 켜기

**Authentication → Sign In / Providers → Email**
- Email provider: **켜짐** (보통 기본값)
- **Allow new users to sign up**: 켜짐 (아무나 가입 가능. 끄면 대시보드에서 초대한 사람만 로그인)

참고: Supabase 기본 메일 발송은 **시간당 몇 통**으로 제한됩니다. 연구실 몇 명이 쓰는 정도는 괜찮지만,
사용자가 많아지면 **Authentication → Emails → SMTP Settings** 에서 학교·Gmail 등 자체 SMTP를 연결하세요.
메일 문구(제목·본문)는 **Authentication → Emails → Templates → Magic Link** 에서 한국어로 바꿀 수 있습니다.

## 4. (선택) 예전 기록을 내 계정으로 옮기기

1. 새 사이트에서 내 이메일로 한 번 로그인합니다 (계정이 만들어짐).
2. `supabase_claim_old_rows.sql` 의 `여기에_이메일@example.com` 을 내 이메일로 바꿔 SQL Editor에서 Run.
3. 로그인 전에 저장된 기록이 "내 계산 기록"에 보입니다.

## 5. 병합 후 확인 (2분)

1. 사이트 오른쪽 위 **로그인** → 이메일 입력 → 메일의 링크 누르기 → 오른쪽 위에 내 이메일이 보이면 성공
2. 계산 한 번 → 아래 "내 계산 기록"에 한 줄 생김
3. 다른 이메일(또는 시크릿 창)로 로그인 → 위 기록이 **보이지 않아야** 정상
4. "원시 파일도 함께 저장"을 켜고 파일을 올려 계산 → 기록 줄의 파일 버튼으로 내려받기 확인

## 바뀐 파일

| 파일 | 내용 |
|---|---|
| `index.html` | 메인 홈 (새 디자인) |
| `principle.html` | 측정 원리 페이지 |
| `calc.html` | r_eff 계산 + 원시 데이터 업로드 + 내 계산 기록. 계산 코드(`<script id="calc">`)는 기존과 동일 |
| `fit.js` | 원시 파일 피팅 (engine_v31의 fit_sweep·fit_analyzer·정규화 이식) |
| `auth.js` | 이메일 링크 로그인, 오른쪽 위 계정 표시 |
| `history.js` | 내 기록 불러오기·저장·삭제·파일 내려받기 |
| `supabase_multiuser.sql` | 1번에서 실행할 SQL |
| `supabase_claim_old_rows.sql` | 4번에서 실행할 SQL |

페이지에는 공개(publishable) 키만 들어 있습니다. `service_role`(secret) 키는 페이지나 저장소에 절대 넣지 마세요.

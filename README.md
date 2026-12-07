# Pockels r_eff 계산 사이트

Sénarmont 광학계(He-Ne 632.8 nm, Lock-in 증폭기)로 잰 원시 데이터와 시료·전극 조건으로 전기광학(Pockels) 계수 r_eff와 불확도를 계산하는 웹사이트입니다.

- 사이트: https://pcc-phi-inky.vercel.app
- 처음 쓰는 분: [시작하기](https://pcc-phi-inky.vercel.app/start.html) (합성 예시 파일과 기대 출력)
- 주의사항: [AI 사용과 출처, 권한·개인정보, 실패 복구](https://pcc-phi-inky.vercel.app/notes.html)
- 버전: v1.1 (2026-12-08)

## 무엇을 하나

1. 전압 sweep CSV를 올리면 기울기(slope ± se)를 피팅합니다. `R_EO_signed_Vrms` 열이 있으면 그 열을, 없으면 X·Y를 위상 방향으로 투영한 신호를 씁니다.
2. 검광자 sweep을 올리고 작동각 θ₀를 넣으면 |dV/dθ|θ₀와 오차를 구합니다.
3. 시료(재료, 형태, λ, n, d)와 전극(종류, 간격 g [mm], 도선 크기) 값을 더해 r_eff, V/g 기준값, 불확도 기여도를 계산합니다.
4. 값이 비거나 조건이 맞지 않으면 결과 대신 멈춘 이유(S1~S4)를 보여 줍니다.
5. 로그인(이메일 링크)하면 계산 기록과 원시 파일(선택)을 본인만 볼 수 있게 저장합니다.

## 파일 구성

| 파일 | 역할 |
|---|---|
| `index.html` | 홈 |
| `start.html` | 시작하기: 사용법, 입력 슬롯과 사용 조건, 합성 예시와 기대 출력 |
| `principle.html` | 측정 원리 (쉬운 설명과 수식) |
| `calc.html` | 계산 페이지. `<script id="calc">`가 계산 식 (engine.py v3.1을 옮김) |
| `notes.html` | 주의사항: AI 사용·출처, 가정값, 권한·개인정보, 실패 복구 |
| `fit.js` | 원시 데이터 피팅 (engine.py fit_sweep·fit_analyzer를 옮김) |
| `auth.js`, `history.js` | 로그인과 계산 기록 (Supabase) |
| `examples/` | 합성 예시 CSV와 생성 스크립트 `make_examples.py` (실측 아님) |
| `tests/` | 회귀 시험과 예시 기대 출력 시험 |
| `SETUP.md`, `supabase_*.sql` | 관리자용 Supabase 설정 |

## 예시와 기대 출력

| 예시 | 파일 | 기대 출력 |
|---|---|---|
| A 정상 | `example_A_voltage_sweep.csv`, `example_A_analyzer_sweep.csv`, θ₀ = 110° | r_eff 11.69 ± 0.86 pm/V, 불확도 기여 1위 전극 치수(가정값) 77% |
| B 도선 겹침 | 예시 A에서 g = 0.2 mm | S1: 두 도선이 겹침 |
| C 전압 고정 | `example_C_constant_voltage.csv` | S1: 피팅 불가 — 전압 변화 없음 |

시료 조건(공통): LN 벌크, λ 632.8 nm, n 2.286 ± 0.002, d 0.5 mm (2%), 구리선, g 4 mm(선 중심 간), 선 지름 0.25 mm.

## 로컬에서 실행과 시험

```bash
python3 -m http.server 8765      # 브라우저에서 http://localhost:8765
node tests/regression.js         # 중간 프로젝트 기준값 6건 (LNO 5.244, BTO 545.774 등)
node tests/examples_check.js     # 시작하기 페이지의 기대 출력 10건
python3 examples/make_examples.py examples   # 예시 파일 다시 만들기 (시드 고정, 같은 파일)
```

계산 식이나 피팅을 고치면 두 시험을 모두 돌려 통과를 확인한 뒤 PR을 엽니다. 배포는 `main` 병합 시 Vercel이 자동으로 합니다.

## 바뀐 점

- v1.1 (2026-12-08): 외부 사용자 3명 피드백과 중간 평가 피드백 반영. 남은 입력 안내, 업로드 안내 문구 수정, θ₀ 설명, 입력 자동 저장·지우기, g 단위 mm(예전 기록 자동 변환), 불확도 기여도, 도선 겹침 검사, 전압 변화 없음·NaN·inf 검사, 원리 페이지 쉬운 설명과 수식 숨기기, 시작하기·주의사항 페이지, 로그인 오류 한국어 안내.
- v1.0 (2026-12-02): 로그인, 본인 기록, 원시 파일 저장, 새 디자인.

## AI 사용

코드와 문구는 Claude(Anthropic)로 만들었고, 제작자가 기준 사례 대조와 미리보기 확인 후 반영했습니다. 자세한 내용은 `notes.html`에 있습니다. 저장소는 공개이므로 실측 데이터는 넣지 않습니다.

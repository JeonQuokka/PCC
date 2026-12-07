// 회귀 시험: calc.html의 script#calc를 꺼내 실행. 사용: node tests/regression.js (저장소 루트에서)
const fs = require('fs');
const html = fs.readFileSync(require('path').join(__dirname, '..', 'calc.html'), 'utf8');
const src = html.match(/<script id="calc">([\s\S]*?)<\/script>/)[1];
const m = {exports: {}}; new Function('module', src)(m); const {compute} = m.exports;
const gs = 10  // v1.1부터 g 입력은 mm (기준값은 cm 시절 기록이라 ×10);
const LNO = {material: 'LN', form: 'bulk', angle: '', lam: '632.8', n: '2.286', dn: '0.002', d: '0.5', dUnit: '1e-3', dRel: '2',
  model: 'wire', g: String(0.4 * gs), gDef: 'center', size: '0.25', sizeDef: 'diameter', kappa: '', dkappa: '',
  slope: '1.39814e-4', se: '1.2e-7', dvdth: '6.2315', dvRel: '1'};
const BTO = {material: 'BTO', form: 'film', angle: '45', lam: '632.8', n: '2.4', dn: '0.02', d: '346', dUnit: '1e-9', dRel: '5',
  model: 'Vg', g: String(0.922 * gs), gDef: '', size: '', sizeDef: '', kappa: '', dkappa: '',
  slope: '2.1176e-6', se: '5.1e-9', dvdth: '3.013', dvRel: '2.3'};
const cases = [
  ['LNO 벌크 T1-C 구리선', LNO, 5.244, 0.389],
  ['BTO 45° V/g', BTO, 545.774, 42.835],
  ['BTO 45° coplanar', {...BTO, model: 'coplanar'}, 852.771, 183.216],
  ['BTO 90° V/g', {...BTO, angle: '90'}, 1091.547, 85.669],
  ['LNO 반지름 정의', {...LNO, sizeDef: 'radius'}, 4.196, null],
  ['LNO 빈 간격 정의', {...LNO, gDef: 'gap'}, 5.670, null]];
let ok = true;
for (const [name, inp, r0, u0] of cases) {
  const r = compute(inp);
  const pass = r.ok && Math.abs(r.r / r0 - 1) < 1e-3 && (u0 === null || Math.abs(r.u / u0 - 1) < 1e-3);
  ok = ok && pass;
  console.log(`| ${name} | ${r.ok ? r.r.toFixed(3) + ' ± ' + r.u.toFixed(3) : r.notes} | 기준 ${r0}${u0 ? ' ± ' + u0 : ''} | ${pass ? '통과' : '실패'} |`);
}
console.log(ok ? '회귀 전체 통과' : '회귀 실패'); process.exit(ok ? 0 : 1);

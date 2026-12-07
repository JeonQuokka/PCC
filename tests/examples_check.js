// 시작하기 페이지의 기대 출력이 지금 코드와 같은지 확인. 사용: node tests/examples_check.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const F = require(path.join(root, 'fit.js'));
const m = {exports: {}};
new Function('module', fs.readFileSync(path.join(root, 'calc.html'), 'utf8').match(/<script id="calc">([\s\S]*?)<\/script>/)[1])(m);
const {compute} = m.exports, E = f => F.parseCSV(fs.readFileSync(path.join(root, 'examples', f), 'utf8'));
const checks = [];
const ok = (name, cond, got) => { checks.push(cond); console.log(`| ${name} | ${got} | ${cond ? '통과' : '실패'} |`); };
const fsw = F.fitSweep(F.loadSweep(E('example_A_voltage_sweep.csv'))), f = fsw.mat;
ok('A 전압 sweep slope', Number(f.slope.toPrecision(8)) === 0.00014000172, f.slope.toPrecision(8));
const s = F.identify(E('example_A_analyzer_sweep.csv'), 'csv', 'example_A_analyzer_sweep.csv').ana.fit, nm = F.normFromSine(s, 110);
ok('A θ₀=110 dV/dθ', Number(nm.dvdth.toPrecision(8)) === 2.8003448, nm.dvdth.toPrecision(8));
const inp = {material: 'LN', form: 'bulk', angle: '', lam: '632.8', n: '2.286', dn: '0.002', d: '0.5', dUnit: '1e-3', dRel: '2',
  model: 'wire', g: '4', gDef: 'center', size: '0.25', sizeDef: 'diameter', kappa: '', dkappa: '',
  slope: String(Number(f.slope.toPrecision(8))), se: String(Number(f.se.toPrecision(6))),
  dvdth: String(Number(nm.dvdth.toPrecision(8))), dvRel: String(Number((nm.rel * 100).toPrecision(5)))};
const r = compute(inp);
ok('A r_eff', r.ok && r.r.toFixed(2) === '11.69' && r.u.toFixed(2) === '0.86', `${r.r.toFixed(2)} ± ${r.u.toFixed(2)}`);
ok('A 불확도 기여 제곱합 = 전체', Math.abs(r.budget.total - r.u / r.r) < 1e-12, r.budget.total.toPrecision(6));
const top = [...r.budget.terms].sort((a, b) => b.share - a.share)[0];
ok('A 기여 1위', top.key === 'ev0' && Math.round(top.share * 100) === 77, `${top.name} ${(top.share * 100).toFixed(1)}%`);
const rb = compute({...inp, g: '0.2'});
ok('B 겹침 → S1', !rb.ok && /겹침/.test(rb.notes[0]), rb.notes[0].slice(0, 30));
const rb2 = compute({...inp, g: '0.25'});
ok('B2 맞닿음 → S1', !rb2.ok && /맞닿음/.test(rb2.notes[0]), rb2.notes[0].slice(0, 30));
let msg = ''; try { F.fitSweep(F.loadSweep(E('example_C_constant_voltage.csv'))); } catch (e) { msg = e.message; }
ok('C 전압 변화 없음 → S1', /전압 변화 없음/.test(msg), msg.slice(0, 30));
const allNaN = [['V', 'X', 'Y'], ...Array.from({length: 10}, (_, i) => [String(i + 1), 'inf', 'NaN'])];
try { F.fitSweep(F.loadSweep(allNaN)); msg = ''; } catch (e) { msg = e.message; }
ok('전부 inf·NaN → S1', /inf 10행|빈 값·NaN 0행, inf 10행/.test(msg), msg.slice(0, 50));
const oneInf = [['V', 'X', 'Y'], ...Array.from({length: 10}, (_, i) => [String(i + 1), String(1e-6 * (i + 1)), String(1e-7 * (i + 1))])]; oneInf[4][1] = 'inf';
const d1 = F.loadSweep(oneInf), fl = F.checkSweep(d1);
ok('inf 1행 제외·표시', d1.nInf === 1 && fl.some(t => /inf 1개/.test(t)), fl.join(' / '));
const all = checks.every(Boolean); console.log(all ? '예시 전체 통과' : '예시 실패'); process.exit(all ? 0 : 1);

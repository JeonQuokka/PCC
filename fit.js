// 원시 데이터 피팅: engine.py load_sweep·check_sweep·fit_sweep·fit_analyzer·normalization,
// engine_v31.py identify_file의 판정 규칙을 브라우저용으로 옮김 (식 변경 없음).
(function (root) {
  const COLMAP = {Voltage_Vrms: 'V', X_raw_Vrms: 'X', Y_raw_Vrms: 'Y', X_std_V: 'Xstd', Y_std_V: 'Ystd',
    R_raw_Vrms: 'R', Vdc_V: 'Vdc', Vdc: 'Vdc', V: 'V', X: 'X', Y: 'Y'};

  function num(c) {
    if (c === null || c === undefined) return NaN;
    if (typeof c === 'number') return c;
    const t = String(c).trim();
    if (t === '' || /^nan$/i.test(t)) return NaN;
    const v = Number(t);
    return isFinite(v) ? v : NaN;
  }

  function parseCSV(text) {
    const rows = [];
    for (const line of text.replace(/^﻿/, '').split(/\r?\n/)) {
      if (line.trim() === '') continue;
      const cells = []; let cur = '', q = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
        else if (ch === '"') q = true; else if (ch === ',') { cells.push(cur); cur = ''; } else cur += ch;
      }
      cells.push(cur); rows.push(cells);
    }
    return rows;
  }

  // ---------- 전압 sweep ----------
  function sweepColumns(rows) {
    if (!rows.length) return null;
    const head = rows[0].map(h => String(h).trim()), idx = {};
    head.forEach((h, i) => { if (h in COLMAP && !(COLMAP[h] in idx)) idx[COLMAP[h]] = i; });
    return ['V', 'X', 'Y'].every(k => k in idx) ? {head, idx} : null;
  }

  function loadSweep(rows) {
    const cols = sweepColumns(rows);
    if (!cols) {
      const have = rows.length ? rows[0].join(', ') : '(빈 파일)';
      throw new Error('S1: 열 없음 [V, X, Y] (있는 열: ' + have + ')');
    }
    const {idx, head} = cols, recs = []; let n0 = 0, nInf = 0, nNaN = 0;
    const isInf = c => c !== null && c !== undefined && (typeof c === 'number' ? !isFinite(c) && !isNaN(c) : /^[+-]?inf(inity)?$/i.test(String(c).trim()));
    for (const r of rows.slice(1)) {
      n0++;
      const o = {}; for (const k in idx) o[k] = num(r[idx[k]]);
      if (isNaN(o.V) || isNaN(o.X) || isNaN(o.Y)) {
        if (['V', 'X', 'Y'].some(k => isInf(r[idx[k]]))) nInf++; else nNaN++;
        continue;
      }
      const ref = head.indexOf('R_EO_signed_Vrms'); if (ref >= 0) o.Rmat = num(r[ref]);
      recs.push(o);
    }
    recs.sort((a, b) => a.V - b.V);
    return {recs, dropped: n0 - recs.length, nInf, nNaN, rows: n0, has: k => k in idx, hasMat: head.includes('R_EO_signed_Vrms')};
  }

  const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
  const sd1 = a => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
  function polyfit1(x, y) {
    const mx = mean(x), my = mean(y); let sxy = 0, sxx = 0;
    for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; }
    const m = sxy / sxx; return [m, my - m * mx];
  }
  function median(a) { const s = [...a].sort((p, q) => p - q), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; }

  function checkSweep(d) {
    const flags = [], R = d.recs;
    if (R.length < 8) flags.push(`S2: 유효 점 ${R.length}개 < 8`);
    if (d.dropped) flags.push(`측정 실패 값이 있는 행 ${d.dropped}개 제외 (빈 값·NaN ${d.nNaN ?? d.dropped}개, inf ${d.nInf ?? 0}개)`);
    if (d.has('R')) {
      const r = R.map(o => Math.abs(o.R)), mx = Math.max(...r), top = r.filter(v => v >= 0.999 * mx).length;
      if (top >= 3) flags.push(`S2: 최댓값 근처 평탄 ${top}점 → 과부하(감도 초과) 의심`);
    }
    if (d.has('Vdc')) {
      const v = R.map(o => o.Vdc), dv = (Math.max(...v) - Math.min(...v)) / mean(v);
      if (dv > 0.10) flags.push(`S2: V_DC 변동 ${(dv * 100).toFixed(0)}% > 10%`);
    }
    return flags;
  }

  // R_EO_signed_Vrms 열(측정 프로그램이 위상 보정해 부호를 붙인 EO 신호)을 원점 통과 직선으로 피팅.
  // fitSweep의 S 피팅과 같은 식(slope = ΣVy/ΣV², se, R², SNR)을 그대로 씀.
  function fitOrigin(V, Y) {
    const N = V.length; let svy = 0, svv = 0;
    for (let i = 0; i < N; i++) { svy += V[i] * Y[i]; svv += V[i] * V[i]; }
    const slope = svy / svv, res = Y.map((y, i) => y - slope * V[i]);
    const rss = res.reduce((s, r) => s + r * r, 0), mY = mean(Y);
    const R2 = 1 - rss / Y.reduce((s, y) => s + (y - mY) ** 2, 0);
    const sig = sd1(res);
    return {V, Y, res, slope, se: Math.sqrt(rss / (N - 1) / svv), R2, N, sigma: sig, SNR: slope * Math.max(...V) / sig};
  }

  function fitSweep(d) {
    const V = d.recs.map(o => o.V), X = d.recs.map(o => o.X), Y = d.recs.map(o => o.Y), N = V.length;
    // 피팅 전 검사: 쓸 수 있는 점 수, 서로 다른 전압 수 (전압이 그대로면 기울기를 정할 수 없음)
    if (N < 3) throw new Error(`S1: 피팅 불가 — 쓸 수 있는 점 ${N}개 (3개 이상 필요). 전체 ${d.rows ?? N}행 중 빈 값·NaN ${d.nNaN ?? 0}행, inf ${d.nInf ?? 0}행을 뺐습니다.`);
    const nV = new Set(V).size;
    if (nV < 3) throw new Error(`S1: 피팅 불가 — 전압 변화 없음. 서로 다른 전압 값이 ${nV}개(${[...new Set(V)].slice(0, 3).join(', ')} Vrms)뿐입니다 (3개 이상 필요). 전압을 바꾸며 잰 파일인지 확인하세요.`);
    const px = polyfit1(V, X), py = polyfit1(V, Y);
    let u = [px[0], py[0]]; const nu = Math.hypot(u[0], u[1]); u = [u[0] / nu, u[1] / nu];
    const Xc = X.map(x => x - px[1]), Yc = Y.map(y => y - py[1]);
    const S = Xc.map((x, i) => x * u[0] + Yc[i] * u[1]), Q = Xc.map((x, i) => -x * u[1] + Yc[i] * u[0]);
    let svs = 0, svv = 0; for (let i = 0; i < N; i++) { svs += V[i] * S[i]; svv += V[i] * V[i]; }
    const slope = svs / svv, res = S.map((s, i) => s - slope * V[i]);
    if (!isFinite(slope)) throw new Error('S1: 피팅 불가 — 기울기가 숫자로 나오지 않음 (전압이 모두 0이거나 신호가 일정함)');
    const rss = res.reduce((s, r) => s + r * r, 0), mS = mean(S);
    const R2 = 1 - rss / S.reduce((s, x) => s + (x - mS) ** 2, 0);
    const se = Math.sqrt(rss / (N - 1) / svv);
    const sig = sd1(res), Vmax = Math.max(...V), SNR = slope * Vmax / sig;
    const flags = [], mQ = mean(Q);
    const qrms = Math.sqrt(mean(Q.map(q => (q - mQ) ** 2))), qr = qrms / (slope * Vmax);
    if (qrms / sig > 3 && qr > 0.05)
      flags.push(`직교 성분 요동이 잡음의 ${(qrms / sig).toFixed(0)}배(신호의 ${(qr * 100).toFixed(0)}%) → 위상 불안정(발열·드리프트) 의심`);
    if (d.has('Xstd') && d.has('Ystd')) {
      const noisePt = median(d.recs.map(o => Math.hypot(o.Xstd, o.Ystd))) / Math.SQRT2;
      const spread = Math.max(sig, qrms);
      if (noisePt > 0 && spread / noisePt > 3)
        flags.push(`점 간 변동이 반복 측정 잡음(X_std)의 ${(spread / noisePt).toFixed(0)}배 → 측정 중 드리프트·위상 불안정 의심`);
    }
    // 2차 항 검사: S = c1 V + c2 V² (원점 통과)
    let a11 = 0, a12 = 0, a22 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < N; i++) { const v = V[i], v2 = v * v; a11 += v * v; a12 += v * v2; a22 += v2 * v2; b1 += v * S[i]; b2 += v2 * S[i]; }
    const det = a11 * a22 - a12 * a12, c1 = (a22 * b1 - a12 * b2) / det, c2 = (a11 * b2 - a12 * b1) / det;
    let rq = 0; for (let i = 0; i < N; i++) rq += (S[i] - c1 * V[i] - c2 * V[i] * V[i]) ** 2;
    const tq = c2 / Math.sqrt(rq / (N - 2) * a11 / det), bend = c2 * Vmax / c1;
    if (Math.abs(tq) > 3 && Math.abs(bend) > 0.05)
      flags.push(`S-V가 직선이 아님: 2차 항 ${bend >= 0 ? '+' : ''}${(bend * 100).toFixed(0)}% (t=${tq.toFixed(1)}) → 발열·포화·Kerr 의심`);
    let matSlope = null, mat = null;
    if (d.hasMat) {
      const ok = d.recs.filter(o => isFinite(o.Rmat)); let a = 0, b = 0;
      for (const o of ok) { a += o.V * o.Rmat; b += o.V * o.V; }
      if (ok.length) matSlope = a / b;
      if (ok.length >= 3) mat = fitOrigin(ok.map(o => o.V), ok.map(o => o.Rmat));
    }
    return {V, S, Q, res, slope, se, R2, N, sigma: sig, SNR, phi: Math.atan2(u[1], u[0]) * 180 / Math.PI,
      Vdc: d.has('Vdc') ? mean(d.recs.map(o => o.Vdc)) : null, flags, matSlope, mat};
  }

  // ---------- 검광자 sweep ----------
  const sineF = (x, p) => p[0] + p[1] * Math.sin(Math.PI * (x - p[2]) / p[3]);
  function solve(A, b) {
    const n = b.length, M = A.map((r, i) => [...r, b[i]]);
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      [M[c], M[p]] = [M[p], M[c]];
      if (Math.abs(M[c][c]) < 1e-300) return null;
      for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    return M.map((r, i) => r[n] / r[i]);
  }
  function inv(A) { const n = A.length; const cols = []; for (let j = 0; j < n; j++) { const e = Array(n).fill(0); e[j] = 1; cols.push(solve(A, e)); } return A.map((_, i) => cols.map(c => c[i])); }

  function fitAnalyzer(th, v) {
    const n = th.length; let im = 0; v.forEach((x, i) => { if (x > v[im]) im = i; });
    let p = [mean(v), (Math.max(...v) - Math.min(...v)) / 2, th[im] - 45, 90];
    const rssOf = q => th.reduce((s, x, i) => s + (v[i] - sineF(x, q)) ** 2, 0);
    const jac = q => th.map(x => {
      const z = Math.PI * (x - q[2]) / q[3], c = q[1] * Math.cos(z);
      return [1, Math.sin(z), -c * Math.PI / q[3], -c * Math.PI * (x - q[2]) / (q[3] * q[3])];
    });
    let lam = 1e-3, cur = rssOf(p);
    for (let it = 0; it < 500; it++) {
      const J = jac(p), r = th.map((x, i) => v[i] - sineF(x, p));
      const JTJ = [0, 1, 2, 3].map(a => [0, 1, 2, 3].map(b => J.reduce((s, row) => s + row[a] * row[b], 0)));
      const g = [0, 1, 2, 3].map(a => J.reduce((s, row, i) => s + row[a] * r[i], 0));
      let improved = false;
      for (let t = 0; t < 30; t++) {
        const Aa = JTJ.map((row, i) => row.map((x, j) => i === j ? x * (1 + lam) : x));
        const dp = solve(Aa, g); if (!dp) { lam *= 10; continue; }
        const q = p.map((x, i) => x + dp[i]), nr = rssOf(q);
        if (nr < cur) {
          const rel = (cur - nr) / cur; p = q; cur = nr; lam = Math.max(lam / 10, 1e-12); improved = true;
          if (rel < 1e-15 || Math.max(...dp.map((d, i) => Math.abs(d) / (Math.abs(p[i]) + 1e-12))) < 1e-12) it = 1e9;
          break;
        }
        lam *= 10;
      }
      if (!improved) break;
    }
    if (p[1] < 0) { p[1] = -p[1]; p[2] += p[3]; }
    const J = jac(p), JTJ = [0, 1, 2, 3].map(a => [0, 1, 2, 3].map(b => J.reduce((s, row) => s + row[a] * row[b], 0)));
    const rss = rssOf(p), cov = inv(JTJ).map(row => row.map(x => x * rss / (n - 4)));
    const mv = mean(v);
    return {y0: p[0], A: p[1], xc: p[2], w: p[3], dA: Math.sqrt(cov[1][1]), dxc: Math.sqrt(cov[2][2]), dw: Math.sqrt(cov[3][3]),
      R2: 1 - rss / v.reduce((s, x) => s + (x - mv) ** 2, 0)};
  }

  // 표(2차원 배열)에서 검광자 각도·PD 전압 두 열을 내용으로 찾기 (identify_file 규칙)
  function findAnalyzer(rows) {
    const width = Math.max(...rows.map(r => r.length));
    const cols = [];
    for (let j = 0; j < width; j++) { const c = rows.map(r => num(r[j])); if (c.some(x => !isNaN(x))) cols.push(c); }
    for (let i = 0; i < cols.length - 1; i++) {
      const th = [], v = [];
      cols[i].forEach((t, k) => { if (!isNaN(t) && !isNaN(cols[i + 1][k])) { th.push(t); v.push(cols[i + 1][k]); } });
      if (th.length >= 8 && Math.min(...th) >= -360 && Math.max(...th) <= 720 && Math.max(...th) - Math.min(...th) >= 90 &&
          th.every((t, k) => k === 0 || t > th[k - 1])) {
        try { const f = fitAnalyzer(th, v); if (f.R2 > 0.9) return {th, v, fit: f}; } catch (e) { /* 다음 열 */ }
      }
    }
    return null;
  }

  function identify(rows, fmt, name) {
    let kind = 'unknown', ana = null;
    if (fmt === 'csv' && sweepColumns(rows)) kind = 'voltage_sweep';
    else { ana = findAnalyzer(rows); if (ana) kind = 'analyzer_sweep'; }
    const notes = [], n = (name || '').toLowerCase();
    const hints = {voltage_sweep: ['voltage', 'linear_fit', 'sr830', '전압'], analyzer_sweep: ['analyzer', 'angle', '검광자']};
    const hint = Object.keys(hints).filter(k => hints[k].some(w => n.includes(w)));
    if (hint.length && !hint.includes(kind))
      notes.push(`파일명은 ${hint[0]}로 보이나 내용은 ${kind} → 이름이 아니라 내용 기준으로 처리`);
    return {kind, ana, notes};
  }

  // normalization: θ₀의 국소 기울기 (자료 dV/dθ 없이 검광자 곡선에서)
  function normFromSine(s, theta0) {
    const notes = [], smax = s.A * 180 / s.w, ext = (s.y0 - s.A) / (s.y0 + s.A);
    if (ext > 0.1) notes.push(`소광비 ${ext.toFixed(2)} > 0.1: 검광자 회전 등가 약화`);
    const sl = smax * Math.abs(Math.cos(Math.PI * (theta0 - s.xc) / s.w));
    if (sl / smax < 0.9) notes.push(`작동점이 quadrature 아님 (최대 기울기의 ${(sl / smax).toFixed(2)}배)`);
    return {dvdth: sl, rel: s.dA / s.A, smax, ext, notes};
  }

  const api = {parseCSV, loadSweep, checkSweep, fitSweep, fitAnalyzer, findAnalyzer, identify, normFromSine};
  if (typeof module !== 'undefined') module.exports = api; else root.RawFit = api;
})(this);

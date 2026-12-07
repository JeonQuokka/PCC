// 내 계산 기록: 로그인한 사용자의 성공한 계산을 reff_calcs에 저장하고 최근 20건을 보여줌.
// "원시 파일도 저장"을 켜면 올린 파일을 raw-data/<user_id>/ 에 함께 저장. 권한은 Supabase RLS가 막음.
(function () {
  const $ = id => document.getElementById(id);
  const ENGINE = 'engine_v31 (web v1.1 2026-12-08)';
  const MODEL = {wire: '구리선', coplanar: 'coplanar', calibrated: 'κ 보정', Vg: 'V/g'};
  const FORM = {bulk: '벌크', film: '박막'};
  const fmt = v => v === null || v === undefined ? '' : Number(Number(v).toPrecision(4)).toString();
  const td = (text, cls) => { const c = document.createElement('td'); c.textContent = text; if (cls) c.className = cls; return c; };
  const btn = (text, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', fn); return b; };

  function init() {
    const PCC = window.PCC, status = $('histStatus'), table = $('histTable'), saveBox = $('saveFilesBox');
    if (!PCC || !status) return;
    const db = PCC.db;

    function loggedOut() {
      table.classList.add('hide'); $('histLogin').classList.remove('hide'); saveBox.classList.add('hide');
      status.textContent = '로그인하면 계산할 때마다 기록이 내 계정에 저장되고, 나만 볼 수 있습니다. 로그인하지 않아도 계산은 됩니다.';
    }

    async function load() {
      const user = PCC.user;
      if (!user) return loggedOut();
      $('histLogin').classList.add('hide'); saveBox.classList.remove('hide');
      if (!db) { status.textContent = 'Supabase 라이브러리를 불러오지 못했습니다 (인터넷 연결 확인).'; return; }
      status.textContent = '불러오는 중…';
      const {data, error} = await db.from('reff_calcs')
        .select('id, created_at, material, form, model, r_eff, u, inputs, raw_files')
        .order('created_at', {ascending: false}).limit(20);
      if (error) { status.textContent = '기록을 불러오지 못함: ' + error.message; return; }
      const body = table.querySelector('tbody'); body.replaceChildren();
      for (const row of data) {
        const tr = document.createElement('tr');
        tr.append(td(new Date(row.created_at).toLocaleString('ko-KR')),
          td(`${row.material || ''} · ${FORM[row.form] || row.form || ''}`),
          td(MODEL[row.model] || row.model || ''),
          td(`${fmt(row.r_eff)} ± ${fmt(row.u)}`, 'num'));
        const files = document.createElement('td');
        (Array.isArray(row.raw_files) ? row.raw_files : []).forEach(f => files.append(btn(f.kind === 'analyzer' ? '검광자 파일' : '전압 파일', () => download(f))));
        if (!files.childNodes.length) files.textContent = '–';
        const acts = document.createElement('td'); acts.className = 'acts';
        acts.append(btn('불러오기', () => restore(row.inputs)), delBtn(row));
        tr.append(files, acts); body.append(tr);
      }
      table.classList.toggle('hide', data.length === 0);
      status.textContent = data.length ? `내 기록 최근 ${data.length}건` : '아직 저장된 기록이 없습니다. 계산하면 여기에 쌓입니다.';
    }

    function delBtn(row) {
      const b = btn('삭제', async () => {
        if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = '정말 삭제'; b.classList.add('danger'); setTimeout(() => { b.dataset.armed = ''; b.textContent = '삭제'; b.classList.remove('danger'); }, 4000); return; }
        b.disabled = true;
        const paths = (Array.isArray(row.raw_files) ? row.raw_files : []).map(f => f.path).filter(Boolean);
        if (paths.length) await db.storage.from('raw-data').remove(paths);
        const {error} = await db.from('reff_calcs').delete().eq('id', row.id);
        if (error) { status.textContent = '삭제 실패: ' + error.message; b.disabled = false; return; }
        load();
      });
      return b;
    }

    async function download(f) {
      const {data, error} = await db.storage.from('raw-data').createSignedUrl(f.path, 120, {download: f.name || true});
      if (error) { status.textContent = '파일을 열지 못함: ' + error.message; return; }
      location.href = data.signedUrl;
    }

    function restore(inputs) {
      if (!inputs || typeof inputs !== 'object') return;
      for (const id in LABELS) if (id in inputs && $(id)) $(id).value = String(inputs[id]);
      // v1.1부터 g는 mm. 단위 표시가 없는 예전 기록은 cm로 저장된 것이라 ×10 해서 넣음
      const old = inputs.gUnit !== 'mm' && inputs.g !== '' && inputs.g !== undefined && inputs.g !== null && isFinite(Number(inputs.g));
      if (old) $('g').value = String(Number((Number(inputs.g) * 10).toPrecision(12)));
      ['form', 'model'].forEach(id => $(id).dispatchEvent(new Event('change')));
      if (window.PCCFlow) window.PCCFlow.changed();
      if (old) status.textContent = `예전 기록이라 g를 cm(${inputs.g})에서 mm(${$('g').value})로 바꿔 넣었습니다.`;
      $('f').scrollIntoView({behavior: 'smooth'});
    }

    async function uploadFiles(uid) {
      const out = [], picked = window.RawState ? window.RawState.files() : [];
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      for (const {file, kind} of picked) {
        const safe = file.name.replace(/[^\w.\-가-힣]/g, '_').slice(-80);
        const path = `${uid}/${stamp}_${kind}_${safe}`;
        const type = /\.xlsx$/i.test(file.name) ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          : /\.xls$/i.test(file.name) ? 'application/vnd.ms-excel' : 'text/csv';
        const {error} = await db.storage.from('raw-data').upload(path, file, {contentType: type, upsert: false});
        if (error) throw new Error(`${file.name} 저장 실패: ${error.message}`);
        out.push({path, name: file.name, kind, size: file.size});
      }
      return out;
    }

    // 계산 버튼(원래 화면 스크립트)이 성공한 계산마다 부름
    window.saveCalc = async (raw, res) => {
      const user = PCC.user;
      if (!user || !db) return;
      if (window.RawState && window.RawState.blocksSave()) return;  // S4: 결과 대신 상한만 보고한 계산은 저장 안 함
      status.textContent = '저장 중…';
      let rawFiles = null;
      try { if ($('saveFiles').checked) rawFiles = await uploadFiles(user.id); }
      catch (e) { status.textContent = e.message + ' (계산 기록은 파일 없이 저장합니다)'; }
      const {error} = await db.from('reff_calcs').insert({
        material: raw.material, form: raw.form, model: raw.model,
        r_eff: res.r, u: res.u, r_vg: res.rVg, u_vg: res.uVg, grade: res.grade, inputs: Object.assign({}, raw, {gUnit: 'mm'}),
        engine: ENGINE, raw_files: rawFiles && rawFiles.length ? rawFiles : null});
      if (error) { status.textContent = '저장 실패: ' + error.message; return; }
      load();
    };

    $('histLoginBtn').addEventListener('click', () => PCC.openLogin());
    PCC.onAuth(load);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

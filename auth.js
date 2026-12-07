// 로그인(이메일 링크)과 상단 계정 표시. 모든 페이지가 함께 씀.
// 공개(publishable) 키만 씀. 누가 무엇을 볼 수 있는지는 Supabase의 RLS 규칙(supabase_multiuser.sql)이 정함.
(function () {
  const SUPABASE_URL = 'https://kuobgulygafsisvlumvo.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_GpzzOQXr4MRnMAzsFXvTlA_K96eaybk';  // 공개(publishable) 키, 브라우저 노출 허용
  const db = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;
  const listeners = [];
  let user = null;

  const css = `
.acct{display:flex;align-items:center;gap:6px;margin-left:8px}
.acct button{margin:0;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--table-muted,#b4bfcd);background:transparent;color:var(--table-fg,#e9edf3);font:500 .875rem inherit;font-family:inherit;cursor:pointer}
.acct button:hover{background:var(--table-hole,#2a3646)}
.acct .who{color:var(--table-muted,#b4bfcd);font-size:.8125rem;max-width:16ch;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
dialog.login{border:1px solid var(--line,#d6d6cf);border-radius:14px;padding:22px;max-width:min(420px,calc(100vw - 32px));background:var(--card,#fff);color:var(--fg,#1c1d1f)}
dialog.login::backdrop{background:rgba(10,14,20,.55)}
dialog.login h2{margin:0 0 6px;font-size:1.2rem}
dialog.login p{margin:0 0 12px;color:var(--muted,#5b5d58);font-size:.9rem}
dialog.login label{display:block;font-size:.875rem;margin:0 0 4px;color:var(--muted,#5b5d58)}
dialog.login input{width:100%;min-height:44px;padding:8px 10px;border:1px solid var(--line,#d6d6cf);border-radius:8px;background:var(--bg,#f6f6f3);color:var(--fg,#1c1d1f);font:inherit}
dialog.login .acts{display:flex;gap:8px;justify-content:flex-end;margin-top:14px}
dialog.login .acts button{margin:0;min-height:44px;padding:0 18px;border-radius:10px;border:1px solid var(--line,#d6d6cf);background:transparent;color:var(--fg,#1c1d1f);font:inherit;font-weight:600;cursor:pointer}
dialog.login .acts button.primary{background:var(--accent,#1f5fae);border-color:var(--accent,#1f5fae);color:var(--card,#fff)}
dialog.login .note{margin-top:10px;font-size:.875rem}
@media (max-width:760px){.acct{order:2;width:auto;margin:0}.site .tabs{order:3}}`;

  function el(tag, attrs, text) { const e = document.createElement(tag); Object.assign(e, attrs || {}); if (text) e.textContent = text; return e; }

  function buildDialog() {
    const d = el('dialog', {className: 'login', id: 'loginDlg'});
    d.innerHTML = '<form method="dialog" id="loginForm" novalidate><h2>로그인</h2>' +
      '<p>이메일로 로그인 링크를 보내 드립니다. 비밀번호는 없습니다. 로그인하면 계산 기록이 내 계정에만 저장됩니다.</p>' +
      '<label for="loginEmail">이메일</label><input id="loginEmail" type="email" autocomplete="email" inputmode="email" required>' +
      '<div class="note" id="loginNote" aria-live="polite"></div>' +
      '<div class="acts"><button type="button" id="loginCancel">닫기</button><button type="submit" class="primary" id="loginSend">로그인 링크 보내기</button></div></form>';
    document.body.append(d);
    d.querySelector('#loginCancel').addEventListener('click', () => d.close());
    d.querySelector('#loginForm').addEventListener('submit', async e => {
      e.preventDefault();
      const email = d.querySelector('#loginEmail').value.trim(), note = d.querySelector('#loginNote'), btn = d.querySelector('#loginSend');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { note.textContent = '이메일 주소를 확인해 주세요.'; return; }
      if (!db) { note.textContent = '로그인 서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.'; return; }
      btn.disabled = true; note.textContent = '보내는 중…';
      const {error} = await db.auth.signInWithOtp({email, options: {emailRedirectTo: location.origin + location.pathname}});
      btn.disabled = false;
      // v1.1: 자주 나는 오류는 한국어로 할 일을 알려 줌 (메일 발송 한도는 기본 설정에서 시간당 약 2통)
      const limited = error && (error.status === 429 || /rate limit|too many|seconds/i.test(error.message || ''));
      note.textContent = !error ? `${email}로 로그인 링크를 보냈습니다. 메일의 링크를 누르면 이 페이지로 돌아와 로그인됩니다. 메일이 안 보이면 스팸함도 확인해 주세요.`
        : limited ? '로그인 메일을 짧은 시간에 여러 번 요청해 잠시 막혔습니다. 먼저 받은 편지함과 스팸함에서 이전 메일을 찾아 보시고, 없으면 1시간쯤 뒤 다시 시도해 주세요. 로그인하지 않아도 계산은 됩니다. (원문: ' + error.message + ')'
        : '보내지 못했습니다: ' + error.message + ' (로그인하지 않아도 계산은 됩니다)';
    });
    return d;
  }

  function renderAcct() {
    const slot = document.getElementById('acct'); if (!slot) return;
    slot.replaceChildren();
    if (user) {
      slot.append(el('span', {className: 'who', title: user.email}, user.email));
      const out = el('button', {type: 'button'}, '로그아웃');
      out.addEventListener('click', async () => { if (db) await db.auth.signOut(); });
      slot.append(out);
    } else {
      const b = el('button', {type: 'button'}, '로그인');
      b.addEventListener('click', () => PCC.openLogin());
      slot.append(b);
    }
  }

  let dlg = null;
  const PCC = window.PCC = {
    db,
    get user() { return user; },
    openLogin() { if (!dlg) dlg = buildDialog(); dlg.showModal(); dlg.querySelector('#loginEmail').focus(); },
    onAuth(fn) { listeners.push(fn); fn(user); },
  };

  function init() {
    document.head.append(el('style', {textContent: css}));
    renderAcct();
    if (!db) return;
    db.auth.onAuthStateChange((_ev, session) => {
      user = session ? session.user : null;
      renderAcct(); listeners.forEach(fn => fn(user));
      if (user && dlg && dlg.open) dlg.close();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

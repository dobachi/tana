// remoteview.js — リモート接続のオーバーレイ UI (FR-20)。Fude の「リモート接続」と同じ構成。
//
// 「開く」: 接続先（ssh ホスト: 最近/接続中/~/.ssh/config、Windows では WSL のディストロ、
//           最後に「別のホストを入力…」）を選び、パスを入れて「開く」。パスは入力中に候補が出る
//           （Tab で補完、↑↓ で選択、Enter で開く。Esc は候補だけを閉じる）。
//           どちらの欄に `ssh://host/path` や `host:/path` の 1 行指定を貼っても、接続先とパスに分けて入る。
//           選んだ接続先に合わせた 1 行の説明をフォームの下に出す。
//           ssh では「書き込みを許可する」（既定オフ＝閲覧のみ）。WSL は手元のパス（\\wsl$）なので出さない。
// 「接続中」: 接続ごとに場所・書き込み許可・開く（フォームにその接続先を入れる）・切断。
// 候補・パスの組み立ては remotes.js / remotecomplete.js（純粋）。

import {
  destinationList,
  destinationHint,
  parseDest,
  sshDest,
  wslDest,
  OTHER_DEST,
  splitRemoteInput,
  targetUri,
  wslUncPath,
  wslNeedsHome,
  lastPathText,
} from './remotes.js';
import { splitTyped, pathSuggestions, commonPrefix, splitForDisplay } from './remotecomplete.js';
import { createModalHeader } from './modalheader.js';

const SOURCE_LABEL = {
  recent: '最近使った接続先',
  connected: '接続中',
  config: '~/.ssh/config',
  extra: '指定された接続先',
};

/**
 * @param {object} deps
 * @param {ReturnType<import('./remotes.js').createRemotes>} deps.remotes
 * @param {() => Promise<string[]>} deps.getConfiguredHosts ~/.ssh/config の Host 名
 * @param {() => Promise<Array<{host: string, writable: boolean, home?: string}>>} deps.getSessions
 * @param {() => Promise<string[]>} [deps.getWslDistros] WSL のディストロ名（Windows 以外は []）
 * @param {(distro: string) => Promise<string>} [deps.wslHome] ディストロのホーム（`/home/you`）
 * @param {(location: string) => Promise<Array<{name: string, is_dir: boolean}>>} [deps.listDir]
 *   補完用の一覧。location は `sftp://host/…`（`~` を含みうる）か `//wsl$/…`
 * @param {(uri: string, opts: {host: string, writable: boolean}) => Promise<void>} deps.onOpen
 *   ssh の場所を開く。失敗は throw（文言は画面に出す）
 * @param {(path: string, opts: {distro: string}) => Promise<void>} [deps.onOpenLocal]
 *   WSL の場所（`//wsl$/…`）を開く。失敗は throw
 * @param {(host: string) => Promise<void>|void} deps.onDisconnect
 * @param {(host: string, on: boolean) => Promise<void>|void} deps.onSetWritable
 * @param {number} [deps.debounce] 補完を問い合わせるまでの待ち（ms）
 * @param {Document} [deps.doc]
 */
export function createRemoteView(deps) {
  const {
    remotes,
    getConfiguredHosts,
    getSessions,
    getWslDistros = async () => [],
    wslHome = async () => '',
    listDir = async () => [],
    onOpen,
    onOpenLocal = async () => {},
    onDisconnect,
    onSetWritable,
    debounce = 200,
    doc = typeof document !== 'undefined' ? document : null,
  } = deps;

  let overlay = null;
  let destEl = null;
  let hostEl = null;
  let datalistEl = null;
  let pathEl = null;
  let suggestEl = null;
  let openBtn = null;
  let hintEl = null;
  let writeOpt = null;
  let writeEl = null;
  let msgEl = null;
  let listEl = null;
  let busy = false;
  let configured = [];
  let sessions = [];
  let distros = [];
  let extra = [];
  const homes = new Map();

  const isOpen = () => overlay !== null;

  function setMessage(text, isError = false) {
    if (!msgEl) return;
    msgEl.textContent = text || '';
    msgEl.classList.toggle('error', !!isError);
  }

  /** パス欄に入れて、末尾（補ったところ・次に打つところ）を見せる。 */
  function setPath(value) {
    pathEl.value = value;
    try {
      pathEl.setSelectionRange(value.length, value.length);
    } catch {
      /* フォーカス前: 下のスクロールだけ効けばよい */
    }
    pathEl.scrollLeft = pathEl.scrollWidth;
  }

  const dest = () => parseDest(destEl?.value, hostEl?.value);
  /** ssh の接続先名（WSL なら ''）。 */
  const destHost = () => {
    const d = dest();
    return d.kind === 'wsl' ? '' : d.host;
  };

  // ── 接続先 ───────────────────────────────────────────
  function renderDest() {
    if (!destEl) return;
    const before = destEl.value;
    const list = destinationList({
      recent: remotes.recent(),
      connected: sessions.map((s) => s.host),
      configured,
      wsl: distros,
      extra,
    });
    destEl.replaceChildren();
    datalistEl.replaceChildren();
    const opt = (value, text, title) => {
      const o = doc.createElement('option');
      o.value = value;
      o.textContent = text;
      if (title) o.title = title;
      return o;
    };
    if (list.ssh.length) {
      const g = doc.createElement('optgroup');
      g.label = 'ssh ホスト';
      for (const c of list.ssh) {
        g.appendChild(opt(sshDest(c.host), c.host, SOURCE_LABEL[c.source]));
        const d = doc.createElement('option');
        d.value = c.host;
        datalistEl.appendChild(d);
      }
      destEl.appendChild(g);
    }
    if (list.wsl.length) {
      const g = doc.createElement('optgroup');
      g.label = 'WSL（この PC）';
      for (const d of list.wsl) g.appendChild(opt(wslDest(d), `WSL（${d}）`));
      destEl.appendChild(g);
    }
    destEl.appendChild(opt(OTHER_DEST, '別のホストを入力…'));
    const values = [...destEl.options].map((o) => o.value);
    destEl.value = values.includes(before) ? before : values[0];
    syncDest();
  }

  /** 接続先に合わせて、別ホスト欄・説明・書き込み許可を揃える。 */
  function syncDest() {
    const d = dest();
    hostEl.style.display = d.kind === 'other' ? '' : 'none';
    hintEl.textContent = destinationHint(d);
    writeOpt.style.display = d.kind === 'wsl' ? 'none' : '';
    writeEl.checked = d.kind !== 'wsl' && !!d.host && remotes.isWritable(d.host);
  }

  /** ssh の接続先を選ぶ（一覧に無ければ足す）。 */
  function selectHost(host) {
    if (!host) return;
    if (![...destEl.options].some((o) => o.value === sshDest(host))) {
      extra = [host, ...extra.filter((h) => h !== host)];
      renderDest();
    }
    destEl.value = sshDest(host);
    syncDest();
  }

  function selectWsl(distro) {
    if (![...destEl.options].some((o) => o.value === wslDest(distro))) {
      distros = [...distros, distro];
      renderDest();
    }
    destEl.value = wslDest(distro);
    syncDest();
  }

  /** 接続先で最後に開いた場所（WSL は覚えないので空＝ホーム）。 */
  function lastPathFor(d) {
    if (d.kind === 'wsl' || !d.host) return '';
    return lastPathText(remotes.lastPath(d.host));
  }

  /**
   * どちらかの欄に 1 行指定が入っていれば、接続先とパスに分けて欄へ反映する。
   * @returns {boolean} 続けてよければ true（ポート指定などで断ったら false）
   */
  function absorbSpec() {
    const r = splitRemoteInput(dest().kind === 'other' ? hostEl.value : '', pathEl.value);
    if (r.error) {
      setMessage(r.error, true);
      return false;
    }
    if (r.fromSpec) {
      selectHost(r.host);
      hostEl.value = '';
      setPath(r.path);
      setMessage(`1 行指定を読みました: ${r.host} ${r.path || '（ホーム）'}`);
    }
    return true;
  }

  // ── パスの補完 ───────────────────────────────────────
  let items = [];
  let active = -1;
  let asked = 0;
  let timer = null;

  function closeSuggest() {
    items = [];
    active = -1;
    if (!suggestEl) return;
    suggestEl.replaceChildren();
    suggestEl.style.display = 'none';
    pathEl.setAttribute('aria-expanded', 'false');
  }

  function renderSuggest() {
    suggestEl.replaceChildren();
    items.forEach((text, i) => {
      const li = doc.createElement('li');
      // フォルダ部分はほぼ同じなので、見分けの付く名前を目立たせる
      const { dir, name } = splitForDisplay(text);
      if (dir) {
        const d = doc.createElement('span');
        d.className = 'remote-suggest-dir';
        d.textContent = dir;
        li.appendChild(d);
      }
      const n = doc.createElement('span');
      n.className = 'remote-suggest-name';
      n.textContent = name;
      li.appendChild(n);
      li.title = text;
      li.setAttribute('role', 'option');
      if (i === active) li.className = 'active';
      // click ではなく mousedown: 先に欄のフォーカスが外れないように
      li.addEventListener('mousedown', (e) => {
        e.preventDefault();
        accept(i);
      });
      suggestEl.appendChild(li);
    });
    const shown = items.length > 0;
    suggestEl.style.display = shown ? '' : 'none';
    pathEl.setAttribute('aria-expanded', shown ? 'true' : 'false');
    suggestEl.querySelector('.active')?.scrollIntoView?.({ block: 'nearest' });
  }

  async function homeOf(distro) {
    if (!homes.has(distro)) {
      const h = await wslHome(distro);
      if (!h) throw new Error(`WSL（${distro}）のホームが分かりません`);
      homes.set(distro, h);
    }
    return homes.get(distro);
  }

  /**
   * 欄にフォーカスしただけで一覧を取ってよいか。まだ繋いでいない ssh 先へ繋いだり、止まっている
   * WSL を起こしたりするのは、パスを打ち始めてから（画面を開いただけでは繋がない）。
   */
  function mayListOnFocus(d) {
    if (d.kind === 'wsl') return homes.has(d.distro);
    return sessions.some((s) => s.host === d.host);
  }

  /**
   * 入力中のパスのフォルダの一覧を取り、候補を出す。
   * @param {boolean} [list] false なら一覧は取らず、以前開いた場所だけを出す
   */
  async function suggest(list = true) {
    if (!pathEl) return;
    const d = dest();
    const typed = pathEl.value;
    const mine = ++asked;
    const { dir } = splitTyped(typed);
    let entries = [];
    try {
      let location = null;
      if (!list) {
        location = null;
      } else if (d.kind === 'wsl') {
        location = wslUncPath(d.distro, dir, wslNeedsHome(dir) ? await homeOf(d.distro) : '');
      } else {
        location = targetUri(d.host, dir);
      }
      if (location) entries = (await listDir(location)) || [];
    } catch {
      /* 補完は手助け: 取れなくても以前の場所は出す */
    }
    // 後の打鍵や閉じた画面の答えは捨てる
    if (mine !== asked || !pathEl || pathEl.value !== typed) return;
    const last = lastPathFor(d);
    items = pathSuggestions(typed, entries, last ? [last] : []);
    active = -1;
    renderSuggest();
  }

  function scheduleSuggest(list = true) {
    clearTimeout(timer);
    if (debounce <= 0) {
      suggest(list);
      return;
    }
    timer = setTimeout(() => suggest(list), debounce);
  }

  function accept(i) {
    const text = items[i];
    if (text == null) return;
    setPath(text);
    closeSuggest();
    pathEl.focus();
    // フォルダなら次の階層を出す
    if (text.endsWith('/')) scheduleSuggest();
  }

  function onPathKey(e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!items.length) return;
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      active = (active + step + items.length + (active < 0 && step < 0 ? 1 : 0)) % items.length;
      renderSuggest();
    } else if (e.key === 'Tab' && !e.shiftKey) {
      if (!items.length) return; // 候補が無ければ Tab は次の欄へ
      e.preventDefault();
      if (active >= 0) {
        accept(active);
        return;
      }
      // シェルと同じく、候補が揃う所まで。揃わなければ先頭の候補
      const prefix = commonPrefix(items);
      if (prefix.length > pathEl.value.length) {
        setPath(prefix);
        scheduleSuggest();
      } else {
        accept(0);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (active >= 0) accept(active);
      else submit();
    } else if (e.key === 'Escape' && items.length) {
      // 候補だけを閉じる（画面は閉じない）
      e.preventDefault();
      e.stopPropagation();
      asked++;
      closeSuggest();
    }
  }

  // ── 接続中 ───────────────────────────────────────────
  function renderSessions() {
    if (!listEl) return;
    listEl.replaceChildren();
    if (!sessions.length) {
      const li = doc.createElement('li');
      li.className = 'placeholder';
      li.textContent = '接続中のリモートはありません';
      listEl.appendChild(li);
      return;
    }
    for (const s of sessions) {
      const li = doc.createElement('li');
      li.className = 'remote-session';

      const name = doc.createElement('span');
      name.className = 'remote-host';
      name.textContent = s.host;
      li.appendChild(name);

      const where = doc.createElement('span');
      where.className = 'remote-session-path';
      where.textContent = lastPathText(remotes.lastPath(s.host)) || '（ホーム）';
      where.title = where.textContent;
      li.appendChild(where);

      const label = doc.createElement('label');
      label.className = 'remote-writable';
      const cb = doc.createElement('input');
      cb.type = 'checkbox';
      cb.checked = remotes.isWritable(s.host);
      cb.addEventListener('change', async () => {
        await onSetWritable(s.host, cb.checked);
        if (destHost() === s.host) writeEl.checked = cb.checked;
        setMessage(
          cb.checked ? `${s.host} への書き込みを許可しました` : `${s.host} は閲覧のみです`,
        );
      });
      label.appendChild(cb);
      label.appendChild(doc.createTextNode(' 書き込みを許可'));
      li.appendChild(label);

      const go = doc.createElement('button');
      go.type = 'button';
      go.className = 'remote-session-open';
      go.textContent = '開く';
      go.title = 'この接続先をフォームに入れる（パスを選んで開く）';
      go.addEventListener('click', () => {
        selectHost(s.host);
        setPath(lastPathFor({ kind: 'ssh', host: s.host }));
        pathEl.focus();
      });
      li.appendChild(go);

      const cut = doc.createElement('button');
      cut.type = 'button';
      cut.className = 'remote-session-disconnect';
      cut.textContent = '切断';
      cut.addEventListener('click', async () => {
        await onDisconnect(s.host);
        await refresh();
        setMessage(`${s.host} を切断しました`);
      });
      li.appendChild(cut);

      listEl.appendChild(li);
    }
  }

  async function refresh() {
    try {
      sessions = (await getSessions()) || [];
    } catch {
      sessions = [];
    }
    renderSessions();
    renderDest();
  }

  // ── 開く ─────────────────────────────────────────────
  function setBusy(b) {
    busy = b;
    if (!openBtn) return;
    openBtn.disabled = b;
    openBtn.textContent = b ? '接続中…' : '開く';
  }

  async function submit() {
    if (busy || !pathEl) return;
    if (!absorbSpec()) return;
    clearTimeout(timer);
    asked++;
    closeSuggest();
    const d = dest();
    setBusy(true);
    try {
      if (d.kind === 'wsl') {
        setMessage(`WSL（${d.distro}）を開いています…`);
        const path = pathEl.value;
        const home = wslNeedsHome(path) ? await homeOf(d.distro) : '';
        const loc = wslUncPath(d.distro, path, home);
        if (!loc) throw new Error('WSL のパスが分かりません');
        await onOpenLocal(loc, { distro: d.distro });
      } else {
        const uri = targetUri(d.host, pathEl.value);
        if (!uri) {
          setMessage('接続先を入力してください（例: k16 / user@host）', true);
          (d.kind === 'other' ? hostEl : destEl).focus();
          return;
        }
        setMessage(`${d.host} に接続しています…`);
        await onOpen(uri, { host: d.host, writable: writeEl.checked });
      }
      close();
    } catch (e) {
      setMessage(e && e.message ? e.message : String(e), true);
    } finally {
      setBusy(false);
    }
  }

  function onKey(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    if (e.key === 'Enter' && e.target === hostEl) {
      e.preventDefault();
      pathEl.focus();
    }
    // 本体のキーバインド（j/k 等）へ漏らさない
    e.stopPropagation();
  }

  function field(labelText, control) {
    const row = doc.createElement('div');
    row.className = 'remote-field';
    const label = doc.createElement('label');
    label.className = 'remote-field-label';
    label.textContent = labelText;
    row.append(label, control);
    return row;
  }

  /**
   * @param {{host?: string, path?: string, wsl?: string}} [initial] 既に開いている場所から呼ぶと、
   *   その接続先（ssh の host か WSL のディストロ）と場所が入った状態で始まる
   */
  function open(initial = {}) {
    if (!doc || !doc.body || overlay) return;
    overlay = doc.createElement('div');
    overlay.className = 'modal-overlay remote-overlay';
    const box = doc.createElement('div');
    box.className = 'modal remote-box';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'リモート接続');

    box.appendChild(
      createModalHeader(doc, { title: 'リモート接続', titleClass: 'remote-title', onClose: close }),
    );
    const lead = doc.createElement('p');
    lead.className = 'remote-lead';
    lead.textContent = 'ssh で入れるホストや WSL のフォルダを、このペインで開きます。';
    box.appendChild(lead);

    const h1 = doc.createElement('h3');
    h1.className = 'remote-subtitle';
    h1.textContent = '開く';
    box.appendChild(h1);

    // 接続先
    const destRow = doc.createElement('div');
    destRow.className = 'remote-dest-row';
    destEl = doc.createElement('select');
    destEl.className = 'remote-dest';
    destEl.title = '接続先';
    hostEl = doc.createElement('input');
    hostEl.type = 'text';
    hostEl.className = 'remote-host-input';
    hostEl.placeholder = 'ssh のホスト名（例: k16, user@host）';
    hostEl.spellcheck = false;
    hostEl.autocomplete = 'off';
    hostEl.setAttribute('list', 'remote-host-candidates');
    datalistEl = doc.createElement('datalist');
    datalistEl.id = 'remote-host-candidates';
    destRow.append(destEl, hostEl, datalistEl);
    box.appendChild(field('接続先', destRow));

    // パス
    const pathRow = doc.createElement('div');
    pathRow.className = 'remote-form';
    const wrap = doc.createElement('div');
    wrap.className = 'remote-path-wrap';
    pathEl = doc.createElement('input');
    pathEl.type = 'text';
    pathEl.className = 'remote-path-input';
    pathEl.placeholder = 'フォルダ（空欄はホーム。例: ~/notes, /etc）';
    pathEl.spellcheck = false;
    pathEl.autocomplete = 'off';
    pathEl.setAttribute('role', 'combobox');
    pathEl.setAttribute('aria-autocomplete', 'list');
    pathEl.setAttribute('aria-controls', 'remote-suggest');
    pathEl.setAttribute('aria-expanded', 'false');
    suggestEl = doc.createElement('ul');
    suggestEl.className = 'remote-suggest';
    suggestEl.id = 'remote-suggest';
    suggestEl.setAttribute('role', 'listbox');
    suggestEl.style.display = 'none';
    wrap.append(pathEl, suggestEl);
    openBtn = doc.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'remote-open';
    openBtn.textContent = '開く';
    openBtn.addEventListener('click', submit);
    pathRow.append(wrap, openBtn);
    box.appendChild(field('パス', pathRow));

    hintEl = doc.createElement('p');
    hintEl.className = 'remote-dest-hint';
    box.appendChild(hintEl);

    const keyHint = doc.createElement('p');
    keyHint.className = 'remote-key-hint';
    keyHint.textContent =
      'パスは入力中に候補が出ます。Tab で補完、↑↓ で選択、Enter で開きます。ssh://host/path や host:/path を貼ると接続先とパスに分けて入ります。';
    box.appendChild(keyHint);

    writeOpt = doc.createElement('label');
    writeOpt.className = 'remote-write-option';
    writeEl = doc.createElement('input');
    writeEl.type = 'checkbox';
    writeOpt.appendChild(writeEl);
    writeOpt.appendChild(
      doc.createTextNode(' 書き込みを許可する（既定は閲覧のみ。安全モードの切替も別に必要）'),
    );
    box.appendChild(writeOpt);

    msgEl = doc.createElement('div');
    msgEl.className = 'remote-message';
    msgEl.setAttribute('role', 'status');
    box.appendChild(msgEl);

    const h2 = doc.createElement('h3');
    h2.className = 'remote-subtitle';
    h2.textContent = '接続中';
    box.appendChild(h2);
    listEl = doc.createElement('ul');
    listEl.className = 'remote-list';
    box.appendChild(listEl);

    overlay.appendChild(box);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });
    overlay.addEventListener('keydown', onKey);
    destEl.addEventListener('change', () => {
      syncDest();
      setPath(lastPathFor(dest()));
      closeSuggest();
      if (dest().kind === 'other') hostEl.focus();
      else pathEl.focus();
    });
    hostEl.addEventListener('input', () => {
      absorbSpec();
      syncDest();
    });
    pathEl.addEventListener('input', () => {
      // 貼り付け直後に接続先とパスへ分ける（Enter を待たない）
      absorbSpec();
      scheduleSuggest();
    });
    pathEl.addEventListener('focus', () => {
      if (!items.length) scheduleSuggest(mayListOnFocus(dest()));
    });
    pathEl.addEventListener('blur', () => {
      clearTimeout(timer);
      asked++;
      closeSuggest();
    });
    pathEl.addEventListener('keydown', onPathKey);
    doc.body.appendChild(overlay);

    extra = [];
    renderDest();
    if (initial.wsl) {
      selectWsl(initial.wsl);
    } else {
      const host = initial.host || remotes.recent()[0] || '';
      if (host) selectHost(host);
    }
    setPath(typeof initial.path === 'string' && initial.path ? initial.path : lastPathFor(dest()));
    renderSessions();
    refresh();
    Promise.resolve(getConfiguredHosts())
      .then((h) => {
        configured = Array.isArray(h) ? h : [];
        renderDest();
      })
      .catch(() => {});
    Promise.resolve(getWslDistros())
      .then((d) => {
        if (!Array.isArray(d) || !overlay) return;
        distros = [...new Set([...d, ...distros])];
        renderDest();
      })
      .catch(() => {});
    (dest().kind === 'other' ? hostEl : pathEl).focus();
  }

  function close() {
    if (!overlay) return;
    clearTimeout(timer);
    asked++;
    overlay.remove();
    overlay = null;
    destEl = hostEl = datalistEl = pathEl = suggestEl = openBtn = null;
    hintEl = writeOpt = writeEl = msgEl = listEl = null;
    items = [];
    active = -1;
  }

  return {
    open,
    close,
    toggle: (initial) => (isOpen() ? close() : open(initial)),
    isOpen,
  };
}

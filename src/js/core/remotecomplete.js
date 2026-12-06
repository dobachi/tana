// remotecomplete.js — リモート接続画面のパス補完（純粋, FR-20）。
//
// 入力途中のパスを「一覧を取るフォルダ」と「名前の書きかけ」に分け、取れた一覧と
// 以前開いた場所から候補を作る。シェルの Tab と同じく、候補が揃う所までは共通部分で補う。
// 一覧の取得（ssh/SFTP・WSL）は remoteview.js が deps 経由で行う。Fude の open-panel.js と同じ操作感。

export const MAX_SUGGESTIONS = 50;

/**
 * 入力を、一覧を取るフォルダ部分と名前の書きかけに分ける。
 * `~/no` → `{dir: '~/', prefix: 'no'}`、`no` → `{dir: '', prefix: 'no'}`（ホーム）、`/etc/` → `{dir: '/etc/', prefix: ''}`。
 * `~` だけは `~/` の中身を見たいとみなす。
 */
export function splitTyped(typed) {
  const t = String(typed ?? '');
  if (t === '~') return { dir: '~/', prefix: '' };
  const cut = t.lastIndexOf('/');
  return cut < 0 ? { dir: '', prefix: t } : { dir: t.slice(0, cut + 1), prefix: t.slice(cut + 1) };
}

/**
 * 候補を作る。以前開いた場所（入力で始まるもの）を先に、続けてフォルダ（末尾 `/`）、ファイルの順。
 * 隠しファイルは書きかけが `.` で始まるときだけ出す。重複は先勝ち、最大 MAX_SUGGESTIONS 件。
 * @param {string} typed 入力中のパス
 * @param {Array<{name: string, is_dir?: boolean, isDir?: boolean}>} entries `dir` の一覧
 * @param {string[]} [recent] 以前開いた場所
 * @returns {string[]}
 */
export function pathSuggestions(typed, entries, recent = []) {
  const t = String(typed ?? '');
  const { dir, prefix } = splitTyped(t);
  const out = [];
  const add = (s) => {
    if (s && s !== t && !out.includes(s)) out.push(s);
  };
  for (const r of recent || []) {
    if (typeof r === 'string' && r.startsWith(t)) add(r);
  }
  const showHidden = prefix.startsWith('.');
  const list = (Array.isArray(entries) ? entries : []).filter(
    (e) =>
      e &&
      typeof e.name === 'string' &&
      e.name.startsWith(prefix) &&
      (showHidden || !e.name.startsWith('.')),
  );
  const isDir = (e) => e.is_dir === true || e.isDir === true;
  const byName = (a, b) => a.name.localeCompare(b.name);
  for (const e of list.filter(isDir).sort(byName)) add(`${dir}${e.name}/`);
  for (const e of list.filter((e) => !isDir(e)).sort(byName)) add(`${dir}${e.name}`);
  return out.slice(0, MAX_SUGGESTIONS);
}

/** 候補の共通の先頭部分（シェルの Tab 補完と同じく、揃う所まで）。 */
export function commonPrefix(items) {
  const list = (items || []).filter((s) => typeof s === 'string');
  if (!list.length) return '';
  let p = list[0];
  for (const s of list.slice(1)) {
    let i = 0;
    while (i < p.length && i < s.length && p[i] === s[i]) i++;
    p = p.slice(0, i);
  }
  return p;
}

/**
 * 候補の表示用に、フォルダ部分と最後の名前（フォルダなら末尾 `/` 付き）に分ける。
 * `~/a/b/` → `{dir: '~/a/', name: 'b/'}`
 */
export function splitForDisplay(path) {
  const p = String(path ?? '');
  const body = p.endsWith('/') ? p.slice(0, -1) : p;
  const cut = body.lastIndexOf('/');
  return cut < 0 ? { dir: '', name: p } : { dir: p.slice(0, cut + 1), name: p.slice(cut + 1) };
}

// remotes.js — リモート接続の状態（純粋, FR-20）。
//
// - 最近使った接続先と、接続先ごとに最後に開いた場所（localStorage に保存）
// - 接続先ごとの「書き込みを許可」の写し（真実源は Rust。既定は閲覧のみで、
//   アプリを終えると忘れる＝保存しない）
// - 接続画面の候補（最近 → 接続中 → ~/.ssh/config）の並べ方
//
// UI は remoteview.js、接続そのものは backend.js → Rust remote.rs。

import { isValidHost, parseRemote } from './remotepath.js';
import { parseRemoteSpec } from './remotespec.js';

export const STORAGE_KEY = 'tana.remotes';
export const MAX_RECENT = 10;

/**
 * @param {{recent?: string[], lastPath?: Record<string,string>}} [initial]
 */
export function createRemotes(initial = {}) {
  let recent = sanitizeRecent(initial.recent);
  let lastPath = sanitizeLastPath(initial.lastPath);
  const writable = new Map();
  const subs = new Set();
  const emit = () => subs.forEach((f) => f());

  return {
    recent: () => recent.slice(),
    lastPath: (host) => lastPath[host] || '',
    /** 開いた接続先を最近の先頭へ（重複は除き MAX_RECENT 件まで）。 */
    touch(host, path) {
      if (!isValidHost(host)) return;
      recent = [host, ...recent.filter((h) => h !== host)].slice(0, MAX_RECENT);
      if (typeof path === 'string' && path) lastPath = { ...lastPath, [host]: path };
      emit();
    },
    forget(host) {
      recent = recent.filter((h) => h !== host);
      lastPath = Object.fromEntries(Object.entries(lastPath).filter(([h]) => h !== host));
      emit();
    },
    isWritable: (host) => writable.get(host) === true,
    setWritable(host, on) {
      writable.set(host, on === true);
      emit();
    },
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    toJSON: () => ({ recent: recent.slice(), lastPath: { ...lastPath } }),
    /**
     * 最近の接続先を置き換える（別ウィンドウの変更を取り込む）。書き込み許可は
     * ウィンドウごとの同意なので引き継がない。同じ内容なら何もしない
     */
    replace(data) {
      const o = data || {};
      const r = sanitizeRecent(o.recent);
      const lp = sanitizeLastPath(o.lastPath);
      if (JSON.stringify([r, lp]) === JSON.stringify([recent, lastPath])) return;
      recent = r;
      lastPath = lp;
      emit();
    },
  };
}

function sanitizeRecent(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const h of list) {
    if (isValidHost(h) && !out.includes(h)) out.push(h);
  }
  return out.slice(0, MAX_RECENT);
}

function sanitizeLastPath(obj) {
  const out = {};
  if (!obj || typeof obj !== 'object') return out;
  for (const [h, p] of Object.entries(obj)) {
    if (isValidHost(h) && typeof p === 'string') out[h] = p;
  }
  return out;
}

/**
 * 接続画面の候補を並べる: 最近使った → 接続中 → ~/.ssh/config（重複は先勝ち）。
 * @param {{recent?: string[], connected?: string[], configured?: string[]}} src
 * @returns {Array<{host: string, source: 'recent'|'connected'|'config'}>}
 */
export function hostCandidates({ recent = [], connected = [], configured = [] } = {}) {
  const out = [];
  const seen = new Set();
  const add = (list, source) => {
    for (const host of list || []) {
      if (!isValidHost(host) || seen.has(host)) continue;
      seen.add(host);
      out.push({ host, source });
    }
  };
  add(recent, 'recent');
  add(connected, 'connected');
  add(configured, 'config');
  return out;
}

/**
 * 接続画面の入力（接続先・パス）から開く場所の URI を作る。
 * パスが空なら相手のホーム、`~/x` はホーム基準、それ以外は絶対パスとして扱う。
 * @returns {string|null} 接続先が不正なら null
 */
export function targetUri(host, path) {
  const h = String(host || '').trim();
  if (!isValidHost(h)) return null;
  let p = String(path || '').trim();
  if (!p || p === '~') return `sftp://${h}`;
  if (p.startsWith('~/')) return `sftp://${h}/${p}`;
  if (!p.startsWith('/')) p = `/~/${p}`; // 相対はホーム基準（ssh/sftp の慣習）
  return `sftp://${h}${p}`;
}

/**
 * 接続画面の 2 つの欄（接続先・パス）を読む。どちらかに `ssh://host/path` や `host:/path` の
 * 1 行指定（remotespec.js）が貼られていれば、接続先とパスに分けて返す。
 * パス欄の指定を優先し、接続先欄の指定はパスが空のときだけ既存のパス欄を残す。
 * @param {string} hostText 接続先欄
 * @param {string} pathText パス欄
 * @returns {{host: string, path: string, fromSpec: boolean} | {error: string}}
 *   fromSpec は 1 行指定を読んで分けたとき true（欄を書き換える合図）
 */
export function splitRemoteInput(hostText, pathText) {
  const hostIn = String(hostText || '').trim();
  const pathIn = String(pathText || '');
  const fromPath = parseRemoteSpec(pathIn);
  if (fromPath) {
    if (fromPath.error) return { error: fromPath.error };
    return { host: fromPath.host, path: fromPath.path, fromSpec: true };
  }
  const fromHost = parseRemoteSpec(hostIn);
  if (fromHost) {
    if (fromHost.error) return { error: fromHost.error };
    return { host: fromHost.host, path: fromHost.path || pathIn, fromSpec: true };
  }
  return { host: hostIn, path: pathIn, fromSpec: false };
}

export function loadStoredRemotes(storage = globalThis.localStorage) {
  try {
    const raw = storage && storage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function storeRemotes(data, storage = globalThis.localStorage) {
  try {
    if (storage) storage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // 保存できなくても動作は続ける
  }
}

// ===== 接続先（ssh ホスト / WSL）と、その説明 =====
// リモート接続画面の「接続先」は ssh ホストと（Windows では）WSL のディストロを同じ一覧に並べる。
// 選んだ値は文字列で持つ: `ssh:<host>` / `wsl:<distro>` / `other`（別のホストを入力）。

export const OTHER_DEST = 'other';

/** 接続先の値を作る。 */
export const sshDest = (host) => `ssh:${host}`;
export const wslDest = (distro) => `wsl:${distro}`;

/**
 * 接続先の値を読む。
 * @param {string} value select の値
 * @param {string} [otherHost] 「別のホストを入力…」のときの入力欄
 * @returns {{kind: 'ssh', host: string} | {kind: 'wsl', distro: string} | {kind: 'other', host: string}}
 */
export function parseDest(value, otherHost = '') {
  const v = String(value || '');
  if (v.startsWith('ssh:')) return { kind: 'ssh', host: v.slice(4) };
  if (v.startsWith('wsl:')) return { kind: 'wsl', distro: v.slice(4) };
  return { kind: 'other', host: String(otherHost || '').trim() };
}

/**
 * 接続先の一覧を作る: ssh ホスト（最近 → 接続中 → ~/.ssh/config、重複は先勝ち）と
 * WSL のディストロ。`extra` は一覧に無いが選ばせたい ssh ホスト（呼び出し元・貼り付けの指定）で、先頭に足す。
 * @returns {{ssh: Array<{host: string, source: string}>, wsl: string[]}}
 */
export function destinationList({
  recent = [],
  connected = [],
  configured = [],
  wsl = [],
  extra = [],
} = {}) {
  const ssh = hostCandidates({ recent, connected, configured });
  const known = new Set(ssh.map((c) => c.host));
  const added = [];
  for (const h of extra || []) {
    if (isValidHost(h) && !known.has(h)) {
      known.add(h);
      added.push({ host: h, source: 'extra' });
    }
  }
  const distros = [];
  for (const d of wsl || []) {
    if (typeof d === 'string' && d.trim() && !distros.includes(d.trim())) distros.push(d.trim());
  }
  return { ssh: [...added, ...ssh], wsl: distros };
}

/**
 * 選んだ接続先についての 1 行の説明（フォームの下に出す）。
 * @param {ReturnType<typeof parseDest>} dest
 */
export function destinationHint(dest) {
  if (dest && (dest.kind === 'ssh' || dest.kind === 'other') && dest.host) {
    return `パスワード入力なしで ssh ${dest.host} できること（鍵認証・ssh-agent など）が前提です。相手側へのインストールは要りません。`;
  }
  if (dest && dest.kind === 'wsl') {
    return `Windows 上の WSL（${dest.distro}）の中を開きます（\\\\wsl$ 経由。ssh は使いません）。`;
  }
  return '~/.ssh/config の Host 名、または user@host を入力してください。';
}

/**
 * WSL の中のパスを、Windows から見た `//wsl$/<distro>/…` に直す。
 * 空欄・`~` はホーム、`~/x` と相対パスはホーム基準、`/x` はそのまま。`.`/`..` は解いておく。
 * @param {string} distro
 * @param {string} path 入力されたパス
 * @param {string} home ディストロのホーム（`/home/you`）。`~` 系を使わないなら空でよい
 * @returns {string|null} ホームが要るのに分からなければ null
 */
export function wslUncPath(distro, path, home) {
  const d = String(distro || '').trim();
  if (!d) return null;
  let p = String(path || '').trim();
  if (!p.startsWith('/')) {
    if (!home) return null;
    if (p === '~') p = '';
    else if (p.startsWith('~/')) p = p.slice(2);
    p = `${home}/${p}`;
  }
  const out = [];
  for (const seg of p.split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') out.pop();
    else out.push(seg);
  }
  return `//wsl$/${d}${out.length ? '/' + out.join('/') : ''}`;
}

/** WSL のパス表記で、ホームが要るか（空欄・`~`・`~/x`・相対）。 */
export function wslNeedsHome(path) {
  return !String(path || '')
    .trim()
    .startsWith('/');
}

/**
 * 接続先で最後に開いた場所を、パス欄に入れる形で返す（`sftp://h/home/me/x` → `/home/me/x`）。
 * 保存値が URI でなければそのまま。
 */
export function lastPathText(stored) {
  const s = String(stored || '');
  const r = parseRemote(s);
  if (r) return r.path === '/~' ? '~' : r.path.startsWith('/~/') ? r.path.slice(1) : r.path;
  return s;
}

/**
 * Windows から見た WSL のパス（`//wsl$/<distro>/…`・`\\wsl.localhost\<distro>\…`）を、
 * ディストロ名と WSL の中のパスに分ける。WSL のパスでなければ null。
 * @returns {{distro: string, path: string} | null} path は `/abs`（ディストロ直下は `/`）
 */
export function wslDistroOf(dir) {
  const s = String(dir || '').replace(/\\/g, '/');
  const m = /^\/\/(?:wsl\$|wsl\.localhost)\/([^/]+)(\/.*)?$/i.exec(s);
  if (!m) return null;
  const rest = (m[2] || '/').replace(/\/+$/, '');
  return { distro: m[1], path: rest || '/' };
}

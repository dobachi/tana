import { describe, it, expect, vi } from 'vitest';
import {
  createRemotes,
  hostCandidates,
  targetUri,
  splitRemoteInput,
  loadStoredRemotes,
  storeRemotes,
  STORAGE_KEY,
  MAX_RECENT,
  parseDest,
  sshDest,
  wslDest,
  OTHER_DEST,
  destinationList,
  destinationHint,
  wslUncPath,
  wslNeedsHome,
  lastPathText,
  wslDistroOf,
} from '../core/remotes.js';

describe('createRemotes', () => {
  it('touch で最近の先頭へ（重複なし）と最後の場所を記録', () => {
    const r = createRemotes();
    r.touch('a', 'sftp://a/x');
    r.touch('b');
    r.touch('a', 'sftp://a/y');
    expect(r.recent()).toEqual(['a', 'b']);
    expect(r.lastPath('a')).toBe('sftp://a/y');
    expect(r.lastPath('b')).toBe('');
  });
  it('最近は上限件数まで', () => {
    const r = createRemotes();
    for (let i = 0; i < MAX_RECENT + 3; i++) r.touch(`h${i}`);
    expect(r.recent()).toHaveLength(MAX_RECENT);
    expect(r.recent()[0]).toBe(`h${MAX_RECENT + 2}`);
  });
  it('不正な接続先は記録しない', () => {
    const r = createRemotes();
    r.touch('-oX');
    r.touch('a b');
    expect(r.recent()).toEqual([]);
  });
  it('forget で最近と最後の場所を消す', () => {
    const r = createRemotes({ recent: ['a', 'b'], lastPath: { a: 'sftp://a/x' } });
    r.forget('a');
    expect(r.recent()).toEqual(['b']);
    expect(r.lastPath('a')).toBe('');
  });
  it('書き込み許可は既定 false。保存対象に含めない', () => {
    const r = createRemotes();
    expect(r.isWritable('a')).toBe(false);
    r.setWritable('a', true);
    expect(r.isWritable('a')).toBe(true);
    expect(JSON.stringify(r.toJSON())).not.toContain('writable');
    r.setWritable('a', false);
    expect(r.isWritable('a')).toBe(false);
  });
  it('変更を購読者へ通知し、解除できる', () => {
    const r = createRemotes();
    const fn = vi.fn();
    const off = r.subscribe(fn);
    r.touch('a');
    r.setWritable('a', true);
    off();
    r.touch('b');
    expect(fn).toHaveBeenCalledTimes(2);
  });
  it('壊れた保存値を捨てる', () => {
    const r = createRemotes({
      recent: ['ok', 3, '-bad', 'ok'],
      lastPath: { ok: 1, x: 'sftp://x/' },
    });
    expect(r.recent()).toEqual(['ok']);
    expect(r.lastPath('ok')).toBe('');
    expect(r.lastPath('x')).toBe('sftp://x/');
    expect(createRemotes({ recent: 'nope', lastPath: null }).recent()).toEqual([]);
  });
});

describe('hostCandidates', () => {
  it('最近 → 接続中 → ssh config の順で重複を除く', () => {
    expect(
      hostCandidates({ recent: ['b'], connected: ['a', 'b'], configured: ['c', 'a', '*.x'] }),
    ).toEqual([
      { host: 'b', source: 'recent' },
      { host: 'a', source: 'connected' },
      { host: 'c', source: 'config' },
    ]);
    expect(hostCandidates()).toEqual([]);
  });
});

describe('targetUri', () => {
  it('空・~ はホーム', () => {
    expect(targetUri('k16', '')).toBe('sftp://k16');
    expect(targetUri(' k16 ', ' ~ ')).toBe('sftp://k16');
  });
  it('~/x と相対はホーム基準、絶対はそのまま', () => {
    expect(targetUri('k16', '~/notes')).toBe('sftp://k16/~/notes');
    expect(targetUri('k16', 'notes')).toBe('sftp://k16/~/notes');
    expect(targetUri('k16', '/etc')).toBe('sftp://k16/etc');
  });
  it('接続先が不正なら null', () => {
    expect(targetUri('', '/x')).toBeNull();
    expect(targetUri('-oX', '/x')).toBeNull();
  });
});

describe('splitRemoteInput', () => {
  it('1 行指定が無ければそのまま（接続先は trim）', () => {
    expect(splitRemoteInput(' k16 ', '~/notes')).toEqual({
      host: 'k16',
      path: '~/notes',
      fromSpec: false,
    });
    expect(splitRemoteInput('', '')).toEqual({ host: '', path: '', fromSpec: false });
  });
  it('パス欄の ssh:// / sftp:// / remote:// を接続先とパスに分ける', () => {
    for (const scheme of ['ssh', 'sftp', 'remote']) {
      expect(splitRemoteInput('', `${scheme}://k16/home/me/notes`)).toEqual({
        host: 'k16',
        path: '/home/me/notes',
        fromSpec: true,
      });
    }
    expect(splitRemoteInput('', 'remote://dobachi@k16/srv/')).toEqual({
      host: 'dobachi@k16',
      path: '/srv/',
      fromSpec: true,
    });
    expect(splitRemoteInput('', 'ssh://k16')).toEqual({ host: 'k16', path: '', fromSpec: true });
    expect(splitRemoteInput('', 'ssh://k16/~/x')).toEqual({
      host: 'k16',
      path: '~/x',
      fromSpec: true,
    });
  });
  it('パス欄の scp 形（host:/path）も分け、飾りは外す', () => {
    expect(splitRemoteInput('', 'me@k16:/srv/data')).toEqual({
      host: 'me@k16',
      path: '/srv/data',
      fromSpec: true,
    });
    expect(splitRemoteInput('', '`ssh://k16/a b`')).toEqual({
      host: 'k16',
      path: '/a b',
      fromSpec: true,
    });
  });
  it('パス欄の指定は接続先欄より優先する', () => {
    expect(splitRemoteInput('other', 'ssh://k16/srv')).toEqual({
      host: 'k16',
      path: '/srv',
      fromSpec: true,
    });
  });
  it('接続先欄に貼った指定も読む。パスが無ければパス欄を残す', () => {
    expect(splitRemoteInput('ssh://k16/srv', '~/x')).toEqual({
      host: 'k16',
      path: '/srv',
      fromSpec: true,
    });
    expect(splitRemoteInput('ssh://k16', '~/x')).toEqual({
      host: 'k16',
      path: '~/x',
      fromSpec: true,
    });
    expect(splitRemoteInput('k16:/srv', '')).toEqual({ host: 'k16', path: '/srv', fromSpec: true });
  });
  it('ポート指定は断る（どちらの欄でも）', () => {
    expect(splitRemoteInput('', 'ssh://k16:2222/x')).toEqual({
      error: expect.stringContaining('ポート 2222'),
    });
    expect(splitRemoteInput('ssh://k16:2222', '')).toEqual({
      error: expect.stringContaining('ポート 2222'),
    });
  });
  it('普通のパスや user@host を指定と誤読しない', () => {
    expect(splitRemoteInput('me@k16', '/etc')).toEqual({
      host: 'me@k16',
      path: '/etc',
      fromSpec: false,
    });
    expect(splitRemoteInput('k16', 'C:/x')).toEqual({ host: 'k16', path: 'C:/x', fromSpec: false });
    expect(splitRemoteInput('k16', 'Note: /x')).toEqual({
      host: 'k16',
      path: 'Note: /x',
      fromSpec: false,
    });
  });
});

describe('load/store', () => {
  function memStorage() {
    const m = new Map();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  }
  it('往復できる', () => {
    const s = memStorage();
    storeRemotes({ recent: ['a'], lastPath: {} }, s);
    expect(loadStoredRemotes(s)).toEqual({ recent: ['a'], lastPath: {} });
  });
  it('壊れた JSON・例外は空に倒す', () => {
    const s = memStorage();
    s.setItem(STORAGE_KEY, '{');
    expect(loadStoredRemotes(s)).toEqual({});
    const bad = {
      getItem: () => {
        throw new Error('x');
      },
      setItem: () => {
        throw new Error('x');
      },
    };
    expect(loadStoredRemotes(bad)).toEqual({});
    expect(() => storeRemotes({}, bad)).not.toThrow();
  });
});

describe('接続先の値', () => {
  it('ssh / wsl / other を読み分ける', () => {
    expect(parseDest(sshDest('me@k16'))).toEqual({ kind: 'ssh', host: 'me@k16' });
    expect(parseDest(wslDest('Ubuntu'))).toEqual({ kind: 'wsl', distro: 'Ubuntu' });
    expect(parseDest(OTHER_DEST, '  box ')).toEqual({ kind: 'other', host: 'box' });
    expect(parseDest(undefined)).toEqual({ kind: 'other', host: '' });
  });
});

describe('destinationList', () => {
  it('ssh は 指定 → 最近 → 接続中 → config の順で重複なし、WSL は別に並ぶ', () => {
    const r = destinationList({
      recent: ['a', 'b'],
      connected: ['b', 'c'],
      configured: ['c', 'd'],
      wsl: ['Ubuntu', ' Ubuntu ', '', 'Debian'],
      extra: ['x', 'a', '-bad'],
    });
    expect(r.ssh.map((c) => `${c.host}:${c.source}`)).toEqual([
      'x:extra',
      'a:recent',
      'b:recent',
      'c:connected',
      'd:config',
    ]);
    expect(r.wsl).toEqual(['Ubuntu', 'Debian']);
  });

  it('何も無ければ空', () => {
    expect(destinationList()).toEqual({ ssh: [], wsl: [] });
  });
});

describe('destinationHint', () => {
  it('ssh（と打ったホスト）は鍵認証の前提を、そのホスト名で言う', () => {
    expect(destinationHint({ kind: 'ssh', host: 'k16' })).toContain(
      'パスワード入力なしで ssh k16 できること',
    );
    expect(destinationHint({ kind: 'other', host: 'me@box' })).toContain('ssh me@box');
  });
  it('WSL は ssh を使わないことを言う', () => {
    const t = destinationHint({ kind: 'wsl', distro: 'Ubuntu' });
    expect(t).toContain('WSL（Ubuntu）');
    expect(t).toContain('\\\\wsl$');
    expect(t).toContain('ssh は使いません');
  });
  it('ホスト未入力なら入力を促す', () => {
    expect(destinationHint({ kind: 'other', host: '' })).toContain('user@host');
    expect(destinationHint(null)).toContain('~/.ssh/config');
  });
});

describe('wslUncPath', () => {
  const home = '/home/me';
  it.each([
    ['', '//wsl$/U/home/me'],
    ['~', '//wsl$/U/home/me'],
    ['~/', '//wsl$/U/home/me'],
    ['~/work/a', '//wsl$/U/home/me/work/a'],
    ['work', '//wsl$/U/home/me/work'],
    ['/etc/', '//wsl$/U/etc'],
    ['/', '//wsl$/U'],
    ['/a/./b/../c', '//wsl$/U/a/c'],
    ['~/../../..', '//wsl$/U'],
  ])('%s → %s', (path, want) => {
    expect(wslUncPath('U', path, home)).toBe(want);
  });
  it('ホームが要るのに無ければ null、ディストロが空なら null', () => {
    expect(wslUncPath('U', '~/x', '')).toBeNull();
    expect(wslUncPath('U', '/x', '')).toBe('//wsl$/U/x');
    expect(wslUncPath('', '/x', home)).toBeNull();
  });
  it('wslNeedsHome は絶対パス以外', () => {
    expect(wslNeedsHome('')).toBe(true);
    expect(wslNeedsHome('~/x')).toBe(true);
    expect(wslNeedsHome('x')).toBe(true);
    expect(wslNeedsHome(' /x')).toBe(false);
  });
});

describe('wslDistroOf', () => {
  it.each([
    ['//wsl$/Ubuntu/home/me', { distro: 'Ubuntu', path: '/home/me' }],
    ['//wsl$/Ubuntu', { distro: 'Ubuntu', path: '/' }],
    ['//wsl$/Ubuntu/', { distro: 'Ubuntu', path: '/' }],
    ['\\\\wsl.localhost\\Debian\\srv\\x\\', { distro: 'Debian', path: '/srv/x' }],
    ['//WSL$/U/a', { distro: 'U', path: '/a' }],
  ])('%s', (dir, want) => {
    expect(wslDistroOf(dir)).toEqual(want);
  });
  it('WSL でなければ null', () => {
    expect(wslDistroOf('C:/Users')).toBeNull();
    expect(wslDistroOf('//server/share')).toBeNull();
    expect(wslDistroOf('sftp://k16/x')).toBeNull();
    expect(wslDistroOf(null)).toBeNull();
  });
});

describe('lastPathText', () => {
  it('保存した URI をパス欄の形に戻す', () => {
    expect(lastPathText('sftp://k16/home/me/x')).toBe('/home/me/x');
    expect(lastPathText('sftp://k16/~/x')).toBe('~/x');
    expect(lastPathText('sftp://k16/~')).toBe('~');
    expect(lastPathText('sftp://k16')).toBe('');
    expect(lastPathText('')).toBe('');
    expect(lastPathText('/plain')).toBe('/plain');
  });
});

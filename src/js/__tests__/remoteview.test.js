import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createRemoteView } from '../core/remoteview.js';
import { createRemotes } from '../core/remotes.js';

const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

function setup(over = {}) {
  const remotes = over.remotes || createRemotes({ recent: ['k16'] });
  const deps = {
    remotes,
    getConfiguredHosts: vi.fn(async () => ['cfg1', 'k16']),
    getSessions: vi.fn(async () => over.sessions || []),
    getWslDistros: vi.fn(async () => over.wsl || []),
    wslHome: vi.fn(async () => '/home/me'),
    listDir: over.listDir || vi.fn(async () => []),
    onOpen: over.onOpen || vi.fn(async () => {}),
    onOpenLocal: over.onOpenLocal || vi.fn(async () => {}),
    onDisconnect: vi.fn(async () => {}),
    onSetWritable: vi.fn(async (h, on) => remotes.setWritable(h, on)),
    debounce: 0,
  };
  const view = createRemoteView(deps);
  return { view, deps, remotes };
}

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const key = (el, k, opts = {}) =>
  el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...opts }));
const type = (el, value) => {
  el.value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
};
const choose = (value) => {
  $('.remote-dest').value = value;
  $('.remote-dest').dispatchEvent(new Event('change'));
};
const suggestions = () => $$('.remote-suggest li').map((li) => li.title);

describe('remoteview: 画面の構成（Fude と同じ「開く／接続中」）', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('見出しは「リモート接続」、説明・「開く」「接続中」の順に並ぶ', async () => {
    const { view } = setup();
    view.open();
    await flush();
    expect($('.remote-title').textContent).toBe('リモート接続');
    expect($('.remote-lead').textContent).toContain('WSL');
    expect($$('.remote-subtitle').map((h) => h.textContent)).toEqual(['開く', '接続中']);
    expect($$('.remote-field-label').map((l) => l.textContent)).toEqual(['接続先', 'パス']);
    expect($('.remote-key-hint').textContent).toContain('Tab で補完');
    expect($('.remote-note')).toBeNull();
  });

  it('接続先は選択式: ssh ホスト（最近 → ssh config, 重複なし）→ WSL → 別のホスト', async () => {
    const { view } = setup({ wsl: ['Ubuntu'] });
    view.open();
    await flush();
    const groups = $$('.remote-dest optgroup').map((g) => g.label);
    expect(groups).toEqual(['ssh ホスト', 'WSL（この PC）']);
    const opts = $$('.remote-dest option').map((o) => [o.value, o.textContent]);
    expect(opts).toEqual([
      ['ssh:k16', 'k16'],
      ['ssh:cfg1', 'cfg1'],
      ['wsl:Ubuntu', 'WSL（Ubuntu）'],
      ['other', '別のホストを入力…'],
    ]);
  });

  it('開くと最近の接続先が選ばれ、書き込みは既定オフ、パス欄にフォーカス', async () => {
    const { view } = setup();
    view.open();
    await flush();
    expect($('.remote-dest').value).toBe('ssh:k16');
    expect($('.remote-host-input').style.display).toBe('none');
    expect($('.remote-write-option input').checked).toBe(false);
    expect(document.activeElement).toBe($('.remote-path-input'));
    expect($('.remote-dest-hint').textContent).toContain('ssh k16 できること');
  });

  it('接続先が何も無ければ「別のホストを入力…」で始まり、入力欄にフォーカス', async () => {
    const { view } = setup({ remotes: createRemotes() });
    view.open();
    expect($('.remote-dest').value).toBe('other');
    expect($('.remote-host-input').style.display).toBe('');
    expect(document.activeElement).toBe($('.remote-host-input'));
    expect($('.remote-dest-hint').textContent).toContain('~/.ssh/config');
  });

  it('接続先を選び直すと、その接続先で最後に開いた場所と書き込み許可が入る', async () => {
    const remotes = createRemotes({
      recent: ['k16', 'cfg1'],
      lastPath: { cfg1: 'sftp://cfg1/srv/data' },
    });
    remotes.setWritable('cfg1', true);
    const { view } = setup({ remotes });
    view.open();
    await flush();
    choose('ssh:cfg1');
    expect($('.remote-path-input').value).toBe('/srv/data');
    expect($('.remote-write-option input').checked).toBe(true);
  });
});

describe('remoteview: ssh で開く', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('Enter で開く。URI と書き込み許可を渡し、成功で閉じる', async () => {
    const { view, deps } = setup();
    view.open();
    await flush();
    $('.remote-path-input').value = '~/notes';
    $('.remote-write-option input').checked = true;
    key($('.remote-path-input'), 'Enter');
    await flush();
    expect(deps.onOpen).toHaveBeenCalledWith('sftp://k16/~/notes', {
      host: 'k16',
      writable: true,
    });
    expect(view.isOpen()).toBe(false);
  });

  it('「別のホストを入力…」で打ったホストへ開ける（Enter でパス欄へ進む）', async () => {
    const { view, deps } = setup();
    view.open();
    await flush();
    choose('other');
    expect(document.activeElement).toBe($('.remote-host-input'));
    type($('.remote-host-input'), 'me@box');
    expect($('.remote-dest-hint').textContent).toContain('ssh me@box');
    key($('.remote-host-input'), 'Enter');
    expect(document.activeElement).toBe($('.remote-path-input'));
    $('.remote-open').click();
    await flush();
    expect(deps.onOpen).toHaveBeenCalledWith('sftp://me@box', { host: 'me@box', writable: false });
  });

  it('失敗したら閉じずに理由を出す', async () => {
    const onOpen = vi.fn(async () => {
      throw new Error('k16 に接続できません（Permission denied）');
    });
    const { view } = setup({ onOpen });
    view.open();
    await flush();
    $('.remote-open').click();
    await flush();
    expect(view.isOpen()).toBe(true);
    expect($('.remote-message').textContent).toContain('Permission denied');
    expect($('.remote-message').classList.contains('error')).toBe(true);
    expect($('.remote-open').disabled).toBe(false);
  });

  it('別のホストが空・不正なら開かずに促す', async () => {
    const { view, deps } = setup({ remotes: createRemotes() });
    view.open();
    await flush();
    choose('other');
    $('.remote-host-input').value = '-oProxyCommand=x';
    $('.remote-open').click();
    await flush();
    expect(deps.onOpen).not.toHaveBeenCalled();
    expect($('.remote-message').textContent).toContain('接続先');
  });

  it('パス欄に 1 行指定を貼ると接続先（一覧に無ければ足す）とパスに分かれる', async () => {
    const { view } = setup();
    view.open();
    await flush();
    const pathEl = $('.remote-path-input');
    type(pathEl, 'remote://dobachi@k16/home/dobachi/notes/');
    expect($('.remote-dest').value).toBe('ssh:dobachi@k16');
    expect(pathEl.value).toBe('/home/dobachi/notes/');
    expect($('.remote-message').textContent).toContain('1 行指定');
    expect($('.remote-message').classList.contains('error')).toBe(false);
  });

  it('別のホスト欄に 1 行指定を貼っても分かれ、書き込み許可はその接続先の値になる', async () => {
    const remotes = createRemotes({ recent: ['other1'] });
    remotes.setWritable('k16', true);
    const { view } = setup({ remotes });
    view.open();
    await flush();
    choose('other');
    type($('.remote-host-input'), 'k16:/srv/data');
    expect($('.remote-dest').value).toBe('ssh:k16');
    expect($('.remote-host-input').value).toBe('');
    expect($('.remote-path-input').value).toBe('/srv/data');
    expect($('.remote-write-option input').checked).toBe(true);
  });

  it('接続先が無くても、パス欄の 1 行指定だけで開ける', async () => {
    const { view, deps } = setup({ remotes: createRemotes() });
    view.open();
    await flush();
    $('.remote-path-input').value = 'ssh://k16/home/me/notes';
    key($('.remote-path-input'), 'Enter');
    await flush();
    expect(deps.onOpen).toHaveBeenCalledWith('sftp://k16/home/me/notes', {
      host: 'k16',
      writable: false,
    });
    expect(view.isOpen()).toBe(false);
  });

  it('ポート付きの指定は開かずに断る', async () => {
    const { view, deps } = setup();
    view.open();
    await flush();
    $('.remote-path-input').value = 'ssh://k16:2222/x';
    $('.remote-open').click();
    await flush();
    expect(deps.onOpen).not.toHaveBeenCalled();
    expect($('.remote-message').textContent).toContain('ポート 2222');
    expect($('.remote-message').classList.contains('error')).toBe(true);
    expect(view.isOpen()).toBe(true);
  });

  it('initial で接続先（一覧に無くても）と場所を入れて始められる', async () => {
    const { view } = setup();
    view.open({ host: 'elsewhere', path: '/srv' });
    await flush();
    expect($('.remote-dest').value).toBe('ssh:elsewhere');
    expect($('.remote-path-input').value).toBe('/srv');
  });
});

describe('remoteview: WSL', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('WSL を選ぶと説明が変わり、書き込み許可は出さない', async () => {
    const { view } = setup({ wsl: ['Ubuntu'] });
    view.open();
    await flush();
    choose('wsl:Ubuntu');
    expect($('.remote-dest-hint').textContent).toContain('WSL（Ubuntu）');
    expect($('.remote-dest-hint').textContent).toContain('ssh は使いません');
    expect($('.remote-write-option').style.display).toBe('none');
  });

  it('WSL の ~/x はホームを問い合わせて //wsl$ の手元パスで開く', async () => {
    const { view, deps } = setup({ wsl: ['Ubuntu'] });
    view.open();
    await flush();
    choose('wsl:Ubuntu');
    $('.remote-path-input').value = '~/work';
    key($('.remote-path-input'), 'Enter');
    await flush();
    expect(deps.wslHome).toHaveBeenCalledWith('Ubuntu');
    expect(deps.onOpenLocal).toHaveBeenCalledWith('//wsl$/Ubuntu/home/me/work', {
      distro: 'Ubuntu',
    });
    expect(deps.onOpen).not.toHaveBeenCalled();
    expect(view.isOpen()).toBe(false);
  });

  it('WSL の絶対パスはホームを聞かずに開く', async () => {
    const { view, deps } = setup({ wsl: ['Ubuntu'] });
    view.open({ wsl: 'Ubuntu', path: '/etc' });
    await flush();
    expect($('.remote-dest').value).toBe('wsl:Ubuntu');
    key($('.remote-path-input'), 'Enter');
    await flush();
    expect(deps.wslHome).not.toHaveBeenCalled();
    expect(deps.onOpenLocal).toHaveBeenCalledWith('//wsl$/Ubuntu/etc', { distro: 'Ubuntu' });
  });

  it('ホームが分からなければ閉じずに理由を出す', async () => {
    const { view, deps } = setup({ wsl: ['Ubuntu'] });
    deps.wslHome.mockRejectedValue(new Error('WSL（Ubuntu）を起動できませんでした'));
    view.open({ wsl: 'Ubuntu' });
    await flush();
    $('.remote-open').click();
    await flush();
    expect(view.isOpen()).toBe(true);
    expect($('.remote-message').textContent).toContain('起動できません');
  });
});

describe('remoteview: パスの補完', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  const entries = [
    { name: 'notes', is_dir: true },
    { name: 'nodes.txt', is_dir: false },
    { name: '.cache', is_dir: true },
    { name: 'work', is_dir: true },
  ];

  it('入力中にそのフォルダの一覧から候補を出す（フォルダは / 付き）', async () => {
    const listDir = vi.fn(async () => entries);
    const { view } = setup({ listDir });
    view.open();
    await flush();
    type($('.remote-path-input'), '~/no');
    await flush();
    expect(listDir).toHaveBeenLastCalledWith('sftp://k16/~/');
    expect(suggestions()).toEqual(['~/notes/', '~/nodes.txt']);
    expect($('.remote-suggest-name').textContent).toBe('notes/');
    expect($('.remote-suggest-dir').textContent).toBe('~/');
  });

  it('Tab は共通部分まで補い、揃っていれば先頭を採る。フォルダなら次の階層を出す', async () => {
    const listDir = vi.fn(async (loc) =>
      loc.endsWith('notes/') ? [{ name: 'a.md', is_dir: false }] : entries,
    );
    const { view } = setup({ listDir });
    view.open();
    await flush();
    const pathEl = $('.remote-path-input');
    type(pathEl, '~/n');
    await flush();
    key(pathEl, 'Tab'); // ~/no まで補う
    expect(pathEl.value).toBe('~/no');
    await flush();
    key(pathEl, 'Tab'); // 揃わない → 先頭（~/notes/）
    expect(pathEl.value).toBe('~/notes/');
    await flush();
    expect(listDir).toHaveBeenLastCalledWith('sftp://k16/~/notes/');
    expect(suggestions()).toEqual(['~/notes/a.md']);
  });

  it('↑↓ で選び Enter で採る（開かない）。Esc は候補だけを閉じる', async () => {
    const { view, deps } = setup({ listDir: vi.fn(async () => entries) });
    view.open();
    await flush();
    const pathEl = $('.remote-path-input');
    type(pathEl, '');
    await flush();
    expect(suggestions()).toEqual(['notes/', 'work/', 'nodes.txt']);
    key(pathEl, 'ArrowDown');
    key(pathEl, 'ArrowDown');
    expect($('.remote-suggest li.active').title).toBe('work/');
    key(pathEl, 'Enter');
    expect(pathEl.value).toBe('work/');
    expect(deps.onOpen).not.toHaveBeenCalled();
    await flush();
    key(pathEl, 'Escape');
    expect(suggestions()).toEqual([]);
    expect(view.isOpen()).toBe(true);
  });

  it('候補はマウスでも選べる', async () => {
    const { view } = setup({ listDir: vi.fn(async () => entries) });
    view.open();
    await flush();
    type($('.remote-path-input'), 'w');
    await flush();
    $('.remote-suggest li').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect($('.remote-path-input').value).toBe('work/');
  });

  it('画面を開いただけ（フォーカスだけ）では、未接続のホストへ一覧を取りに行かない', async () => {
    const listDir = vi.fn(async () => entries);
    const remotes = createRemotes({ recent: ['k16'], lastPath: { k16: 'sftp://k16/srv' } });
    const { view } = setup({ listDir, remotes });
    view.open();
    await flush();
    expect(listDir).not.toHaveBeenCalled();
  });

  it('接続中のホストならフォーカスだけで候補を出す', async () => {
    const listDir = vi.fn(async () => entries);
    const { view } = setup({ listDir, sessions: [{ host: 'k16', writable: false }] });
    view.open();
    await flush();
    $('.remote-path-input').blur();
    $('.remote-path-input').value = '';
    $('.remote-path-input').focus();
    await flush();
    expect(listDir).toHaveBeenCalled();
  });

  it('一覧が取れなくても、以前開いた場所は候補に出る', async () => {
    const remotes = createRemotes({ recent: ['k16'], lastPath: { k16: 'sftp://k16/srv/data' } });
    const listDir = vi.fn(async () => {
      throw new Error('接続できません');
    });
    const { view } = setup({ listDir, remotes });
    view.open();
    await flush();
    type($('.remote-path-input'), '/s');
    await flush();
    expect(suggestions()).toEqual(['/srv/data']);
  });

  it('WSL ではホームを解いた //wsl$ の一覧から候補を出す', async () => {
    const listDir = vi.fn(async () => entries);
    const { view } = setup({ listDir, wsl: ['Ubuntu'] });
    view.open({ wsl: 'Ubuntu' });
    await flush();
    type($('.remote-path-input'), '~/w');
    await flush();
    expect(listDir).toHaveBeenLastCalledWith('//wsl$/Ubuntu/home/me');
    expect(suggestions()).toEqual(['~/work/']);
  });
});

describe('remoteview: 接続中', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('行は 接続先・場所・書き込み許可・開く・切断', async () => {
    const remotes = createRemotes({ recent: ['k16'], lastPath: { k16: 'sftp://k16/home/me' } });
    const { view } = setup({ remotes, sessions: [{ host: 'k16', writable: false }] });
    view.open();
    await flush();
    const row = $('.remote-session');
    expect(row.querySelector('.remote-host').textContent).toBe('k16');
    expect(row.querySelector('.remote-session-path').textContent).toBe('/home/me');
    expect([...row.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['開く', '切断']);
  });

  it('書き込み許可の切替と切断ができる', async () => {
    const { view, deps, remotes } = setup({ sessions: [{ host: 'k16', writable: false }] });
    view.open();
    await flush();
    const cb = $('.remote-session .remote-writable input');
    cb.checked = true;
    cb.dispatchEvent(new Event('change'));
    await flush();
    expect(deps.onSetWritable).toHaveBeenCalledWith('k16', true);
    expect(remotes.isWritable('k16')).toBe(true);
    expect($('.remote-write-option input').checked).toBe(true);
    $('.remote-session-disconnect').click();
    await flush();
    expect(deps.onDisconnect).toHaveBeenCalledWith('k16');
  });

  it('「開く」はフォームにその接続先と場所を入れるだけで、すぐには開かない', async () => {
    const remotes = createRemotes({ recent: ['k16'], lastPath: { box: 'sftp://box/var/log' } });
    const { view, deps } = setup({ remotes, sessions: [{ host: 'box', writable: false }] });
    view.open();
    await flush();
    $('.remote-session-open').click();
    expect($('.remote-dest').value).toBe('ssh:box');
    expect($('.remote-path-input').value).toBe('/var/log');
    expect(document.activeElement).toBe($('.remote-path-input'));
    expect(deps.onOpen).not.toHaveBeenCalled();
  });

  it('接続が無ければその旨を出す', async () => {
    const { view } = setup();
    view.open();
    await flush();
    expect($('.remote-list').textContent).toContain('接続中のリモートはありません');
  });
});

describe('remoteview: 開閉', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('Esc で閉じ、キーを本体へ漏らさない', async () => {
    const { view } = setup();
    const outer = vi.fn();
    document.addEventListener('keydown', outer);
    view.open();
    await flush();
    key($('.remote-path-input'), 'j');
    expect(outer).not.toHaveBeenCalled();
    key($('.remote-path-input'), 'Escape');
    expect(view.isOpen()).toBe(false);
    document.removeEventListener('keydown', outer);
  });

  it('右上の × で閉じられる', async () => {
    const { view } = setup();
    view.open();
    await flush();
    $('.remote-box .modal-close').click();
    expect(view.isOpen()).toBe(false);
    expect($('.remote-overlay')).toBeNull();
  });

  it('toggle で開閉する', () => {
    const { view } = setup();
    view.toggle();
    expect(view.isOpen()).toBe(true);
    view.toggle();
    expect(view.isOpen()).toBe(false);
  });
});

// app.js — メインオーケストレーター (M1)
// 役割: 初期化、キーバインド、安全モード/ペイン/テーマと DOM の同期、
//        2ペインの実ファイル一覧表示とナビゲーション。

import { createSafeMode, MODE } from './core/safemode.js';
import { createPanes, PANE } from './core/panes.js';
import { createTheme, loadStoredTheme, storeTheme, THEMES, THEME_LABELS } from './core/theme.js';
import {
  createFontScale,
  loadStoredFontScale,
  storeFontScale,
  toPercent,
  fontScaleAction,
  wheelFontScaleAction,
} from './core/fontscale.js';
import { createFilePane } from './core/filepane.js';
import { createPreview } from './core/preview.js';
import {
  createPreviewPlacement,
  loadStoredPlacement,
  storePlacement,
} from './core/previewplacement.js';
import { createPreviewZoom, wheelZoomDir } from './core/previewzoom.js';
import { nextPreviewHeight, loadPreviewHeight, storePreviewHeight } from './core/previewresize.js';
import { createSortState, loadStoredSort, storeSort } from './core/sortstate.js';
import { SORT_KEYS, SORT_LABELS } from './core/sort.js';
import { loadSession, storeSession, createSessionSaver } from './core/session.js';
import { createToast } from './core/toast.js';
import { checkForUpdates } from './core/updater.js';
import {
  resolveInputPath,
  resolveStartDir,
  describeOpenError,
  parentPath,
} from './core/pathnav.js';
import { createSearch } from './core/searchview.js';
import {
  createWorkspaces,
  loadStoredWorkspaces,
  storeWorkspaces,
  sessionToLayout,
} from './core/workspaces.js';
import { createWorkspacesView } from './core/workspacesview.js';
import {
  initMenuBar,
  toggleMenuBar,
  focusMenuBar,
  openMenuByAccessKey,
  moveOpenMenu,
} from './core/menubar.js';
import { showMenu, isMenuVisible } from './core/menu.js';
import { createAltTap } from './core/menu-nav.js';
import { openSettings, closeSettings, isSettingsOpen } from './core/settings.js';
import { createFileOps } from './core/fileops.js';
import { createFileClipboard } from './core/clipboard.js';
import { createDragSession } from './core/dragdrop.js';
import { createOsDropTarget, createDragOut } from './core/osdragdrop.js';
import { FALLBACK_DRAG_ICON, dragOutLabel } from './core/osdnd.js';
import { buildEditMenuItems } from './core/editmenu.js';
import { PDF_EXT_ID, loadPdfPreview, storePdfPreview } from './core/pdfpreview.js';
import {
  buildFileMenuItems,
  buildEditExtraItems,
  buildGoMenuItems,
  buildFilterMenuItems,
  buildViewMenuItems,
  buildHelpMenuItems,
} from './core/appmenus.js';
import {
  VIEW,
  ICON_SIZES,
  ICON_SIZE_KEY,
  loadView,
  storeView,
  loadIconSize,
  storeIconSize,
  stepIconSize,
  thumbPxFor,
} from './core/iconview.js';
import { extOf, isFilterActive, parseExtList } from './core/entryfilter.js';
import {
  contextTargetOf,
  buildPlaceMenu,
  buildCrumbMenu,
  buildHeaderMenu,
  buildTabMenu,
  buildTabStripMenu,
  buildColumnsMenu,
  buildFavBookmarkMenu,
  buildFavFolderMenu,
  buildFavGroupMenu,
  buildTagMenu,
  buildFavBlankMenu,
  buildSearchHitMenu,
  buildPreviewMenu,
} from './core/contextmenus.js';
import { createConflictDialog } from './core/conflictdialog.js';
import { createInputDialog } from './core/inputdialog.js';
import { createNavHistory } from './core/navhistory.js';
import { createTabList } from './core/tabs.js';
import { isPrefixLeader, resolvePrefixAction } from './core/keyprefix.js';
import {
  createFavorites,
  loadStoredFavorites,
  storeFavorites,
  defaultBookmarkName,
} from './core/favorites.js';
import { createFavViewState, loadFavView, storeFavView } from './core/favarrange.js';
import {
  createExtApps,
  loadStoredExtApps,
  storeExtApps,
  pickByIndex,
  describeAppError,
  normalizeApp,
  validateApp,
  QUICK_SLOTS,
} from './core/extapps.js';
import {
  TARGET,
  NO_WSL,
  normalizeInfo,
  resolveAppTarget,
  resolveDefaultTarget,
  openLabel,
  loadStoredDefaultOpen,
  storeDefaultOpen,
} from './core/wsl.js';
import { createFavoritesView } from './core/favoritesview.js';
import {
  isRemote,
  remoteHost,
  remoteLabel,
  needsResolve,
  readOnlyHostAmong,
  readOnlyMessage,
  unknownHostKeyHost,
  hostKeyConfirmMessage,
} from './core/remotepath.js';
import {
  createRemotes,
  loadStoredRemotes,
  storeRemotes,
  targetUri,
  wslDistroOf,
} from './core/remotes.js';
import { parseRemoteSpec, prefillFromClipboard } from './core/remotespec.js';
import { createStorageSync, startupPlan } from './core/windowsync.js';
import { createRemoteView } from './core/remoteview.js';
import { createPlacesView } from './core/placesview.js';
import { createHelp } from './core/help.js';
import {
  homeDir,
  currentDir,
  parentDir,
  appVersion,
  getCliPath,
  listPlaces,
  searchDir,
  cancelSearch,
  dirSignature,
  copyPath,
  movePath,
  deleteToTrash,
  deletePermanent,
  uniqueName,
  renamePath,
  makeDir,
  makeFile,
  windowLabel,
  listenEvent,
  newWindow,
  takeOpenRequest,
  confirmDialog,
  isDesktop,
  readPreview,
  assetUrl,
  previewSrc,
  listDir,
  remoteDisconnect,
  remoteSessions,
  remoteSetWritable,
  remoteTrustHost,
  remoteHosts,
  remoteResolve,
  wslHome,
  remoteFetch,
  wslInfo,
  windowsPath,
  openInWindows,
  revealInWindows,
  appSupport,
  listInstalledApps,
  openWithDialog,
  pickProgramFile,
  readFileBytes,
  extensionStatus,
  installExtension,
  uninstallExtension,
  pathKinds,
  onOsDragDrop,
  startOsDrag,
  prepareDragOut,
  primaryButtonDown,
  takeCrashNotice,
  crashLogLocation,
  fudeAvailable,
  openRemoteInFude,
  thumbnailUrl,
} from './backend.js';
import {
  THUMBS_KEY,
  THUMB_PX,
  createThumbLoader,
  isThumbable,
  loadThumbnails,
  storeThumbnails,
} from './core/thumbs.js';
import { fudeHandoffUri } from './core/fudehandoff.js';
import { collapsePathText, maxPathCollapse } from './core/crumbfit.js';
import {
  KEYGUIDE_KEY,
  keyGuideItems,
  keyGuideVisible,
  loadKeyGuide,
  storeKeyGuide,
} from './core/keyguide.js';

const safemode = createSafeMode(MODE.SAFE);
const panes = createPanes(PANE.LEFT);
const theme = createTheme(loadStoredTheme());
const fontScale = createFontScale(loadStoredFontScale());
const toast = createToast();
const help = createHelp();
const resolveConflict = createConflictDialog();
const promptName = createInputDialog();
const favorites = createFavorites(loadStoredFavorites());
favorites.subscribe(() => storeFavorites(favorites.toJSON()));
// お気に入りの見せ方（並べ替え・まとめ方・タグの絞り込み・見出しの開閉）
const favViewState = createFavViewState(loadFavView());
favViewState.subscribe(() => storeFavView(favViewState.toJSON()));
const extApps = createExtApps(loadStoredExtApps());
extApps.subscribe(() => storeExtApps(extApps.list()));
// WSL 連携 (FR-13 の WSL 拡張)。実体は init() で Rust に問い合わせて差し替える。
// それまでは「使えない」= 従来どおり OS 既定の opener だけ、として振る舞う。
let wsl = { ...NO_WSL };
// 外部アプリまわりで使える機能（apps.rs）。取得前・取得失敗時は「使えない」に倒す。
let appCaps = { platform: '', openWithDialog: false };
let wslDefaultOpen = loadStoredDefaultOpen();
// リモート接続 (FR-20)。最近の接続先は保存、書き込み許可は保存しない（既定は閲覧のみ）。
const remotes = createRemotes(loadStoredRemotes());
remotes.subscribe(() => {
  storeRemotes(remotes.toJSON());
  syncPaneRemote(PANE.LEFT);
  syncPaneRemote(PANE.RIGHT);
});
const fileOps = createFileOps({
  canMutate: () => safemode.canMutate(),
  backend: {
    copyPath,
    movePath,
    deleteToTrash,
    deletePermanent,
    uniqueName,
    renamePath,
    makeDir,
    makeFile,
  },
  resolveConflict,
  promptName,
  confirm: confirmDialog,
  toast,
  refresh: refreshPanes,
  // 閲覧のみのリモート接続へは書き込まない（安全モードとは別のゲート, FR-20）
  writeBlocked: (paths) => {
    const host = readOnlyHostAmong(paths, remotes.isWritable);
    return host ? readOnlyMessage(host) : null;
  },
  noTrash: (entry) => isRemote(entry.path),
});

// ファイルクリップボード (FR-02): Ctrl+C コピー / Ctrl+X 切り取り / Ctrl+V 貼り付け。
// F5/F6 が「反対ペイン固定」なのに対し、こちらは任意の現在地へ貼れる汎用経路。
const fileClipboard = createFileClipboard();

// 各ペインの DOM 要素とファイルペイン・コントローラ
const filePanes = { left: null, right: null };

// ナビゲーション履歴 (FR-17): ペインごとの戻る/進む。dir 変化を onChange で
// 検知して積む。back/forward 起因の移動は再積みしないよう navSuppress で抑止。
const navHistory = { left: createNavHistory(), right: createNavHistory() };
const navLastDir = { left: null, right: null };
const navSuppress = { left: false, right: false };

/** dir 変化を履歴へ反映する（カーソル移動では呼ばれても dir 同一なので無視）。 */
function recordNav(pane, dir) {
  if (!dir || dir === navLastDir[pane]) return;
  navLastDir[pane] = dir;
  if (navSuppress[pane]) {
    navSuppress[pane] = false; // back/forward による移動は積まない
    return;
  }
  navHistory[pane].visit(dir);
}

// タブ (FR-08): ペインごとのタブ。各タブは dir + 表示状態(カーソル/選択)を持つ。
// タブ本体の状態は core/tabs.js（純粋）、読み込み/保存は filepane と結線する。
const paneTabs = { left: null, right: null };

function tabLabel(dir) {
  if (!dir) return '—';
  if (isRemote(dir)) {
    // リモートは接続先を前に付けて手元のタブと見分ける（k16:notes）
    const name = remoteLabel(dir).split('/').filter(Boolean).pop();
    const host = remoteHost(dir);
    return name && name !== `${host}:` ? `${host}:${name}` : `${host}:/`;
  }
  const base = dir.split(/[/\\]/).filter(Boolean).pop();
  return base || dir; // ドライブ直下やルートは dir をそのまま出す
}

/** アクティブタブへ現在の dir と表示状態を退避する。 */
function saveActiveTabState(p) {
  const fp = filePanes[p];
  const tl = paneTabs[p];
  if (!fp || !tl) return;
  tl.setActiveDir(fp.getCurrentDir());
  tl.setActiveState(fp.getViewState());
}

/** アクティブタブの dir を読み込み、保存済みの表示状態を復元する。 */
async function switchToActiveTab(p) {
  const fp = filePanes[p];
  const tl = paneTabs[p];
  if (!fp || !tl) return;
  const tab = tl.active();
  navSuppress[p] = true; // タブ切替の load は履歴に積まない
  try {
    await fp.load(tab.dir);
  } catch {
    navSuppress[p] = false;
    toast(describeOpenError(tab.dir));
  }
  fp.applyViewState(tab.state);
  renderTabs(p);
  if (p === panes.getActive()) updateStatus();
}

/** 新しいタブ（現在地を複製）。読み込みが終わると解決する Promise を返す。 */
function newTab(p) {
  const fp = filePanes[p];
  const tl = paneTabs[p];
  if (!fp || !tl) return;
  panes.setActive(p);
  saveActiveTabState(p);
  tl.add(fp.getCurrentDir()); // 状態はまっさら（先頭から）
  return switchToActiveTab(p);
}

/** タブを閉じる（省略時はアクティブ）。最後の1枚は残す。 */
function closeTab(p, index) {
  const tl = paneTabs[p];
  if (!tl) return;
  const idx = index == null ? tl.activeIndex() : index;
  const wasActive = idx === tl.activeIndex();
  if (!tl.close(idx)) {
    toast('最後のタブは閉じられません');
    return;
  }
  if (wasActive) switchToActiveTab(p);
  else renderTabs(p);
}

/** index のタブへ切り替える。 */
function selectTab(p, index) {
  const tl = paneTabs[p];
  if (!tl) return;
  panes.setActive(p);
  if (index === tl.activeIndex()) {
    focusActivePane();
    return;
  }
  saveActiveTabState(p);
  tl.activate(index);
  switchToActiveTab(p);
}

/** 次(+1)/前(-1)のタブへ。 */
function switchTab(p, dir) {
  const tl = paneTabs[p];
  if (!tl || tl.count() <= 1) return;
  saveActiveTabState(p);
  if (dir < 0) tl.prev();
  else tl.next();
  switchToActiveTab(p);
}

/** ディレクトリ移動をアクティブタブに反映（dir が変わったときだけ再描画）。 */
function syncActiveTab(p, dir) {
  const tl = paneTabs[p];
  if (!tl || tl.active().dir === dir) return;
  tl.setActiveDir(dir);
  renderTabs(p);
}

/** タブ帯を描画する。クリックで選択、× / 中クリックで閉じる、+ で新規。 */
function renderTabs(p) {
  const strip = document.getElementById(p === PANE.LEFT ? 'tabs-left' : 'tabs-right');
  const tl = paneTabs[p];
  if (!strip || !tl) return;
  strip.replaceChildren();
  const activeIdx = tl.activeIndex();
  const multi = tl.count() > 1;
  tl.list().forEach((t, i) => {
    const tab = document.createElement('div');
    tab.className = 'pane-tab' + (i === activeIdx ? ' active' : '');
    tab.title = t.dir;
    tab.dataset.index = String(i);
    tab.setAttribute('role', 'tab');
    const label = document.createElement('span');
    label.className = 'pane-tab-label';
    label.textContent = tabLabel(t.dir);
    tab.appendChild(label);
    // クリック=選択 / 横ドラッグ=並べ替え を閾値で判別（pointer ベース）。
    tab.addEventListener('pointerdown', (e) => {
      if (e.button === 1) {
        e.preventDefault();
        closeTab(p, i); // 中クリックで閉じる
        return;
      }
      if (e.button !== 0) return;
      const startX = e.clientX;
      let dragging = false;
      const onMove = (ev) => {
        if (!dragging && Math.abs(ev.clientX - startX) >= 5) {
          dragging = true;
          tab.classList.add('dragging');
        }
      };
      const onUp = (ev) => {
        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerup', onUp);
        tab.classList.remove('dragging');
        if (!dragging) {
          selectTab(p, i);
          return;
        }
        reorderTab(p, i, tabDropIndex(strip, ev.clientX));
      };
      document.addEventListener('pointermove', onMove);
      document.addEventListener('pointerup', onUp);
    });
    if (multi) {
      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'pane-tab-close';
      x.textContent = '×';
      x.title = '閉じる (Ctrl+W)';
      x.addEventListener('pointerdown', (e) => e.stopPropagation()); // タブのドラッグを開始させない
      x.addEventListener('click', (e) => {
        e.stopPropagation();
        closeTab(p, i);
      });
      tab.appendChild(x);
    }
    strip.appendChild(tab);
  });
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'pane-tab-add';
  add.textContent = '+';
  add.title = '新しいタブ (Ctrl+T)';
  add.addEventListener('click', () => newTab(p));
  strip.appendChild(add);
}

/** ポインタ X から「どのタブの手前に入れるか」の index を返す（0..タブ数）。 */
function tabDropIndex(strip, x) {
  const els = [...strip.querySelectorAll('.pane-tab')];
  for (let k = 0; k < els.length; k++) {
    const r = els[k].getBoundingClientRect();
    if (x < r.left + r.width / 2) return k;
  }
  return els.length; // 末尾
}

/** タブを from → to(insert-before) へ並べ替え、再描画・保存する。 */
function reorderTab(p, from, to) {
  const tl = paneTabs[p];
  if (!tl) return;
  tl.move(from, to);
  renderTabs(p);
  sessionSaver.schedule(); // 並び順を永続化
}

/** アクティブタブを左(-1)/右(+1)へ1つ移動する（キーボード並べ替え）。 */
function moveActiveTab(p, dir) {
  const tl = paneTabs[p];
  if (!tl || tl.count() < 2) return;
  const i = tl.activeIndex();
  if (dir < 0 && i > 0) reorderTab(p, i, i - 1);
  else if (dir > 0 && i < tl.count() - 1) reorderTab(p, i, i + 2);
}

/** 二打鍵プレフィックスで確定したアクションを実行する。 */
function runPrefixAction(action) {
  const fp = activeFilePane();
  const entry = fp ? fp.getCursorEntry() : null;
  switch (action) {
    case 'sort:name':
      activeSort().applyKey('name');
      break;
    case 'sort:size':
      activeSort().applyKey('size');
      break;
    case 'sort:modified':
      activeSort().applyKey('modified');
      break;
    case 'sort:ext':
      activeSort().applyKey('ext');
      break;
    case 'sort:reverse':
      activeSort().reverse();
      break;
    case 'view:toggle':
      toggleActiveView();
      return;
    case 'view:icons':
      setPaneView(panes.getActive(), VIEW.ICONS);
      return;
    case 'view:details':
      setPaneView(panes.getActive(), VIEW.DETAILS);
      return;
    case 'view:bigger':
      changeIconSize(1);
      return;
    case 'view:smaller':
      changeIconSize(-1);
      return;
    case 'view:keyguide':
      setKeyGuide(!keyGuideOn);
      return;
    case 'filter:dirs':
    case 'filter:files':
    case 'filter:images':
    case 'filter:ext':
    case 'filter:clear':
      if (fp) filterActions(fp)[action.slice('filter:'.length)]();
      break;
    case 'tab:left':
      moveActiveTab(panes.getActive(), -1);
      break;
    case 'tab:right':
      moveActiveTab(panes.getActive(), 1);
      break;
    case 'copy:path':
      if (entry) copyText(entry.path);
      break;
    case 'copy:name':
      if (entry) copyText(entry.name);
      break;
    case 'copy:dir':
      if (fp) copyText(fp.getCurrentDir());
      break;
    case 'open:app':
      if (entry) openWith('open', entry.path);
      break;
    case 'open:reveal':
      if (entry) openWith('reveal', entry.path);
      break;
    case 'open:with:ask':
      if (entry) openWithPrompt(entry.path);
      break;
    // Windows の「プログラムから開く」。default の open:with:<数字> より先に拾う。
    case 'open:with:choose':
      if (entry) openWithSystemChooser(entry.path);
      break;
    case 'open:remote':
      openRemoteView();
      break;
    // WSL 専用の二打鍵。非 WSL では黙って無反応にせず理由を出す。
    case 'open:windows':
      if (entry) openOnWindows('open', entry.path);
      break;
    case 'open:explorer':
      if (entry) openOnWindows('reveal', entry.path);
      break;
    default:
      // o → 1..9: 登録した外部アプリのスロット
      if (action.startsWith('open:with:') && entry) {
        openWithSlot(entry.path, action.slice('open:with:'.length));
      }
      break;
  }
}

/** 現在のフォルダ内の検索を開く（Ctrl+F / / とメニューから）。 */
function openSearch() {
  if (isRemote(activeFilePane()?.getCurrentDir())) {
    toast('リモートの場所では検索は使えません');
    return;
  }
  search.open();
}

/** メニューバーから「別のアプリで開く…」。カーソル行の位置に選択メニューを出す。 */
function openWithFromMenu() {
  const fp = activeFilePane();
  const entry = fp && fp.getCursorEntry();
  if (!entry) return;
  const pt = fp.getCursorPoint();
  showOpenWithMenu(pt.x, pt.y, entry.path, { focusFirst: true });
}

/** アクティブペインで戻る/進む。dir を履歴から取り出して読み込む。 */
function navGo(dir /* -1=戻る / +1=進む */) {
  const pane = panes.getActive();
  const fp = filePanes[pane];
  if (!fp) return;
  const target = dir < 0 ? navHistory[pane].back() : navHistory[pane].forward();
  if (!target) {
    toast(dir < 0 ? 'これ以上戻れません' : 'これ以上進めません');
    return;
  }
  navSuppress[pane] = true;
  fp.load(target).catch(() => {
    // 消えた場所へは戻れない。履歴の齟齬を避けるため現在地を積み直す。
    navSuppress[pane] = false;
    toast(describeOpenError(target));
  });
}

// ドラッグ＆ドロップ (FR-02/FR-11)。既定はコピー、Shift 押下中は移動。
// 実際のファイル操作・衝突解決・安全モードのゲートは fileOps 側が持つ。
const paneDirOf = (pane) => (filePanes[pane] ? filePanes[pane].getCurrentDir() : null);
function runDrop({ sources, destDir, effect }) {
  if (effect === 'move') fileOps.move(sources, destDir);
  else fileOps.copy(sources, destDir);
}

/**
 * OS のドラッグ画像（PNG の data URL）。ゴーストと同じく名前か件数を出す。
 * canvas が使えなければ透明の 1px（OS のカーソルだけが出る）。
 */
function makeDragIcon(sources) {
  try {
    const label = dragOutLabel(sources);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx || !label) return FALLBACK_DRAG_ICON;
    const font = '13px system-ui, sans-serif';
    ctx.font = font;
    const w = Math.min(320, Math.ceil(ctx.measureText(label).width) + 20);
    canvas.width = w;
    canvas.height = 26;
    ctx.font = font;
    ctx.fillStyle = 'rgba(40, 44, 52, 0.9)';
    ctx.fillRect(0, 0, w, 26);
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 10, 13, w - 20);
    return canvas.toDataURL('image/png');
  } catch {
    return FALLBACK_DRAG_ICON;
  }
}

// Tana → 外。内部D&Dがウィンドウの外へ出たら OS のドラッグへ引き継ぐ（§10）
const dragOut = createDragOut({
  startDrag: startOsDrag,
  fetchRemote: remoteFetch,
  isRemote,
  makeIcon: makeDragIcon,
  toast,
  preparePaths: prepareDragOut,
});

// 取り寄せを待つ間に離されたか。Alt+Tab で前面を外れると webview に mouseup が
// 届かないので、OS に尋ねられるとき（Windows）はその答えも見る。
async function stillHeldAfterWait(heldByWebview) {
  if (!heldByWebview()) return false;
  return (await primaryButtonDown()) !== false;
}

const dragSession = createDragSession({
  getPaneDir: paneDirOf,
  canMutate: () => safemode.canMutate(),
  onDrop: runDrop,
  onLeaveWindow: isDesktop()
    ? (sources, stillHeld) => dragOut.start(sources, () => stillHeldAfterWait(stillHeld))
    : null,
  toast,
});

// 外 → Tana。エクスプローラー等からのドロップは常にコピー（§10）
const osDrop = createOsDropTarget({
  getPaneDir: paneDirOf,
  canMutate: () => safemode.canMutate(),
  pathKinds,
  onDrop: runDrop,
  toast,
  getOutbound: () => dragOut.getOutbound(),
});
let favView = null;
let placesView = null;

// 現在ディレクトリ内検索 (FR-18)。オーバーレイUIは searchview.js。
const search = createSearch({
  searchDir,
  cancelSearch,
  getDir: () => {
    const fp = activeFilePane();
    return fp ? fp.getCurrentDir() : null;
  },
  onOpen: (hit) => openSearchHit(hit),
});

// ワークスペース（名前付きセッション）。永続化は localStorage。初回は前回のセッションを
// "default" として引き継ぐ（旧形式のスナップショットは同名のワークスペースになる）。
const workspaces = createWorkspaces(loadStoredWorkspaces(), loadSession());
workspaces.subscribe(() => storeWorkspaces(workspaces.toJSON()));
const workspacesView = createWorkspacesView({
  workspaces,
  ask: (title, value) => promptName(title, value),
  isMain: () => isMainWindow,
  notify: (msg) => toast(msg),
  onSwitch: (name) => switchWorkspace(name),
});

// リモート接続画面 (FR-20)。開く/切断/書き込み許可は Rust remote.rs へ。
const remoteView = createRemoteView({
  remotes,
  getConfiguredHosts: remoteHosts,
  getSessions: remoteSessions,
  onOpen: async (uri, { host, writable }) => {
    await remoteSetWritable(host, writable);
    remotes.setWritable(host, writable);
    const fp = activeFilePane();
    if (!fp) return;
    let target = uri;
    try {
      await withHostKeyConsent(async () => {
        target = needsResolve(uri) ? await remoteResolve(uri) : uri;
        await fp.load(target);
      });
    } catch (e) {
      throw new Error(describeOpenError(target, e), { cause: e });
    }
    remotes.touch(host, target);
    focusActivePane();
    updateStatus();
  },
  // WSL（Windows のみ）は「場所」と同じ //wsl$/<distro> を手元のパスとして開く
  getWslDistros: async () =>
    (await listPlaces()).filter((p) => p.kind === 'wsl').map((p) => p.name),
  wslHome: (distro) => wslHome(distro),
  // パス補完用の一覧。`~` を含む URI は接続後に絶対パスへ解いてから取る
  listDir: async (location) =>
    listDir(needsResolve(location) ? await remoteResolve(location) : location),
  onOpenLocal: async (path) => {
    const fp = activeFilePane();
    if (!fp) return;
    await fp.load(path);
    focusActivePane();
    updateStatus();
  },
  onDisconnect: async (host) => {
    await remoteDisconnect(host);
    // 切断した接続先を表示しているペインは手元へ戻す（自動更新で張り直さないため）
    const home = (await homeDir()) || '.';
    for (const p of [PANE.LEFT, PANE.RIGHT]) {
      const fp = filePanes[p];
      if (fp && remoteHost(fp.getCurrentDir()) === host) await fp.load(home).catch(() => {});
    }
  },
  onSetWritable: async (host, on) => {
    await remoteSetWritable(host, on);
    remotes.setWritable(host, on);
  },
});

/**
 * リモートへの最初の接続で「ホスト鍵が未登録」と断られたら、確認を取って登録し、
 * もう一度だけ実行する（Tana の ssh は対話できないため、ここで代わりに聞く）。
 */
async function withHostKeyConsent(run) {
  try {
    return await run();
  } catch (e) {
    const host = unknownHostKeyHost(e);
    if (!host) throw e;
    if (!(await confirmDialog(hostKeyConfirmMessage(host)))) {
      throw new Error(`${host} のホスト鍵を登録しなかったため接続しませんでした`, { cause: e });
    }
    await remoteTrustHost(host);
    return run();
  }
}

/**
 * リモート接続画面を開く。アクティブペインがリモート（または WSL の //wsl$）なら、
 * その接続先と場所で始める。
 */
function openRemoteView() {
  const dir = activeFilePane()?.getCurrentDir();
  const host = remoteHost(dir);
  if (host) {
    remoteView.open({ host, path: remoteLabel(dir).slice(host.length + 1) });
    return;
  }
  const w = wslDistroOf(dir);
  remoteView.open(w ? { wsl: w.distro, path: w.path } : {});
}

/** ペインがリモートを表示しているかを見た目に反映する（接続先の色・閲覧のみの印）。 */
function syncPaneRemote(p) {
  const el = paneEl(p);
  const fp = filePanes[p];
  if (!el || !fp) return;
  const host = remoteHost(fp.getCurrentDir());
  el.classList.toggle('pane-remote', !!host);
  el.classList.toggle('pane-remote-ro', !!host && !remotes.isWritable(host));
}

/**
 * ワークスペースを切り替える。最初のウィンドウでは今のセッションを使用中のワークスペースに
 * 残してから使用中を移し、相手のセッションを両ペインへ広げる。追加ウィンドウはセッションを
 * 持たないので、そのウィンドウに広げるだけ（使用中は変えない）。
 */
async function switchWorkspace(name) {
  const ws = workspaces.get(name);
  if (!ws) return;
  if (isMainWindow) {
    if (name === workspaces.active()) return;
    sessionSaver.flush(); // 今の状態を今のワークスペースへ
    workspaces.setActive(name);
  }
  await applyWorkspace(sessionToLayout(ws.session));
  if (isMainWindow) sessionSaver.flush();
  toast(isMainWindow ? `ワークスペース「${name}」に切り替えました` : `「${name}」を開きました`);
}

/** タブ構成を両ペインに適用する（タブを作り直して読み込む）。場所の無いペインはホームから。 */
async function applyWorkspace(ws) {
  if (!ws) return;
  const home = (await homeDir()) || '.';
  for (const [p, saved, idx] of [
    [PANE.LEFT, ws.left, ws.activeLeft],
    [PANE.RIGHT, ws.right, ws.activeRight],
  ]) {
    const fp = filePanes[p];
    if (!fp) continue;
    const list = Array.isArray(saved) && saved.length ? saved : [home];
    paneTabs[p] = createTabList(list[0]);
    for (let i = 1; i < list.length; i++) paneTabs[p].add(list[i]);
    paneTabs[p].activate(Math.min(idx || 0, list.length - 1));
    navSuppress[p] = true;
    try {
      await fp.load(paneTabs[p].active().dir);
    } catch {
      navSuppress[p] = false;
      try {
        await fp.load(home);
      } catch {
        /* home も失敗ならそのまま */
      }
    }
    paneTabs[p].setActiveDir(fp.getCurrentDir());
    renderTabs(p);
  }
  panes.setActive(ws.active === PANE.RIGHT ? PANE.RIGHT : PANE.LEFT);
  updateStatus();
  sessionSaver.schedule();
}

/** 検索ヒットを開く。ディレクトリは中へ、ファイルは親へ移動してカーソルを合わせる。 */
function openSearchHit(hit) {
  const fp = activeFilePane();
  if (!fp || !hit || !hit.path) return;
  if (hit.is_dir) {
    fp.load(hit.path).catch((e) => toast(describeOpenError(hit.path, e)));
    focusActivePane();
    return;
  }
  const parent = parentPath(hit.path);
  if (!parent) return;
  fp.load(parent)
    .then(() => fp.applyViewState({ cursorPath: hit.path, selection: [] }))
    .catch((e) => toast(describeOpenError(parent, e)));
  focusActivePane();
}

// プレビュー (FR-09): 配置状態の真実源 + コントローラ
const previewPlacement = createPreviewPlacement(loadStoredPlacement());
// プレビュー画像の表示モード (FR-16): 既定フィット、クリックで実寸切替。
const previewZoom = createPreviewZoom();
// PDF プレビュー（オプション）。エンジンはダウンロード型拡張 pdfjs。導入状態は起動時と
// 設定で入れた/消したときに調べ直す（プレビューのたびに問い合わせない）。
let pdfEnabled = loadPdfPreview();
// 一覧の名前の左の小さな写真（既定オン）。結果は左右のペインで共有して二度読まない
let thumbsEnabled = loadThumbnails();
const thumbMemo = new Map();
function paneThumbs() {
  const loader = createThumbLoader({
    fetch: (entry, px) => thumbnailUrl(entry.path, px || THUMB_PX),
    memo: thumbMemo,
  });
  return { ...loader, enabled: () => thumbsEnabled, isThumbable };
}
// アイコン表示（core/iconview.js）。表示の種類はペインごと、タイルの大きさは全ペイン共通
let iconSize = loadIconSize();
function iconLayout() {
  const { em } = ICON_SIZES[iconSize];
  const base =
    (typeof document !== 'undefined' &&
      parseFloat(getComputedStyle(document.documentElement).fontSize)) ||
    14;
  const scale = fontScale.get();
  const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
  return { em, px: thumbPxFor(em * base * scale, dpr) };
}
function setPaneView(p, view) {
  const fp = filePanes[p];
  if (!fp) return;
  fp.setView(view);
  storeView(p, fp.getView());
}
function toggleActiveView() {
  const fp = activeFilePane();
  if (fp) setPaneView(panes.getActive(), fp.getView() === VIEW.ICONS ? VIEW.DETAILS : VIEW.ICONS);
}
/** アイコンの大きさを 1 段変える（dir: +1 / -1）。アイコン表示のペインを描き直す */
function changeIconSize(dir) {
  const next = stepIconSize(iconSize, dir);
  if (next === iconSize) return;
  applyIconSize(next);
  storeIconSize(next);
}
function applyIconSize(i) {
  iconSize = i;
  for (const fp of Object.values(filePanes)) if (fp && fp.getView() === VIEW.ICONS) fp.refresh();
}
function viewMenuItems(fp, p) {
  return buildViewMenuItems(
    {
      view: fp ? fp.getView() : VIEW.DETAILS,
      sizeLabel: ICON_SIZES[iconSize].label,
      canBigger: iconSize < ICON_SIZES.length - 1,
      canSmaller: iconSize > 0,
    },
    {
      details: () => setPaneView(p, VIEW.DETAILS),
      icons: () => setPaneView(p, VIEW.ICONS),
      bigger: () => changeIconSize(1),
      smaller: () => changeIconSize(-1),
    },
  );
}

function setThumbsEnabled(on) {
  thumbsEnabled = !!on;
  for (const fp of Object.values(filePanes)) if (fp) fp.refresh();
}
let pdfInstalled = false;
async function refreshPdfInstalled() {
  try {
    pdfInstalled = !!(await extensionStatus(PDF_EXT_ID))?.installed;
  } catch {
    pdfInstalled = false;
  }
  return pdfInstalled;
}

const preview = createPreview({
  backend: { readPreview, assetUrl, previewSrc, readFileBytes },
  pdf: () => ({ enabled: pdfEnabled, installed: pdfInstalled }),
  isDark: () => theme.get() !== 'light',
  getContainer: () => document.getElementById('preview-content'),
  getInfoContainer: () => document.getElementById('preview-info'),
  onImage: (container) => wireImageZoom(container),
});

/**
 * 描画された画像に表示モード（フィット/実寸）を結線する (FR-16)。
 * 画像が変わるたびにフィットへ戻し、クリックで実寸⇄フィットを切り替える。
 */
function wireImageZoom(container) {
  const holder = container && container.querySelector('.preview-image');
  if (!holder) return;
  previewZoom.reset();
  applyImageMode(holder);
  // クリック=フィット⇄実寸の切替 / ズーム中のドラッグ=パン（表示位置の移動）。
  // タブ並べ替えと同様に、移動量の閾値でクリックとドラッグを判別する。
  holder.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const sc = holder.parentElement; // .preview-content（スクロール容器）
    const startX = e.clientX;
    const startY = e.clientY;
    const startLeft = sc ? sc.scrollLeft : 0;
    const startTop = sc ? sc.scrollTop : 0;
    const canPan = !previewZoom.isFit() && !!sc;
    let dragging = false;
    const onMove = (ev) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!dragging && Math.hypot(dx, dy) >= 4) {
        dragging = true;
        holder.classList.add('panning');
      }
      if (dragging && canPan) {
        sc.scrollLeft = startLeft - dx;
        sc.scrollTop = startTop - dy;
      }
    };
    const onUp = () => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      holder.classList.remove('panning');
      if (!dragging) {
        previewZoom.toggle();
        applyImageMode(holder);
      }
    };
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
  });
}

/** 表示モードを holder の class と img の幅に反映する（CSS が見た目を担当）。 */
function applyImageMode(holder) {
  const { mode, scale } = previewZoom.get();
  const fit = mode === 'fit';
  holder.classList.toggle('fit', fit);
  holder.classList.toggle('zoom', !fit);
  const img = holder.querySelector('img');
  if (!img) return;
  if (fit) {
    img.style.width = '';
    img.style.height = '';
  } else if (img.naturalWidth) {
    // 実寸(scale=1)基準で拡大縮小。はみ出しは preview-content がスクロール。
    img.style.width = `${Math.round(img.naturalWidth * scale)}px`;
    img.style.height = 'auto';
    // ズーム後は中央を保つ（左上に飛ばない）。scrollWidth の読み取りで
    // レイアウトを確定させてから中央へスクロールする。
    const sc = holder.parentElement; // .preview-content（スクロール容器）
    if (sc) {
      sc.scrollLeft = Math.max(0, (sc.scrollWidth - sc.clientWidth) / 2);
      sc.scrollTop = Math.max(0, (sc.scrollHeight - sc.clientHeight) / 2);
    }
  }
}

/**
 * プレビュー(下配置)の区切りをドラッグして高さを変える (マウス)。
 * 高さは CSS 変数 --preview-h に入れ（grid の該当行が参照）、localStorage に
 * 永続化する。計算とクランプは previewresize.js（純粋）。
 */
function initPreviewResize() {
  const app = document.getElementById('app');
  const divider = document.getElementById('preview-divider');
  const previewEl = document.getElementById('preview');
  if (!app || !divider || !previewEl) return;

  // 保存済みの高さを復元（現在のウィンドウ高さでクランプ）。
  const saved = loadPreviewHeight();
  if (saved != null) {
    app.style.setProperty('--preview-h', `${nextPreviewHeight(saved, 0, 0, window.innerHeight)}px`);
  }

  let startY = 0;
  let startH = 0;
  const heightAt = (clientY) => nextPreviewHeight(startH, startY, clientY, window.innerHeight);
  const onMove = (e) => app.style.setProperty('--preview-h', `${heightAt(e.clientY)}px`);
  const onUp = (e) => {
    divider.removeEventListener('pointermove', onMove);
    divider.removeEventListener('pointerup', onUp);
    try {
      if (e.pointerId != null) divider.releasePointerCapture(e.pointerId);
    } catch {
      /* capture 未対応でも無視 */
    }
    storePreviewHeight(heightAt(e.clientY));
  };
  divider.addEventListener('pointerdown', (e) => {
    if (!app.dataset.preview) return; // プレビューが閉じているときは無視
    e.preventDefault();
    startY = e.clientY;
    startH = previewEl.offsetHeight;
    try {
      if (e.pointerId != null) divider.setPointerCapture(e.pointerId);
    } catch {
      /* capture 未対応でも無視 */
    }
    divider.addEventListener('pointermove', onMove);
    divider.addEventListener('pointerup', onUp);
  });
}

// Alt 単押しでメニューバーを開く（Fude と同じ操作感）。他キーを挟まず Alt を
// 押して離したときだけ発火する状態機械。
const altTap = createAltTap({ onTap: () => focusMenuBar() });

/** プレビューの開閉/配置を DOM と同期し、永続化する。 */
function syncPreviewPlacement(state) {
  const app = document.getElementById('app');
  if (!app) return;
  if (state.open) {
    app.dataset.preview = 'bottom'; // 配置は下固定（当面）
    const fp = activeFilePane();
    preview.setTarget(fp ? fp.getCursorEntry() : null);
    preview.open();
  } else {
    delete app.dataset.preview;
    preview.close();
  }
  storePlacement(state);
}

// 隠しファイル表示（両ペイン共通, FR-15）
let showHidden = false;

// アプリのバージョン（起動時に取得。ヘルプ表示・更新チェックのメッセージで使う）
let appVer = '';

// 最初のウィンドウ（"main"）か。追加ウィンドウ（"win-N"）はセッションの保存・起動時の更新確認をしない
let isMainWindow = true;

// 二打鍵プレフィックス待ち（s=並替 / t=タブ / y=コピー / o=開く）。null なら待機なし。
let pendingPrefix = null;

// 画面下のキーガイド（core/keyguide.js）。既定オフ。表示メニュー / 設定 / v → k で切り替える。
// オフでも二打鍵の途中（f 等を押した直後）は、続けて押すキーを帯で出す。
let keyGuideOn = loadKeyGuide();
function renderKeyGuide() {
  const el = document.getElementById('keyguide');
  if (!el) return;
  const visible = keyGuideVisible({ on: keyGuideOn, prefix: pendingPrefix });
  el.hidden = !visible;
  if (!visible) return;
  const fpNow = activeFilePane();
  const active = document.activeElement;
  const focus =
    active && active.closest && active.closest('#favorites-section') ? 'favorites' : 'pane';
  const { title, items } = keyGuideItems({
    prefix: pendingPrefix,
    focus,
    safe: safemode.isSafe(),
    wsl: wsl.available,
    filterActive: !!fpNow && isFilterActive(fpNow.getFilter()),
  });
  const list = el.querySelector('.keyguide-items');
  list.replaceChildren();
  el.classList.toggle('pending', !!pendingPrefix);
  if (title) {
    const t = document.createElement('span');
    t.className = 'keyguide-title';
    t.textContent = title;
    list.appendChild(t);
  }
  for (const { key, label, emphasis } of items) {
    const item = document.createElement('span');
    item.className = 'keyguide-item' + (emphasis ? ' emphasis' : '');
    const kbd = document.createElement('kbd');
    kbd.textContent = key;
    item.append(kbd, ` ${label}`);
    list.appendChild(item);
  }
}
function setKeyGuide(on, { save = true } = {}) {
  keyGuideOn = !!on;
  if (save) storeKeyGuide(keyGuideOn);
  renderKeyGuide();
}

// セッション復元 (FR-14): 各ペインのカレントdir・アクティブペインを保存/復元
const sessionSaver = createSessionSaver({
  getState: () => ({
    dirs: {
      left: filePanes[PANE.LEFT] ? filePanes[PANE.LEFT].getCurrentDir() : null,
      right: filePanes[PANE.RIGHT] ? filePanes[PANE.RIGHT].getCurrentDir() : null,
    },
    active: panes.getActive(),
    // タブ構成 (FR-08/FR-14): 各ペインのタブ dir 一覧とアクティブ index
    tabs: {
      left: paneTabs[PANE.LEFT] ? paneTabs[PANE.LEFT].list().map((t) => t.dir) : null,
      right: paneTabs[PANE.RIGHT] ? paneTabs[PANE.RIGHT].list().map((t) => t.dir) : null,
    },
    activeTab: {
      left: paneTabs[PANE.LEFT] ? paneTabs[PANE.LEFT].activeIndex() : 0,
      right: paneTabs[PANE.RIGHT] ? paneTabs[PANE.RIGHT].activeIndex() : 0,
    },
  }),
  // 前回のタブ構成は最初のウィンドウ（main）だけが持つ（追加ウィンドウが上書きしない）。
  // 使用中のワークスペースにも記録する（保存する項目だけ）。
  store: (state) => {
    if (!isMainWindow) return;
    storeSession(state);
    workspaces.record(state);
  },
});

// ソート状態（ペインごと, 詳細表示の並べ替え）。片方を並べ替えても、もう片方はそのまま
const sortStates = {};
for (const p of [PANE.LEFT, PANE.RIGHT]) {
  sortStates[p] = createSortState(loadStoredSort(undefined, p));
  sortStates[p].subscribe((s) => {
    storeSort(s, undefined, p);
    if (filePanes[p]) filePanes[p].refresh();
    updateStatus();
  });
}
/** メニュー・キー操作の並べ替えはアクティブペインに効かせる */
function activeSort() {
  return sortStates[panes.getActive()];
}

function paneEl(pane) {
  return document.getElementById(pane === PANE.LEFT ? 'pane-left' : 'pane-right');
}

function activeFilePane() {
  return filePanes[panes.getActive()];
}

function syncMode(mode) {
  document.body.dataset.mode = mode;
  const indicator = document.getElementById('mode-indicator');
  if (indicator) {
    indicator.textContent = mode === MODE.SAFE ? '● 安全モード' : '● 操作モード';
    indicator.title =
      mode === MODE.SAFE
        ? '閲覧専用です（切替: Ctrl+Shift+Space）'
        : '変更可能です（切替: Ctrl+Shift+Space）';
  }
  renderKeyGuide();
}

function syncTheme(t) {
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.dataset.theme = t;
  }
  storeTheme(t);
}

/**
 * パス指定でペインを移動する (FR-12)。
 * @param {string} pane PANE.LEFT / PANE.RIGHT
 * @param {string} value ブレッドクラムからは解決済み絶対パス、入力欄からは生の文字列
 * @param {{raw?: boolean}} [o] raw なら ~ 展開・相対解決を通す
 */
async function navigatePane(pane, value, o = {}) {
  const fp = filePanes[pane];
  if (!fp) return;
  // 1 行のリモート指定（ssh://host/path・host:/path、AI の出力の貼り付けなど）
  const spec = o.raw ? parseRemoteSpec(value) : null;
  if (spec && spec.error) {
    toast(spec.error);
    return;
  }
  let target = spec
    ? targetUri(spec.host, spec.path)
    : o.raw
      ? resolveInputPath(value, { home: await homeDir(), cwd: fp.getCurrentDir() })
      : value;
  if (!target) {
    toast('パスを解釈できませんでした');
    return;
  }
  try {
    // `sftp://k16` や `sftp://k16/~/x` は接続してから絶対パスへ（FR-20）
    const raw = target;
    await withHostKeyConsent(async () => {
      target = needsResolve(raw) ? await remoteResolve(raw) : raw;
      await fp.load(target);
    });
    if (isRemote(target)) remotes.touch(remoteHost(target), target);
    panes.setActive(pane);
    focusActivePane();
    updateStatus();
  } catch (e) {
    // ファイルを指したなら、その親を開いてファイルにカーソルを合わせる
    if (o.raw && (await revealInParent(fp, target))) {
      if (isRemote(target)) remotes.touch(remoteHost(target), target);
      panes.setActive(pane);
      focusActivePane();
      updateStatus();
      return;
    }
    // 存在しない・ディレクトリでない・権限が無い等。OS の理由を添えて、
    // 特にドライブルート（存在しないドライブレター）を分かりやすく示す。
    toast(describeOpenError(target, e));
  }
}

/**
 * target の親フォルダを開き、target にカーソルを合わせる。親に target が無ければ元の場所へ
 * 戻して false（＝ただの「開けない」）。
 */
async function revealInParent(fp, target) {
  const before = fp.getCurrentDir();
  try {
    const parent = await parentDir(target);
    if (!parent || parent === target) return false;
    await fp.load(parent);
    fp.applyViewState({ cursorPath: target });
    const cur = fp.getCursorEntry();
    if (cur && !cur.is_dir && samePath(cur.path, target)) return true;
    if (before && before !== fp.getCurrentDir()) await fp.load(before).catch(() => {});
    return false;
  } catch {
    return false;
  }
}

/** 区切り（\ と /）と末尾の / を無視して同じ場所か */
function samePath(a, b) {
  const n = (s) =>
    String(s || '')
      .replace(/\\/g, '/')
      .replace(/\/+$/, '');
  return n(a) === n(b);
}

/**
 * パス入力（Ctrl+L）を始める。クリップボードにリモートの 1 行指定（AI の出力など）があれば、
 * それを入れておく（Enter で開く）。読めない・指定でなければ今の場所。
 */
async function beginPathInput() {
  const fp = activeFilePane();
  if (!fp) return;
  // 権限の確認などで返ってこない・読めない環境でも入力欄は出す
  const clip = await Promise.race([
    Promise.resolve()
      .then(() => navigator.clipboard.readText())
      .catch(() => ''),
    new Promise((resolve) => setTimeout(() => resolve(''), 300)),
  ]);
  fp.beginPathEdit(prefillFromClipboard(clip) || undefined);
}

/** パスや名前をクリップボードへ（Tauri でもブラウザでも動くようフォールバック付き） */
async function copyText(text) {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    toast('コピーしました');
  } catch {
    toast('コピーできませんでした');
  }
}

/**
 * OS の既定アプリで開く / ファイルマネージャで表示（デスクトップのみ）。
 * WSL 上では Windows 側へも流せる（起動先の判断は core/wsl.js が持つ）。
 * @param {'open'|'reveal'} kind
 * @param {string} path
 * @param {{name?: string, command: string, target?: string}|string|null} [app]
 *   指定するとこのアプリで開く（FR-13「別のアプリで開く」）。
 *   プログラムを1つ渡すだけで引数は付けられない（extapps.js のコメント参照）。
 * @param {string} [forceTarget] TARGET.LINUX / TARGET.WINDOWS を明示する。
 *   メニューの「〜（Windows）」項目のように、設定に関係なく起動先を固定したいとき用。
 */
async function openWith(kind, path, app, forceTarget) {
  if (!path) return;
  if (!isDesktop()) {
    toast('デスクトップ版でのみ利用できます');
    return;
  }
  // リモートの Markdown（または Fude 指定）は、入っていれば Fude にリモートのまま渡す。
  // 一時コピーを Fude で編集すると、保存してもホストへ戻らないため（fudehandoff.js）。
  const fudeUri = fudeHandoffUri({
    kind,
    path,
    spec: typeof app === 'string' ? { command: app } : app || null,
  });
  if (fudeUri && (await fudeAvailable())) {
    try {
      await openRemoteInFude(fudeUri);
      toast('Fude でリモートのまま開きました（保存するとホストへ戻ります）');
      return;
    } catch (e) {
      // 起動できなければ従来の一時コピーで開く
      toast('Fude を起動できませんでした: ' + (e && e.message ? e.message : e));
    }
  }
  // リモート (FR-20): 手元の一時フォルダへ取得して、その写しを開く。
  // 書き戻しはしないので、その旨を知らせる。
  const remote = isRemote(path);
  if (remote) {
    if (kind === 'reveal') {
      toast('リモートの場所はファイルマネージャで表示できません');
      return;
    }
    toast(`${remoteLabel(path)} を取得しています…`);
    try {
      path = await remoteFetch(path);
    } catch (e) {
      toast('取得できませんでした: ' + (e && e.message ? e.message : e));
      return;
    }
  }
  const spec = typeof app === 'string' ? { command: app } : app || null;
  const label = spec ? spec.name || spec.command : null;
  const target =
    forceTarget || (spec ? resolveAppTarget(spec, wsl) : resolveDefaultTarget(wslDefaultOpen, wsl));
  try {
    if (target === TARGET.WINDOWS) {
      // WSL → Windows。パス変換と explorer.exe 経由の起動は Rust 側 (wsl.rs)。
      if (kind === 'reveal') await revealInWindows(path);
      else await openInWindows(path, spec ? spec.command : null);
      return;
    }
    const opener = await import('@tauri-apps/plugin-opener');
    if (kind === 'reveal') await opener.revealItemInDir(path);
    else await opener.openPath(path, spec ? spec.command : undefined);
    if (remote) toast('一時コピーを開きました（保存しても相手には戻りません）');
  } catch (e) {
    // 既定アプリの失敗は従来の文言、アプリ指定時は「どのアプリで失敗したか」を出す。
    toast(
      label ? describeAppError(label, e) : '開けませんでした: ' + (e && e.message ? e.message : e),
    );
  }
}

/**
 * 「ファイルマネージャで表示」系のメニュー項目を作る。
 * WSL では Linux 側（xdg 系）と Windows 側（エクスプローラー）の両方を並べる。
 * @param {string} path @param {{currentDir?: boolean}} opts
 */
function revealMenuItems(path, opts = {}) {
  const prefix = opts.currentDir ? '現在地を' : '';
  const defTarget = resolveDefaultTarget(wslDefaultOpen, wsl);
  const otherTarget = defTarget === TARGET.WINDOWS ? TARGET.LINUX : TARGET.WINDOWS;
  const items = [
    {
      label: prefix + openLabel('reveal', defTarget, wsl.available),
      action: () => openWith('reveal', path),
    },
  ];
  if (wsl.available) {
    items.push({
      label: prefix + openLabel('reveal', otherTarget, true),
      action: () => openWith('reveal', path, null, otherTarget),
    });
  }
  return items;
}

/** 起動先を Windows 側に固定して開く（o → w / o → e）。 */
function openOnWindows(kind, path) {
  if (!wsl.available) {
    toast('WSL 環境（Windows 連携が有効なとき）でのみ利用できます');
    return;
  }
  openWith(kind, path, null, TARGET.WINDOWS);
}

/** Windows パスをクリップボードへ（WSL のときだけメニューに出す） */
async function copyWindowsPath(path) {
  if (!path) return;
  try {
    const win = await windowsPath(path);
    if (win) await copyText(win);
    else toast('Windows パスに変換できませんでした');
  } catch (e) {
    toast('Windows パスに変換できませんでした: ' + (e && e.message ? e.message : e));
  }
}

/**
 * Windows 標準の「プログラムから開く」ダイアログで開く（登録不要）。
 * Windows と WSL のみ。リモートは一時コピーを取得してから渡す。
 */
async function openWithSystemChooser(path) {
  if (!path) return;
  if (!appCaps.openWithDialog) {
    toast('「プログラムから開く」は Windows / WSL でのみ利用できます');
    return;
  }
  const remote = isRemote(path);
  if (remote) {
    toast(`${remoteLabel(path)} を取得しています…`);
    try {
      path = await remoteFetch(path);
    } catch (e) {
      toast('取得できませんでした: ' + (e && e.message ? e.message : e));
      return;
    }
  }
  try {
    await openWithDialog(path);
    if (remote) toast('一時コピーを開きます（保存しても相手には戻りません）');
  } catch (e) {
    toast('「プログラムから開く」を出せませんでした: ' + (e && e.message ? e.message : e));
  }
}

/** 「その他…」: コマンドを都度入力して開く。登録はしない（設定画面で管理する）。 */
async function openWithPrompt(path) {
  if (!path) return;
  const cmd = await promptName('どのアプリで開きますか？（コマンド名 / アプリ名）', '');
  if (cmd == null) return;
  const app = normalizeApp({ command: cmd });
  if (!app) {
    const v = validateApp({ command: cmd });
    toast(v.reason || 'コマンドを入力してください');
    return;
  }
  // target は 'auto'。`notepad.exe` のような指定は WSL なら Windows 側へ流れる。
  await openWith('open', path, app);
}

/**
 * 「別のアプリで開く」の選択メニュー。menu.js はサブメニューを持たないので、
 * 同じ位置に一段掘り下げたメニューを開き直す（キーボード操作は showMenu のまま）。
 * @param {number} x @param {number} y @param {string} path
 */
function showOpenWithMenu(x, y, path, opts = {}) {
  const apps = extApps.list();
  const items = apps.map((a, i) => ({
    // WSL では同じ一覧に Linux 側と Windows 側が混ざるので、どちらで起動するかを見せる。
    label:
      wsl.available && resolveAppTarget(a, wsl) === TARGET.WINDOWS
        ? `${a.name}（Windows）`
        : a.name,
    // 1..9 は二打鍵 o → 数字 と同じスロット。10件目以降はメニューからのみ。
    shortcut: i < QUICK_SLOTS ? `o → ${i + 1}` : '',
    action: () => openWith('open', path, a),
  }));
  if (!items.length) {
    items.push({ label: '（登録された外部アプリはありません）', disabled: true });
  }
  items.push(
    { separator: true },
    { label: 'その他…（コマンドを入力）', shortcut: 'o → a', action: () => openWithPrompt(path) },
  );
  if (appCaps.openWithDialog) {
    items.push({
      label: 'Windows のアプリ一覧から選ぶ…',
      shortcut: 'o → c',
      action: () => openWithSystemChooser(path),
    });
  }
  items.push({ label: 'アプリを管理…', action: () => openSettingsPanel() });
  showMenu(x, y, items, { focusFirst: opts.focusFirst });
}

/** 二打鍵 o → 1..9。未登録スロットは何が起きたか分かるように理由を出す。 */
function openWithSlot(path, slot) {
  if (!path) return;
  const app = pickByIndex(extApps.list(), slot);
  if (!app) {
    toast(`${slot} 番に外部アプリが登録されていません（設定 → 外部アプリ）`);
    return;
  }
  openWith('open', path, app);
}

/**
 * ファイル一覧の右クリックメニュー (FR-13)。
 * 破壊操作は fileOps 側で安全モードのゲートに掛かる（ここでは隠さず、
 * 押したときに理由がトーストで出るほうが分かりやすい）。
 * @param {string} pane PANE.LEFT / PANE.RIGHT
 * @param {{entry: object|null, x: number, y: number, fromKeyboard?: boolean}} info
 *   fromKeyboard: キーボード（Shift+F10 / メニューキー）から開いたとき。
 *   マウスと違いポインタが項目上に無いので、先頭項目へフォーカスして
 *   矢印キーですぐ操作できるようにする（メニューバーと同じ振る舞い）。
 */
function showEntryMenu(pane, info) {
  const fp = filePanes[pane];
  if (!fp) return;
  const { entry, x, y } = info;
  const destDir = filePanes[panes.getInactive()]?.getCurrentDir();
  const items = [];
  // 選択済みの行を右クリックしたときは選択全体が対象（filepane 側で選択を保つ）。
  // ラベルに件数を出して、何件に効くのかを押す前に分かるようにする。
  const targets = fp.getTargetEntries();
  const n = targets.length;
  const suffix = n > 1 ? `（${n} 件）` : '';

  if (entry) {
    if (entry.is_dir) {
      items.push(
        { label: '開く', shortcut: 'Enter', action: () => navigateActive(entry.path) },
        { label: '新しいウィンドウで開く', action: () => openNewWindow(entry.path) },
      );
    } else {
      // WSL では「Linux 側 / Windows 側」の両方を並べる。既定（Enter と同じ動き）が
      // どちらかはラベルで分かるようにし、もう一方も 1 項目だけ添える。
      const defTarget = resolveDefaultTarget(wslDefaultOpen, wsl);
      const otherTarget = defTarget === TARGET.WINDOWS ? TARGET.LINUX : TARGET.WINDOWS;
      items.push({
        label: openLabel('open', defTarget, wsl.available),
        shortcut: 'Enter',
        action: () => openWith('open', entry.path),
      });
      if (wsl.available) {
        items.push({
          label: openLabel('open', otherTarget, true),
          action: () => openWith('open', entry.path, null, otherTarget),
        });
      }
      items.push({
        label: '別のアプリで開く…',
        // 同じ位置に一段掘り下げたメニューを出す（menu.js にサブメニューは無い）。
        // キーボードから開いたときは先頭項目へフォーカスして矢印で選べるようにする。
        action: () => showOpenWithMenu(x, y, entry.path, { focusFirst: !!info.fromKeyboard }),
      });
    }
    items.push(
      ...revealMenuItems(entry.path),
      { separator: true },
      {
        label: `反対のペインへコピー${suffix}`,
        shortcut: 'F5',
        disabled: !destDir,
        action: () => fileOps.copy(targets, destDir),
      },
      {
        label: `反対のペインへ移動${suffix}`,
        shortcut: 'F6',
        disabled: !destDir,
        action: () => fileOps.move(targets, destDir),
      },
      { separator: true },
      // リネームは対象が1つに定まる必要があるので、常にクリックした行のみ
      { label: '名前を変更…', shortcut: 'F2', action: () => fileOps.rename(entry) },
      {
        label: `ゴミ箱へ${suffix}`,
        shortcut: 'Delete',
        danger: true,
        action: () => fileOps.trash(targets),
      },
      {
        label: `完全に削除${suffix}`,
        shortcut: 'Shift+Delete',
        danger: true,
        action: () => fileOps.deletePermanent(targets),
      },
      { separator: true },
      { label: 'パスをコピー', action: () => copyText(entry.path) },
      { label: '名前をコピー', action: () => copyText(entry.name) },
    );
    // WSL では Windows 側に貼れる形（\\wsl.localhost\… / C:\…）も要る
    if (wsl.available) {
      items.push({ label: 'Windows パスをコピー', action: () => copyWindowsPath(entry.path) });
    }
    items.push({ separator: true });
    // マウスでも絞り込めるように: このファイルの拡張子だけ / 解除
    const ext = entry.is_dir ? '' : extOf(entry.name);
    if (ext) {
      items.push({
        label: `「.${ext}」のファイルだけ表示`,
        action: () => fp.setFilter({ type: 'files', exts: [ext] }),
      });
    }
    if (isFilterActive(fp.getFilter())) {
      items.push({ label: '絞り込みを解除', shortcut: 'f → a', action: () => fp.setFilter(null) });
    }
    if (ext || isFilterActive(fp.getFilter())) items.push({ separator: true });
  }

  items.push(
    {
      label: '新しいファイル…',
      shortcut: 'Shift+F4',
      action: () => makeNewIn(fp, 'file'),
    },
    {
      label: '新しいフォルダ…',
      shortcut: 'F7',
      action: () => makeNewIn(fp, 'folder'),
    },
    { label: 'ここをお気に入りに追加', shortcut: 'Ctrl+D', action: addCurrentToFavorites },
    {
      label: 'ここを新しいウィンドウで開く',
      shortcut: 'Ctrl+Shift+N',
      action: () => openNewWindow(fp.getCurrentDir()),
    },
    { separator: true },
    { label: '現在地のパスをコピー', action: () => copyText(fp.getCurrentDir()) },
    ...revealMenuItems(fp.getCurrentDir(), { currentDir: true }),
  );
  // 空いている所の右クリックには絞り込みも並べる（行の上ではメニューが長くなるので出さない）
  if (!entry) {
    items.push(
      { separator: true },
      ...viewMenuItems(fp, pane),
      { separator: true },
      ...buildFilterMenuItems(fp.getFilter(), filterActions(fp)),
    );
  }

  showMenu(x, y, items, { focusFirst: !!info.fromKeyboard });
}

/** 設定画面を開く（すでに開いていれば何もしない） */
function openSettingsPanel() {
  openSettings({
    theme,
    fontScale,
    getShowHidden: () => showHidden,
    setShowHidden,
    extApps,
    wsl,
    // 外部アプリの登録を楽にする（apps.rs）。一覧から選ぶ / ファイルダイアログで選ぶ。
    listInstalledApps,
    pickProgramFile: () => pickProgramFile(appCaps.platform === 'windows'),
    // 既定オープン（Enter / ダブルクリック）の行き先。WSL のときだけ設定に出す。
    getDefaultOpen: () => resolveDefaultTarget(wslDefaultOpen, wsl),
    setDefaultOpen: (v) => {
      wslDefaultOpen = v;
      storeDefaultOpen(v);
    },
    getKeyGuide: () => keyGuideOn,
    setKeyGuide: (v) => setKeyGuide(v),
    getThumbnails: () => thumbsEnabled,
    setThumbnails: (v) => {
      storeThumbnails(v);
      setThumbsEnabled(v);
    },
    pdfExt: {
      getEnabled: () => pdfEnabled,
      setEnabled: (v) => {
        pdfEnabled = v;
        storePdfPreview(v);
        preview.refresh();
      },
      status: async () => {
        const st = await extensionStatus(PDF_EXT_ID);
        pdfInstalled = !!st?.installed;
        return st;
      },
      install: async (onProgress) => {
        await installExtension(PDF_EXT_ID, onProgress);
        resetPdfEngine();
        await refreshPdfInstalled();
      },
      uninstall: async () => {
        await uninstallExtension(PDF_EXT_ID);
        resetPdfEngine();
        await refreshPdfInstalled();
      },
    },
  });
}

/** 拡張を入れ直した・消したら、読み込み済みのエンジンを捨てる（読んでいなければ何もしない）。 */
function resetPdfEngine() {
  import('./features/pdf/adapter.js').then((m) => m.resetEngine()).catch(() => {});
}

/** 設定画面を開閉する（Ctrl+, とメニューから） */
function toggleSettings() {
  if (isSettingsOpen()) {
    closeSettings();
    return;
  }
  openSettingsPanel();
}

/**
 * メニューバーの定義。items を関数にすると開くたびに現在の状態を反映できる
 * （チェック状態など）。
 */
function buildMenuDefinition() {
  return [
    {
      label: 'ファイル(F)',
      accessKey: 'F',
      items: () =>
        buildFileMenuItems(
          {
            hasEntry: !!activeFilePane()?.getCursorEntry(),
            wsl: wsl.available,
            openWithDialog: appCaps.openWithDialog,
            safe: safemode.isSafe(),
          },
          {
            openApp: () => runPrefixAction('open:app'),
            reveal: () => runPrefixAction('open:reveal'),
            openWith: openWithFromMenu,
            chooseApp: () => runPrefixAction('open:with:choose'),
            openWindows: () => runPrefixAction('open:windows'),
            explorer: () => runPrefixAction('open:explorer'),
            newWindow: () => openNewWindow(),
            closeWindow: () => window.close(),
            newTab: () => newTab(panes.getActive()),
            closeTab: () => closeTab(panes.getActive()),
            remote: openRemoteView,
            workspaces: () => workspacesView.open(),
            addFavorite: addCurrentToFavorites,
            toggleMode: () => safemode.toggle(),
            quit: quitApp,
          },
        ),
    },
    {
      label: '編集(E)',
      accessKey: 'E',
      // 対象・宛先の有無で項目を無効化する判定は core/editmenu.js（純粋）に集約。
      // ここでは現在の状態を集めて action を注入するだけ。
      items: () => {
        const fp = activeFilePane();
        const targets = fp ? fp.getTargetEntries() : [];
        return [
          ...buildEditMenuItems(
            {
              targetCount: targets.length,
              hasDest: !!filePanes[panes.getInactive()]?.getCurrentDir(),
              hasCursor: !!(fp && fp.getCursorEntry()),
            },
            {
              copy: opCopy,
              move: opMove,
              rename: opRename,
              trash: opTrash,
              deletePermanent: opDeletePermanent,
              makeFolder: opMakeFolder,
              makeFile: opMakeFile,
            },
          ),
          { separator: true },
          ...buildEditExtraItems(
            {
              targetCount: targets.length,
              canPaste: !fileClipboard.isEmpty() && !!fp?.getCurrentDir(),
              hasSelection: !!fp && fp.getSelectedCount() > 0,
              hasEntry: !!fp?.getCursorEntry(),
            },
            {
              copy: clipboardCopy,
              cut: clipboardCut,
              paste: clipboardPaste,
              selectAll: () => fp?.selectAllEntries(),
              clearSelection: () => fp?.clearSelection(),
              copyPath: () => runPrefixAction('copy:path'),
              copyName: () => runPrefixAction('copy:name'),
              copyDir: () => runPrefixAction('copy:dir'),
            },
          ),
        ];
      },
    },
    {
      label: '移動(G)',
      accessKey: 'G',
      items: () => {
        const hist = navHistory[panes.getActive()];
        return buildGoMenuItems(
          { canBack: !!hist?.canBack(), canForward: !!hist?.canForward() },
          {
            parent: () => activeFilePane()?.goParent(),
            back: () => navGo(-1),
            forward: () => navGo(1),
            pathInput: () => beginPathInput(),
            search: openSearch,
            otherPane: () => panes.toggle(),
            nextTab: () => switchTab(panes.getActive(), 1),
            prevTab: () => switchTab(panes.getActive(), -1),
            tabLeft: () => runPrefixAction('tab:left'),
            tabRight: () => runPrefixAction('tab:right'),
            sidebar: toggleSidebarFocus,
          },
        );
      },
    },
    {
      label: '表示(V)',
      accessKey: 'V',
      items: () => [
        {
          label: previewPlacement.isOpen() ? '✓ プレビュー' : 'プレビュー',
          shortcut: 'Ctrl+P',
          action: () => previewPlacement.toggle(),
        },
        { separator: true },
        {
          label: showHidden ? '✓ 隠しファイルを表示' : '隠しファイルを表示',
          shortcut: 'Ctrl+H',
          action: toggleHidden,
        },
        { separator: true },
        {
          label: `並び替え（${SORT_LABELS[activeSort().get().key]} ${
            activeSort().get().dir === 'asc' ? '▲' : '▼'
          }）`,
          disabled: true,
        },
        ...SORT_KEYS.map((k) => ({
          label: `${activeSort().get().key === k ? '✓ ' : '　'}${SORT_LABELS[k]}`,
          shortcut: k === 'ext' ? 's e' : `s ${k[0]}`,
          action: () => activeSort().applyKey(k),
        })),
        { label: '　並び順を反転', shortcut: 's r', action: () => activeSort().reverse() },
        { separator: true },
        { label: '表示の種類', disabled: true },
        ...viewMenuItems(activeFilePane(), panes.getActive()),
        { separator: true },
        {
          label: `絞り込み${
            activeFilePane() && isFilterActive(activeFilePane().getFilter()) ? '（中）' : ''
          }`,
          disabled: true,
        },
        ...buildFilterMenuItems(
          activeFilePane() ? activeFilePane().getFilter() : null,
          filterActions(activeFilePane()),
        ),
        { separator: true },
        { label: '再読込', shortcut: 'Ctrl+R', action: reloadActivePane },
        { separator: true },
        ...THEMES.map((t) => ({
          label: `${theme.get() === t ? '✓ ' : ''}${THEME_LABELS[t]}`,
          action: () => theme.set(t),
        })),
        { separator: true },
        { label: '文字を大きく', shortcut: 'Ctrl++', action: () => applyFontScale('increase') },
        { label: '文字を小さく', shortcut: 'Ctrl+-', action: () => applyFontScale('decrease') },
        {
          label: '文字サイズをリセット',
          shortcut: 'Ctrl+0',
          action: () => applyFontScale('reset'),
        },
        { separator: true },
        { label: 'メニューバーを隠す', shortcut: 'Ctrl+Shift+B', action: toggleMenuBar },
        {
          label: keyGuideOn ? '✓ キーガイドを表示' : 'キーガイドを表示',
          shortcut: 'v → k',
          action: () => setKeyGuide(!keyGuideOn),
        },
        { separator: true },
        { label: '設定…', shortcut: 'Ctrl+,', action: toggleSettings },
      ],
    },
    {
      label: 'ヘルプ(H)',
      accessKey: 'H',
      items: () =>
        buildHelpMenuItems(
          { version: appVer },
          {
            shortcuts: () => help.toggle(),
            crashLog: openCrashLog,
            update: () => checkForUpdates({ manual: true, notify: toast, currentVersion: appVer }),
          },
        ),
    },
  ];
}

/**
 * 異常終了の記録（crash.log）を、今のペインで開く。記録があればそのファイルに
 * カーソルを合わせ、無ければ置き場のフォルダを開く。
 */
async function openCrashLog() {
  try {
    const loc = await crashLogLocation();
    if (!loc) {
      toast('デスクトップ版でのみ利用できます');
      return;
    }
    await navigatePane(panes.getActive(), loc, { raw: true });
  } catch (e) {
    toast('記録の場所を開けませんでした: ' + (e && e.message ? e.message : e));
  }
}

/**
 * 文字サイズを増減/リセットし、結果を通知する。
 * キーボードとステータスバーのボタンで同じ経路を通す。
 * @param {'increase'|'decrease'|'reset'} action
 */
function applyFontScale(action) {
  const pct = toPercent(fontScale[action]());
  toast(`文字サイズ: ${pct}%`);
}

/**
 * Ctrl+ホイールのルーティング。
 * プレビュー画像の上では画像ズーム (FR-16) を優先し、それ以外は文字サイズ
 * 増減 (NFR-U5) に使う。どちらも webview 既定のズームは preventDefault で抑える。
 */
function onWheel(e) {
  // Ctrl+Shift+ホイール: アイコン表示のペインの上ならアイコンの大きさ
  if (e.ctrlKey && e.shiftKey) {
    const list = e.target && e.target.closest ? e.target.closest('.pane-list.icon-view') : null;
    if (list) {
      const d = e.deltaY || e.deltaX; // Shift+ホイールを横スクロールにする環境がある
      e.preventDefault();
      if (d) changeIconSize(d < 0 ? 1 : -1);
      return;
    }
  }
  const holder = e.target && e.target.closest ? e.target.closest('.preview-image') : null;
  if (holder && e.ctrlKey) {
    const dir = wheelZoomDir(e);
    if (dir) {
      e.preventDefault();
      previewZoom.zoom(dir);
      applyImageMode(holder);
    }
    return;
  }
  const action = wheelFontScaleAction(e);
  if (!action) return;
  e.preventDefault();
  applyFontScale(action);
}

function syncFontScale(scale) {
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.style.setProperty('--font-scale', String(scale));
  }
  const label = typeof document !== 'undefined' && document.getElementById('font-reset');
  if (label) {
    label.textContent = `${toPercent(scale)}%`;
    label.title = `文字サイズ ${toPercent(scale)}%（クリックで100%に戻す）`;
  }
  storeFontScale(scale);
}

function syncActivePane(active) {
  for (const p of [PANE.LEFT, PANE.RIGHT]) {
    const el = paneEl(p);
    if (!el) continue;
    el.classList.toggle('active', p === active);
  }
  const el = paneEl(active);
  if (el && document.activeElement !== el) el.focus();
  updateStatus();
  // プレビューはアクティブペインのカーソルに追従する
  const fp = filePanes[active];
  preview.setTarget(fp ? fp.getCursorEntry() : null);
  sessionSaver.schedule(); // アクティブペインの変更を保存
}

/**
 * ステータスバーのパスを 1 行に収める。入り切らなければ途中の階層を … に畳み、
 * 現在地（末尾）を残す。全文はツールチップで見られる。
 */
function fitStatusPath(el, full) {
  el.textContent = full;
  el.title = full;
  const max = maxPathCollapse(full);
  for (let k = 1; k <= max && el.scrollWidth > el.clientWidth; k += 1) {
    el.textContent = collapsePathText(full, k);
  }
}

function updateStatus(info) {
  const fp = activeFilePane();
  // 絞り込みの有無・アクティブペインの切替をキーガイドに反映する
  if (keyGuideOn) renderKeyGuide();
  const pathEl = document.getElementById('status-path');
  const selEl = document.getElementById('status-selection');
  const dir = info ? info.dir : fp && fp.getCurrentDir();
  const entry = info ? info.entry : fp && fp.getCursorEntry();
  const count = info ? info.count : fp && fp.getCount();
  if (pathEl) fitStatusPath(pathEl, isRemote(dir) ? remoteLabel(dir) : dir || '');
  if (selEl) {
    const name = entry ? entry.name : '';
    const picked =
      info && info.selectedCount != null ? info.selectedCount : fp && fp.getSelectedCount();
    const base = count != null ? `${count} 件${name ? ' / ' + name : ''}` : '';
    selEl.textContent = picked > 0 ? `${base}（${picked} 件選択）` : base;
  }
}

async function refreshPanes() {
  const jobs = [];
  for (const p of [PANE.LEFT, PANE.RIGHT]) {
    const fp = filePanes[p];
    // reload はカーソル（パス一致）と表示位置を保つ。load だと先頭へ戻ってしまう
    if (fp && fp.getCurrentDir()) jobs.push(fp.reload());
  }
  await Promise.all(jobs);
  updateStatus();
}

// 外部変更の自動反映 (FR-19)。inotify 系はWSL/mnt・ネットワークドライブで届か
// ないことがあるため、ディレクトリ署名を定期比較して変化時のみ再読込する。
const AUTO_REFRESH_MS = 1500;
const polledDir = { left: null, right: null }; // 前回ポーリング時の dir
const polledSig = { left: null, right: null }; // 前回の署名

// リモート (FR-20) は回線越しに一覧を取るので間隔を空け、前回の問い合わせが
// 返るまで次を出さない（回線断のとき ssh の起動が積み重ならないように）。
const REMOTE_POLL_EVERY = 4; // AUTO_REFRESH_MS の何回に 1 回か（= 6 秒）
let pollTick = 0;
const polling = { left: false, right: false };

async function pollPaneOnce(p) {
  const fp = filePanes[p];
  const dir = fp && fp.getCurrentDir();
  if (!dir || polling[p]) return;
  if (isRemote(dir) && pollTick % REMOTE_POLL_EVERY !== 0) return;
  let sig;
  polling[p] = true;
  try {
    sig = await dirSignature(dir);
  } catch {
    return; // 取得失敗（消えた等）は次回に任せる
  } finally {
    polling[p] = false;
  }
  if (fp.getCurrentDir() !== dir) return; // ポーリング中に移動した
  if (polledDir[p] !== dir) {
    // ディレクトリが変わった直後は基準化のみ（誤再読込を避ける）
    polledDir[p] = dir;
    polledSig[p] = sig;
    return;
  }
  if (sig !== polledSig[p]) {
    polledSig[p] = sig;
    await fp.reload(); // カーソル/選択は保持される
    if (p === panes.getActive()) {
      updateStatus();
      preview.setTarget(fp.getCursorEntry()); // 表示中のファイルが変わっていれば読み直す
    }
  }
}

function startAutoRefresh() {
  setInterval(() => {
    if (typeof document !== 'undefined' && document.hidden) return; // 非表示中は休む
    pollTick += 1;
    pollPaneOnce(PANE.LEFT);
    pollPaneOnce(PANE.RIGHT);
  }, AUTO_REFRESH_MS);
}

/** アクティブペインを手動で再読込する（Ctrl+R）。 */
function reloadActivePane() {
  reloadPane(panes.getActive());
}

/** 指定のペインを手動で再読込する（Ctrl+R・見出しの ↻ ボタン）。 */
function reloadPane(p) {
  const fp = filePanes[p];
  if (!fp || !fp.getCurrentDir()) return;
  polledDir[p] = null; // 次のポーリングで基準化し直す
  fp.reload().then(() => {
    if (fp === activeFilePane()) {
      updateStatus();
      preview.setTarget(fp.getCursorEntry());
    }
  });
}

// アクティブペインの選択項目を、非アクティブペインのディレクトリへ
// コピー/移動/削除の対象は「選択があればそれ、無ければカーソル位置の1件」。
// リネームだけは対象が1つに定まる必要があるのでカーソル位置を使う。
function opCopy() {
  const src = activeFilePane();
  const dest = filePanes[panes.getInactive()];
  if (src && dest) fileOps.copy(src.getTargetEntries(), dest.getCurrentDir());
}
function opMove() {
  const src = activeFilePane();
  const dest = filePanes[panes.getInactive()];
  if (src && dest) fileOps.move(src.getTargetEntries(), dest.getCurrentDir());
}
function opTrash() {
  const fp = activeFilePane();
  if (fp) fileOps.trash(fp.getTargetEntries());
}
function opDeletePermanent() {
  const fp = activeFilePane();
  if (fp) fileOps.deletePermanent(fp.getTargetEntries());
}
function opRename() {
  const fp = activeFilePane();
  if (fp) fileOps.rename(fp.getCursorEntry());
}
// ===== 右クリックメニュー（ファイル一覧以外の部品）=====
// 画面全体の contextmenu をここで受け、部品ごとのメニューを出す。ブラウザ既定のメニューは
// 出さない（文字入力欄だけは残す）。ファイル一覧は filepane が先に受けて止める。

/** 場所に共通の操作（反対のペイン・新しいタブ・新しいウィンドウ・コピー・お気に入り） */
function locationActions(p = panes.getActive()) {
  return {
    open: (path) => navigatePane(p, path),
    openOther: (path) => navigatePane(p === PANE.LEFT ? PANE.RIGHT : PANE.LEFT, path),
    openNewTab: async (path) => {
      await newTab(p);
      await navigatePane(p, path);
    },
    openNewWindow: (path) => openNewWindow(path),
    copyPath: (path) => copyText(path),
    addFavorite: (path) => addFavoriteFor(path),
    reveal: (path) => (isRemote(path) ? [] : revealMenuItems(path)),
  };
}

async function addFavoriteFor(path) {
  if (!path) return;
  const base = defaultBookmarkName(path);
  const name = await promptName('お気に入りに追加', base);
  if (name == null) return;
  favorites.addBookmark(name.trim() || base, path);
  toast('お気に入りに追加しました');
}

/** お気に入りのノードの親フォルダ（最上位なら null）と、全フォルダの一覧 */
function favTreeInfo(id) {
  let parent = null;
  const folders = [];
  const walk = (nodes, par, trail) => {
    for (const n of nodes) {
      if (n.id === id) parent = par;
      if (n.type === 'folder') {
        folders.push({ node: n, trail: [...trail, n.name] });
        walk(n.children, n, [...trail, n.name]);
      }
    }
  };
  walk(favorites.getRoot(), null, []);
  return { parent, folders };
}

/** フォルダへ移動…: 移せるフォルダ（自分と自分の配下は除く）を同じ位置に並べる */
function showMoveToFolderMenu(x, y, id) {
  const self = favorites.find(id);
  const { parent, folders } = favTreeInfo(id);
  const inside = (folder) => {
    const has = (n) => n.id === folder.id || (n.children || []).some(has);
    return self && self.type === 'folder' && has(self);
  };
  const items = folders
    .filter((f) => !inside(f.node) && (!parent || f.node.id !== parent.id))
    .map((f) => ({
      label: f.trail.join(' / '),
      action: () => favorites.move(id, f.node.id, 'into'),
    }));
  if (parent) {
    items.unshift(
      { label: '（最上位）', action: () => moveFavToTop(id) },
      ...(items.length ? [{ separator: true }] : []),
    );
  }
  if (!items.length) {
    toast('移せるフォルダがありません');
    return;
  }
  showMenu(x, y, items);
}

function moveFavToTop(id) {
  // 1 段ずつ外へ出す（最上位に着くまで）
  for (let i = 0; i < 100 && favTreeInfo(id).parent; i++) {
    if (!favorites.outdent(id)) break;
  }
}

function favMenuItems(id, x, y) {
  const node = favorites.find(id);
  if (!node) return [];
  const { parent, folders } = favTreeInfo(id);
  const reorder = !!(favView && favView.reorderAllowed());
  const state = {
    reorder,
    inFolder: !!parent,
    hasFolders: folders.some((f) => f.node.id !== id),
  };
  const common = {
    rename: async () => {
      const title = node.type === 'folder' ? 'フォルダ名' : 'お気に入りの名前';
      const n = await promptName(title, node.name);
      if (n && n.trim()) favorites.rename(id, n.trim());
    },
    moveUp: () => favorites.moveBy(id, -1),
    moveDown: () => favorites.moveBy(id, 1),
    moveToFolder: () => showMoveToFolderMenu(x, y, id),
    outdent: () => favorites.outdent(id),
  };
  if (node.type === 'folder') {
    const childCount = node.children.length;
    return buildFavFolderMenu(
      { ...state, open: node.open, childCount },
      {
        ...common,
        toggle: () => favorites.toggleOpen(id),
        addFolderInside: async () => {
          const name = await promptName('フォルダ名', '新しいフォルダ');
          if (name && name.trim()) favorites.addFolder(name.trim(), id);
        },
        remove: async () => {
          if (
            childCount &&
            !(await confirmDialog(
              `フォルダ「${node.name}」を中の ${childCount} 件ごと削除します。よろしいですか？`,
            ))
          ) {
            return;
          }
          favorites.remove(id);
        },
      },
    );
  }
  return buildFavBookmarkMenu(
    { ...state, path: node.path },
    {
      ...locationActions(),
      ...common,
      editTags: () => favView && favView.editTags(id),
      remove: () => favorites.remove(id),
    },
  );
}

function tabMenuItems(p, index) {
  const tl = paneTabs[p];
  if (!tl) return [];
  const list = tl.list();
  const dir = list[index] ? list[index].dir : '';
  return buildTabMenu(
    { index, count: list.length, dir },
    {
      ...locationActions(p),
      close: (i) => closeTab(p, i),
      closeOthers: (i) => {
        saveActiveTabState(p);
        for (let j = tl.count() - 1; j >= 0; j--) if (j !== i) tl.close(j);
        tl.activate(0);
        switchToActiveTab(p);
        sessionSaver.schedule();
      },
      closeRight: (i) => {
        saveActiveTabState(p);
        const wasActive = tl.activeIndex();
        for (let j = tl.count() - 1; j > i; j--) tl.close(j);
        if (wasActive > i) {
          tl.activate(i);
          switchToActiveTab(p);
        } else renderTabs(p);
        sessionSaver.schedule();
      },
      duplicate: (i) => {
        selectTab(p, i);
        newTab(p);
      },
      moveLeft: (i) => reorderTab(p, i, i - 1),
      moveRight: (i) => reorderTab(p, i, i + 2),
    },
  );
}

function contextItemsFor(t, x, y) {
  const p = t.pane || panes.getActive();
  const fp = filePanes[p];
  switch (t.kind) {
    case 'tab':
      return tabMenuItems(p, t.index);
    case 'tabstrip':
      return buildTabStripMenu({ newTab: () => newTab(p) });
    case 'crumb':
      return buildCrumbMenu(t.path, locationActions(p));
    case 'header':
      return buildHeaderMenu(fp && fp.getCurrentDir(), {
        ...locationActions(p),
        pathInput: () => {
          panes.setActive(p);
          beginPathInput();
        },
        parent: () => fp && fp.goParent(),
        reload: () => {
          panes.setActive(p);
          reloadPane(p);
        },
        addCurrent: () => addFavoriteFor(fp && fp.getCurrentDir()),
      });
    case 'columns':
      return buildColumnsMenu(
        sortStates[p].get(),
        SORT_KEYS.map((k) => [k, SORT_LABELS[k]]),
        buildFilterMenuItems(fp ? fp.getFilter() : null, filterActions(fp)),
        { sortBy: (k) => sortStates[p].applyKey(k), reverse: () => sortStates[p].reverse() },
      );
    case 'place':
      return buildPlaceMenu(t.path, locationActions());
    case 'fav':
      return favMenuItems(t.id, x, y);
    case 'favgroup':
      return buildFavGroupMenu(
        { collapsed: favViewState.isCollapsed(t.key) },
        {
          toggle: () => favViewState.toggleCollapsed(t.key),
          collapseAll: () => setAllGroups(true),
          expandAll: () => setAllGroups(false),
          ungroup: () => favViewState.update({ group: 'none' }),
        },
      );
    case 'tag': {
      const cur = favViewState.get().tag;
      return buildTagMenu(
        { tag: t.tag, active: !!cur && cur.toLowerCase() === t.tag.toLowerCase() },
        {
          filterTag: (tag) => favViewState.update({ tag }),
          clearTag: () => favViewState.update({ tag: null }),
          groupByTag: () => favViewState.update({ group: 'tag' }),
        },
      );
    }
    case 'favblank':
      return buildFavBlankMenu(favView ? favView.optionItems() : [], {
        addCurrent: addCurrentToFavorites,
        addFolder: async () => {
          const name = await promptName('フォルダ名', '新しいフォルダ');
          if (name && name.trim()) favorites.addFolder(name.trim());
        },
      });
    case 'searchhit':
      return buildSearchHitMenu(t.path, {
        open: (path) => search.chooseByPath(path),
        copyPath: (path) => copyText(path),
      });
    case 'preview': {
      const sel = typeof window.getSelection === 'function' ? String(window.getSelection()) : '';
      const entry = activeFilePane() && activeFilePane().getCursorEntry();
      return buildPreviewMenu(
        { hasSelection: !!sel, path: entry && !entry.is_dir ? entry.path : null },
        {
          copySelection: () => copyText(sel),
          openApp: (path) => openWith('open', path),
          copyPath: (path) => copyText(path),
          closePreview: () => previewPlacement.close(),
        },
      );
    }
    default:
      return [];
  }
}

/** まとめ見出しを全部たたむ / 開く */
function setAllGroups(collapse) {
  const keys = favView ? favView.groupKeys() : [];
  for (const k of keys) {
    if (favViewState.isCollapsed(k) !== collapse) favViewState.toggleCollapsed(k);
  }
}

function onDocumentContextMenu(e) {
  if (e.defaultPrevented) return; // ファイル一覧など、部品が自分で出したもの
  const t = contextTargetOf(e.target);
  if (t.kind === 'native') return;
  e.preventDefault();
  const items = contextItemsFor(t, e.clientX, e.clientY);
  if (items.length) showMenu(e.clientX, e.clientY, items);
}

/** 新しいウィンドウを開く。場所を省くとアクティブペインの今のフォルダ */
function openNewWindow(path) {
  const fp = activeFilePane();
  const dir = path || (fp && fp.getCurrentDir()) || null;
  newWindow(dir).catch((e) =>
    toast('新しいウィンドウを開けません: ' + (e && e.message ? e.message : e)),
  );
}

/**
 * 起動中に「tana DIR」などで場所を指定して起動されたとき（最初のウィンドウだけが受ける）。
 * 今の表示を残すため、アクティブペインの新しいタブで開く。
 */
async function openPathFromLaunch(path) {
  if (typeof path !== 'string' || !path) return;
  const p = panes.getActive();
  // 新しいタブの読み込みが済んでから移る（先に移ると、後から終わる読み込みで元の場所に戻る）
  await newTab(p);
  await navigatePane(p, path);
}

/** 終了（すべてのウィンドウを閉じる）。プロセス終了が使えなければこのウィンドウだけ閉じる */
async function quitApp() {
  sessionSaver.flush();
  try {
    const { exit } = await import('@tauri-apps/plugin-process');
    await exit(0);
  } catch {
    window.close();
  }
}

/** fp の今の場所に新しいフォルダ / 空ファイルを作り、できたらカーソルをそこへ合わせる */
async function makeNewIn(fp, kind) {
  if (!fp) return;
  const dir = fp.getCurrentDir();
  const created =
    kind === 'file' ? await fileOps.makeNewFile(dir) : await fileOps.makeNewFolder(dir);
  // 作成中に別の場所へ移っていたら、カーソルは動かさない
  if (created && fp.getCurrentDir() === dir) fp.applyViewState({ cursorPath: created });
}
/**
 * 絞り込みの操作（キー f → … / 表示メニュー / 右クリック共通）。fp はそのペイン。
 * フォルダだけ・ファイルだけは、もう一度選ぶと解除（切替）。
 */
function filterActions(fp) {
  const cur = () => (fp ? fp.getFilter() : { type: 'all', exts: [] });
  const set = (f) => fp && fp.setFilter(f);
  return {
    dirs: () => set(cur().type === 'dirs' ? null : { type: 'dirs' }),
    files: () =>
      set(cur().type === 'files' ? { type: 'all', exts: cur().exts } : { ...cur(), type: 'files' }),
    images: () => set(cur().type === 'images' ? null : { type: 'images' }),
    ext: async () => {
      if (!fp) return;
      const now = cur();
      const entry = fp.getCursorEntry();
      // 既定: 指定中の拡張子、無ければカーソル行のファイルの拡張子
      const def = now.exts.length
        ? now.exts.join(' ')
        : entry && !entry.is_dir
          ? extOf(entry.name)
          : '';
      const text = await promptName('表示する拡張子（空白・カンマ区切り。例: md txt）', def);
      if (text == null) return;
      const exts = parseExtList(text);
      // フォルダだけ表示中に拡張子を指定したら、そのファイルが見えるように戻す
      set({ type: now.type === 'dirs' ? 'all' : now.type, exts });
    },
    clear: () => set(null),
  };
}
function opMakeFolder() {
  makeNewIn(activeFilePane(), 'folder');
}
function opMakeFile() {
  makeNewIn(activeFilePane(), 'file');
}
// ファイルクリップボード操作 (FR-02)。登録（コピー/切り取り）は非破壊なので
// 安全モードでも可。貼り付けの実操作は fileOps 側で安全モードのゲートに掛かる。
function clipboardCopy() {
  const fp = activeFilePane();
  const targets = fp ? fp.getTargetEntries() : [];
  if (!targets.length) return false;
  fileClipboard.copy(targets);
  toast(targets.length === 1 ? 'コピーしました' : `${targets.length} 件をコピー`);
  return true;
}
function clipboardCut() {
  const fp = activeFilePane();
  const targets = fp ? fp.getTargetEntries() : [];
  if (!targets.length) return false;
  fileClipboard.cut(targets);
  toast(targets.length === 1 ? '切り取りました' : `${targets.length} 件を切り取り`);
  return true;
}
function clipboardPaste() {
  if (fileClipboard.isEmpty()) return false;
  const fp = activeFilePane();
  const dir = fp && fp.getCurrentDir();
  if (!dir) return false;
  const { op, entries } = fileClipboard.get();
  if (op === 'move') {
    // 切り取りは一度きり。実行前にクリアして二重貼り付け（元が消えて失敗）を防ぐ。
    fileClipboard.clear();
    fileOps.move(entries, dir);
  } else {
    fileOps.copy(entries, dir);
  }
  return true;
}

function navigateActive(path) {
  const fp = activeFilePane();
  if (!fp || !path) return;
  // リモート（お気に入り等）は接続の失敗があり得るので、理由を出せる経路で開く
  if (isRemote(path)) navigatePane(panes.getActive(), path);
  else fp.load(path);
}
function focusActivePane() {
  const el = paneEl(panes.getActive());
  if (el) el.focus();
}
// Ctrl+B でサイドバーのフォーカスを巡回する: ペイン → 場所 → お気に入り → ペイン。
// 場所/お気に入りが空のセクションは飛ばす。
function toggleSidebarFocus() {
  if (placesView && placesView.isFocused()) {
    if (favView && favView.focusFirst && hasFavoriteRows()) favView.focusFirst();
    else focusActivePane();
    return;
  }
  if (favView && favView.isFocused()) {
    focusActivePane();
    return;
  }
  if (placesView) placesView.focusFirst();
  if (placesView && placesView.isFocused()) return;
  if (favView) favView.focusFirst();
}

/** お気に入りに1件以上の行があるか（フォーカス移動先の有無判定に使う） */
function hasFavoriteRows() {
  const el = document.getElementById('favorites');
  return !!(el && el.querySelector('.fav-row'));
}

/** サイドバー（場所 or お気に入り）のいずれかがフォーカス中か */
function sidebarFocused() {
  return !!((placesView && placesView.isFocused()) || (favView && favView.isFocused()));
}
async function addCurrentToFavorites() {
  const fp = activeFilePane();
  const dir = fp && fp.getCurrentDir();
  if (!dir) return;
  const base = defaultBookmarkName(dir);
  const name = await promptName('お気に入りに追加', base);
  if (name == null) return;
  favorites.addBookmark(name.trim() || base, dir);
  toast('お気に入りに追加しました');
}

function setShowHidden(next) {
  if (showHidden === next) return;
  toggleHidden();
}

function toggleHidden() {
  showHidden = !showHidden;
  if (filePanes.left) filePanes.left.setShowHidden(showHidden);
  if (filePanes.right) filePanes.right.setShowHidden(showHidden);
  const el = document.getElementById('status-hidden');
  if (el) el.textContent = showHidden ? '隠し: 表示' : '';
  updateStatus();
}

function isEditableTarget(t) {
  return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
}

function onKeydown(e) {
  // ドロップダウンが開いている間はファイラのキー操作をしない（カーソルが動く
  // 等の漏れを防ぐ）。menu.js が ↑↓/Home/End/Enter/Esc を、ここが ←→（隣
  // メニュー）と Alt+文字（隣メニューへ切替）を担当する。判定は menu.js の
  // 実ドロップダウン有無を唯一の真実源にする。
  if (isMenuVisible()) {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (moveOpenMenu(e.key === 'ArrowRight' ? 1 : -1)) e.preventDefault();
      return;
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.length === 1) {
      if (openMenuByAccessKey(e.key)) e.preventDefault();
      return;
    }
    return;
  }
  // 検索オーバーレイ (FR-18): 表示中は Ctrl+F で閉じる以外を searchview に委ねる。
  if (search.isOpen()) {
    if (
      e.ctrlKey &&
      !e.altKey &&
      !e.metaKey &&
      (e.code === 'KeyF' || e.key.toLowerCase() === 'f')
    ) {
      e.preventDefault();
      search.close();
    }
    return;
  }
  // ワークスペース オーバーレイ表示中は本体のキー操作をしない（overlay 側で処理）
  if (workspacesView.isOpen()) return;
  if (remoteView.isOpen()) return; // リモート接続画面も同様

  // 検索を開く: Ctrl+F または / （vim 風。入力欄では無効）
  if (
    (e.ctrlKey && !e.altKey && !e.metaKey && (e.code === 'KeyF' || e.key.toLowerCase() === 'f')) ||
    (!e.ctrlKey && !e.altKey && !e.metaKey && e.key === '/' && !isEditableTarget(e.target))
  ) {
    e.preventDefault();
    openSearch();
    return;
  }

  // ナビゲーション履歴: Alt+← 戻る / Alt+→ 進む (FR-17)。h(親)/l(開く) とは
  // 別概念（時系列の移動）。ブラウザ/Explorer と同じ操作感。
  if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    e.preventDefault();
    navGo(e.key === 'ArrowLeft' ? -1 : 1);
    return;
  }
  // Alt+文字 で対応するメニューを直接開く（Alt 単押しは altTap 側で処理）。
  // Tana はエディタを持たないので Alt+文字は安全に奪える。
  if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.length === 1) {
    if (openMenuByAccessKey(e.key)) {
      e.preventDefault();
      return;
    }
  }

  // 安全/操作モード切替: Ctrl+Shift+Space
  if (e.ctrlKey && e.shiftKey && (e.code === 'Space' || e.key === ' ')) {
    e.preventDefault();
    safemode.toggle();
    return;
  }
  // メニューバー開閉: Ctrl+Shift+B（Fude と同じ）
  if (e.ctrlKey && e.shiftKey && (e.code === 'KeyB' || e.key.toLowerCase() === 'b')) {
    e.preventDefault();
    toggleMenuBar();
    return;
  }
  // リモート接続画面: Ctrl+Shift+X（Fude と同じ。o → s でも開く, FR-20）
  if (e.ctrlKey && e.shiftKey && !e.altKey && (e.code === 'KeyX' || e.key.toLowerCase() === 'x')) {
    e.preventDefault();
    openRemoteView();
    return;
  }
  // タブ (FR-08): Ctrl+Tab 次 / Ctrl+Shift+Tab 前 / Ctrl+T 新規 / Ctrl+W 閉じる
  if (e.ctrlKey && !e.altKey && !e.metaKey && e.key === 'Tab') {
    e.preventDefault();
    switchTab(panes.getActive(), e.shiftKey ? -1 : 1);
    return;
  }
  if (
    e.ctrlKey &&
    !e.altKey &&
    !e.metaKey &&
    !e.shiftKey &&
    !isEditableTarget(e.target) &&
    (e.code === 'KeyT' || e.key.toLowerCase() === 't')
  ) {
    e.preventDefault();
    newTab(panes.getActive());
    return;
  }
  if (
    e.ctrlKey &&
    !e.altKey &&
    !e.metaKey &&
    !e.shiftKey &&
    !isEditableTarget(e.target) &&
    (e.code === 'KeyW' || e.key.toLowerCase() === 'w')
  ) {
    e.preventDefault();
    closeTab(panes.getActive());
    return;
  }
  // ウィンドウ: Ctrl+Shift+N で新しいウィンドウ（今のフォルダ）、Ctrl+Shift+W で閉じる
  if (e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey && !isEditableTarget(e.target)) {
    if (e.code === 'KeyN' || e.key.toLowerCase() === 'n') {
      e.preventDefault();
      openNewWindow();
      return;
    }
    if (e.code === 'KeyW' || e.key.toLowerCase() === 'w') {
      e.preventDefault();
      window.close();
      return;
    }
  }
  // コンテキストメニュー: Shift+F10 / メニューキー（キーボードからも到達可能に）
  if ((e.shiftKey && e.key === 'F10') || e.key === 'ContextMenu') {
    e.preventDefault();
    const fp = activeFilePane();
    if (fp) {
      const pt = fp.getCursorPoint();
      showEntryMenu(panes.getActive(), {
        entry: fp.getCursorEntry(),
        x: pt.x,
        y: pt.y,
        fromKeyboard: true,
      });
    }
    return;
  }
  // パス入力: Ctrl+L（ブラウザ/ファイラの慣習に合わせる）(FR-12)
  if (e.ctrlKey && !e.altKey && !e.shiftKey && (e.code === 'KeyL' || e.key.toLowerCase() === 'l')) {
    e.preventDefault();
    beginPathInput();
    return;
  }
  // 設定: Ctrl+,（Fude と同じ）
  if (e.ctrlKey && !e.altKey && (e.code === 'Comma' || e.key === ',')) {
    e.preventDefault();
    toggleSettings();
    return;
  }
  // 隠しファイル表示切替: Ctrl+H (FR-15)
  if (e.ctrlKey && !e.shiftKey && !e.altKey && (e.code === 'KeyH' || e.key.toLowerCase() === 'h')) {
    e.preventDefault();
    toggleHidden();
    return;
  }
  // お気に入りに現在地を追加: Ctrl+D (FR-05)
  if (e.ctrlKey && !e.shiftKey && !e.altKey && (e.code === 'KeyD' || e.key.toLowerCase() === 'd')) {
    e.preventDefault();
    addCurrentToFavorites();
    return;
  }
  // サイドバー(お気に入り) ⇄ ペイン のフォーカス切替: Ctrl+B
  if (e.ctrlKey && !e.shiftKey && !e.altKey && (e.code === 'KeyB' || e.key.toLowerCase() === 'b')) {
    e.preventDefault();
    toggleSidebarFocus();
    return;
  }
  // 全選択: Ctrl+A (FR-11)
  if (e.ctrlKey && !e.shiftKey && !e.altKey && (e.code === 'KeyA' || e.key.toLowerCase() === 'a')) {
    e.preventDefault();
    const fp = activeFilePane();
    if (fp) fp.selectAllEntries();
    return;
  }
  // ファイルクリップボード: Ctrl+C コピー / Ctrl+X 切り取り / Ctrl+V 貼り付け (FR-02)。
  // 入力欄・お気に入りサイドバーにフォーカス中はテキスト編集を優先し横取りしない。
  if (e.ctrlKey && !e.shiftKey && !e.altKey && !isEditableTarget(e.target) && !sidebarFocused()) {
    if (e.code === 'KeyC' || e.key.toLowerCase() === 'c') {
      if (clipboardCopy()) e.preventDefault();
      return;
    }
    if (e.code === 'KeyX' || e.key.toLowerCase() === 'x') {
      if (clipboardCut()) e.preventDefault();
      return;
    }
    if (e.code === 'KeyV' || e.key.toLowerCase() === 'v') {
      if (clipboardPaste()) e.preventDefault();
      return;
    }
  }
  // プレビュー開閉: Ctrl+P (FR-09)。配置は下固定。
  if (e.ctrlKey && !e.shiftKey && !e.altKey && (e.code === 'KeyP' || e.key.toLowerCase() === 'p')) {
    e.preventDefault();
    previewPlacement.toggle();
    return;
  }
  // 手動更新: Ctrl+R / Ctrl+Shift+R（webview の再読込・強制再読込を奪う。自動更新の即時版, FR-19）
  if (e.ctrlKey && !e.altKey && (e.code === 'KeyR' || e.key.toLowerCase() === 'r')) {
    e.preventDefault();
    reloadActivePane();
    return;
  }
  // 文字サイズ: Ctrl++ / Ctrl+- / Ctrl+0 (NFR-U5)
  const fsAction = fontScaleAction(e);
  if (fsAction) {
    e.preventDefault();
    applyFontScale(fsAction);
    return;
  }
  // ヘルプ: ? または F1（入力中は無効。Ctrl+? も e.key==='?' で拾える）
  if ((e.key === '?' || e.key === 'F1') && !isEditableTarget(e.target)) {
    e.preventDefault();
    help.toggle();
    return;
  }
  // ヘルプ表示中は背後のナビ操作を無効化（閉じるのは ? / F1 / Esc）
  if (help.isOpen()) return;
  // サイドバー（場所/お気に入り）がフォーカス中はペイン操作を無効化
  // （操作は placesview / favoritesview 側で処理）
  if (sidebarFocused()) return;

  // ペイン往復: Tab
  if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) {
    e.preventDefault();
    panes.toggle();
    return;
  }

  // 以降はファイルナビゲーション（修飾キー無し・入力欄以外）
  if (e.ctrlKey || e.altKey || e.metaKey || isEditableTarget(e.target)) return;

  // 二打鍵プレフィックス: リーダー(s/t/y/o) に続くキーでアクション確定、他キーで取消
  if (pendingPrefix) {
    e.preventDefault();
    const action = resolvePrefixAction(pendingPrefix, e.key);
    pendingPrefix = null;
    renderKeyGuide();
    if (action) runPrefixAction(action);
    return;
  }
  if (isPrefixLeader(e.key) && !isEditableTarget(e.target)) {
    e.preventDefault();
    pendingPrefix = e.key.toLowerCase();
    // 続けて押すキーは画面下の帯に出す（ガイドがオフでもこの間だけ出る）
    renderKeyGuide();
    return;
  }

  const fp = activeFilePane();
  if (!fp) return;

  switch (e.key) {
    case ' ':
      // 選択トグル + カーソルを1つ下へ（連打でまとめて選べる）
      e.preventDefault();
      fp.toggleSelection();
      break;
    case 'Escape':
      // 選択があれば解除。無ければ他のハンドラに任せる
      if (fp.clearSelection()) e.preventDefault();
      break;
    case 'j':
    case 'ArrowDown':
      e.preventDefault();
      fp.moveCursorVertical(1);
      break;
    case 'k':
    case 'ArrowUp':
      e.preventDefault();
      fp.moveCursorVertical(-1);
      break;
    // h / l は左右（アイコン表示で横へ。詳細一覧は縦 1 列なので動かない）。
    // 開く / 親へは L / H（どちらの表示でも同じ）
    case 'l':
    case 'ArrowRight':
      e.preventDefault();
      fp.moveCursorHorizontal(1);
      break;
    case 'h':
    case 'ArrowLeft':
      e.preventDefault();
      fp.moveCursorHorizontal(-1);
      break;
    case 'L':
    case 'Enter':
      e.preventDefault();
      fp.enter();
      break;
    case 'H':
    case 'Backspace':
      e.preventDefault();
      fp.goParent();
      break;
    case 'g':
      e.preventDefault();
      fp.moveCursorTo('top');
      break;
    case 'G':
      e.preventDefault();
      fp.moveCursorTo('bottom');
      break;
    case 'F5':
      e.preventDefault();
      opCopy();
      break;
    case 'F6':
      e.preventDefault();
      opMove();
      break;
    case 'Delete':
      e.preventDefault();
      if (e.shiftKey) opDeletePermanent();
      else opTrash();
      break;
    case 'F2':
      e.preventDefault();
      opRename();
      break;
    case 'F7':
      e.preventDefault();
      opMakeFolder();
      break;
    case 'F4':
      // Shift+F4 = 新しいファイル（Total Commander と同じ）
      if (!e.shiftKey) break;
      e.preventDefault();
      opMakeFile();
      break;
    default:
      break;
  }
}

async function init() {
  // バージョンを取得（デスクトップのみ。失敗しても続行）。
  try {
    appVer = (await appVersion()) || '';
  } catch {
    appVer = '';
  }
  help.setVersion(appVer);
  // ステータスバーの「更新を確認」の横にバージョンを表示（取れたときだけ）
  const verEl = document.getElementById('app-version');
  if (verEl) verEl.textContent = appVer ? `v${appVer}` : '';
  theme.subscribe(syncTheme);
  fontScale.subscribe(syncFontScale);

  // 別のウィンドウが書いた保存内容を取り込む（古い内容で上書きし合わないように）
  const onStorage = createStorageSync({
    'tana.favorites': (v) => favorites.replace(v),
    'tana.favorites.view': (v) => favViewState.replace(v),
    'tana.workspaces': (v) => workspaces.replace(v),
    'tana.extapps': (v) => extApps.replace(v),
    'tana.remotes': (v) => remotes.replace(v),
    'tana.theme': (v) => v && theme.set(String(v)),
    'tana.fontScale': (v) => v != null && fontScale.set(Number(v)),
    [THUMBS_KEY]: (v) => setThumbsEnabled(v !== 'off'),
    [KEYGUIDE_KEY]: (v) => setKeyGuide(v === 'on', { save: false }),
    [ICON_SIZE_KEY]: (v) => v != null && applyIconSize(stepIconSize(v, 0)),
  });
  window.addEventListener('storage', (e) => onStorage(e));

  // 右クリック: 部品ごとのメニュー（ブラウザ既定のメニューは出さない）
  document.addEventListener('contextmenu', onDocumentContextMenu);
  safemode.subscribe(syncMode);
  panes.subscribe(syncActivePane);
  previewPlacement.subscribe(syncPreviewPlacement);
  document.addEventListener('keydown', onKeydown);
  // Ctrl+ホイールで文字サイズ (NFR-U5)。preventDefault で webview 既定のズームを
  // 抑えるため passive:false が要る。
  document.addEventListener('wheel', onWheel, { passive: false });
  // Alt 単押し検出（keydown/keyup を素通しで監視）。Alt を押している間に他キーが
  // 来たら単押しではないと判断。フォーカスが外れた間の押下は無効（Alt+Tab 対策）。
  window.addEventListener('keydown', (e) => altTap.keydown(e), true);
  window.addEventListener('keyup', (e) => altTap.keyup(e), true);
  window.addEventListener('blur', () => altTap.reset());
  // マウスの戻る/進むボタン (X1=3 / X2=4) でも履歴移動 (FR-17)
  window.addEventListener('mouseup', (e) => {
    if (e.button === 3) {
      e.preventDefault();
      navGo(-1);
    } else if (e.button === 4) {
      e.preventDefault();
      navGo(1);
    }
  });

  // お気に入りサイドバー
  favView = createFavoritesView({
    listEl: document.getElementById('favorites'),
    searchEl: document.getElementById('fav-search'),
    tagsEl: document.getElementById('fav-tags'),
    optionsBtn: document.getElementById('fav-options'),
    favorites,
    viewState: favViewState,
    onNavigate: navigateActive,
    onReturn: focusActivePane,
    promptName,
    showMenu,
    notify: toast,
  });
  // 「場所(Places)」サイドバー (FR-07)。起動時に検出して並べる。ドライブや
  // 標準フォルダをクリック / キーボードで開ける（別ドライブへの導線）。
  const placesEl = document.getElementById('places');
  if (placesEl) {
    placesView = createPlacesView({
      listEl: placesEl,
      onNavigate: navigateActive,
      onReturn: focusActivePane,
    });
    listPlaces()
      .then((places) => placesView.render(places))
      .catch(() => placesView.render([]));
  }

  // WSL 連携の可否を確認 (FR-13)。失敗しても「使えない」に倒すだけで起動は妨げない。
  wslInfo()
    .then((info) => {
      wsl = normalizeInfo(info);
    })
    .catch(() => {
      wsl = { ...NO_WSL };
    });
  appSupport()
    .then((caps) => {
      if (caps && typeof caps === 'object') {
        appCaps = {
          platform: typeof caps.platform === 'string' ? caps.platform : '',
          openWithDialog: caps.openWithDialog === true,
        };
      }
    })
    .catch(() => {});

  const addFolderBtn = document.getElementById('fav-add-folder');
  if (addFolderBtn) {
    addFolderBtn.addEventListener('click', async () => {
      const name = await promptName('フォルダ名', '新しいフォルダ');
      if (name && name.trim()) favorites.addFolder(name.trim());
    });
  }

  // 2ペインのファイルペインを生成
  for (const p of [PANE.LEFT, PANE.RIGHT]) {
    const el = paneEl(p);
    if (!el) continue;
    filePanes[p] = createFilePane(el, {
      showHidden,
      thumbs: paneThumbs(),
      view: loadView(p),
      getIconLayout: iconLayout,
      getSort: () => sortStates[p].get(),
      onSort: (key) => sortStates[p].applyKey(key),
      // 件数（ステータスバー）は絞り込み後の数なので更新する
      onFilterChange: () => updateStatus(),
      onActivate: () => panes.setActive(p),
      onNavigate: (value, o) => navigatePane(p, value, o),
      onContextMenu: (info) => showEntryMenu(p, info),
      onDragStart: (info) => dragSession.begin(info),
      onOpenFile: (entry) => openWith('open', entry.path),
      onReload: () => {
        panes.setActive(p);
        reloadPane(p);
      },
      onChange: (info) => {
        syncPaneRemote(p); // リモート表示の印 (FR-20)
        recordNav(p, info.dir); // 履歴へ (FR-17)。dir 変化時のみ積む
        syncActiveTab(p, info.dir); // アクティブタブの dir 追従 (FR-08)
        sessionSaver.schedule(); // ディレクトリ移動をセッションに保存（デバウンス）
        if (p === panes.getActive()) {
          updateStatus(info);
          preview.setTarget(info.entry); // カーソル追従（閉じていれば記録のみ）
        }
      },
    });
    el.addEventListener('mousedown', () => panes.setActive(p));
  }

  // メニューバー（既定は非表示。Ctrl+Shift+B で開閉）
  const menuBarEl = document.getElementById('menu-bar');
  if (menuBarEl) initMenuBar(menuBarEl, buildMenuDefinition());

  // 文字サイズ（ステータスバー）
  for (const [id, action] of [
    ['font-smaller', 'decrease'],
    ['font-reset', 'reset'],
    ['font-larger', 'increase'],
  ]) {
    const btn = document.getElementById(id);
    if (btn) btn.addEventListener('click', () => applyFontScale(action));
  }

  // 更新を確認（ステータスバー）
  const updateBtn = document.getElementById('check-updates');
  if (updateBtn) {
    updateBtn.addEventListener('click', () => checkForUpdates({ manual: true, notify: toast }));
  }

  // プレビューを閉じる（マウス操作用の ✕ ボタン）
  const previewCloseBtn = document.getElementById('preview-close');
  if (previewCloseBtn) {
    previewCloseBtn.addEventListener('click', () => previewPlacement.close());
  }

  // プレビュー縦幅のマウスリサイズ（区切りドラッグ）
  initPreviewResize();

  // キーガイド: 閉じるボタンと、フォーカス先（ペイン / お気に入り）に合わせた出し分け
  const kgClose = document.querySelector('#keyguide .keyguide-close');
  if (kgClose) kgClose.addEventListener('click', () => setKeyGuide(false));
  document.addEventListener('focusin', () => renderKeyGuide());
  renderKeyGuide();

  // 窓幅が変わったらステータスバーのパスの畳み方を測り直す
  window.addEventListener('resize', () => updateStatus());

  // 起動ディレクトリ: CLI 引数 > セッション復元(FR-14) > ホーム
  // `tana .` のような相対パスは cwd で解決してから読む。相対のまま読むと
  // エントリのパスも相対になり、Windows 連携（FR-13）等が開けなくなる。
  isMainWindow = windowLabel() === 'main';
  // 起動引数（tana DIR）はプロセス全体のものなので、追加ウィンドウでは見ない
  const plan = startupPlan({
    isMain: isMainWindow,
    cliPath: isMainWindow ? await getCliPath() : null,
    openRequest: isMainWindow ? null : await takeOpenRequest(),
  });
  const cli = plan.startPath;
  const home = (await homeDir()) || '.';
  const cwd = (await currentDir()) || '';
  const startDir = (dir) => resolveStartDir(dir, { home, cwd });
  const loadOr = async (fp, dir) => {
    const d = startDir(dir);
    if (isRemote(d)) {
      // リモート (FR-20) は回線を待つので起動を止めない。いったん手元を出し、
      // 繋がったら（その間に移動していなければ）移る。
      await fp.load(home).catch(() => {});
      withHostKeyConsent(async () => {
        const abs = needsResolve(d) ? await remoteResolve(d) : d;
        await listDir(abs);
        if (fp.getCurrentDir() === home) await fp.load(abs);
      }).catch(() => toast(`${remoteLabel(d)} を開けませんでした（接続できません）`));
      return;
    }
    try {
      await fp.load(d || home);
    } catch {
      // 存在しなくなったパス等はホームへフォールバック（堅牢性）
      await fp.load(home);
    }
  };
  let session = null;
  if (!plan.useSession) {
    await Promise.all([loadOr(filePanes.left, cli), loadOr(filePanes.right, cli)]);
  } else {
    // 使用中のワークスペースのセッション（保存する項目だけ。保存しない項目は空で始まる）
    session = workspaces.activeSession();
    await Promise.all([
      loadOr(filePanes.left, session && session.dirs.left),
      loadOr(filePanes.right, session && session.dirs.right),
    ]);
    if (session && session.active === PANE.RIGHT) panes.setActive(PANE.RIGHT);
  }
  updateStatus();

  // タブ (FR-08/FR-14): セッションにタブ構成があれば復元、無ければ起動 dir で単一タブ。
  for (const p of [PANE.LEFT, PANE.RIGHT]) {
    const fp = filePanes[p];
    if (!fp) continue;
    const savedTabs = session && session.tabs ? session.tabs[p] : null;
    if (Array.isArray(savedTabs) && savedTabs.length > 1) {
      // 複数タブを復元。アクティブタブの dir は起動時にロード済みとは限らないので
      // 必要なら読み直す。存在しない dir は loadOr がホームへ倒す。
      // 相対パスで保存された古いセッションもここで絶対パスへ直す。
      const dirs = savedTabs.map((d) => startDir(d) || home);
      paneTabs[p] = createTabList(dirs[0]);
      for (let i = 1; i < dirs.length; i++) paneTabs[p].add(dirs[i]);
      const idx = Math.min((session.activeTab && session.activeTab[p]) || 0, savedTabs.length - 1);
      paneTabs[p].activate(idx);
      const activeDir = paneTabs[p].active().dir;
      if (activeDir !== fp.getCurrentDir()) await loadOr(fp, activeDir);
      // ロード後の実 dir をアクティブタブへ反映（フォールバックされた場合の齟齬回避）
      paneTabs[p].setActiveDir(fp.getCurrentDir());
    } else {
      paneTabs[p] = createTabList(fp.getCurrentDir());
    }
    renderTabs(p);
  }
  updateStatus();

  // 外部変更の自動反映を開始 (FR-19)
  startAutoRefresh();

  // PDF プレビューを有効にしているなら拡張の導入状態を調べ、表示中なら描き直す（待たない）
  if (pdfEnabled) refreshPdfInstalled().then(() => preview.refresh());

  // 外（エクスプローラー等）からのドロップを受ける（§10）
  onOsDragDrop((payload) => osDrop.handle(payload));
  // 前回 panic で終わっていたら知らせる（記録は crashlog.rs が書く）
  takeCrashNotice().then((logPath) => {
    if (logPath)
      toast(`前回 Tana が異常終了しました。記録: ${logPath}（ヘルプ → 異常終了の記録を開く）`);
  });

  // 起動中に場所を指定して起動されたら、このウィンドウで開く（Rust の single-instance から）
  if (isMainWindow) listenEvent('open-path', (e) => openPathFromLaunch(e && e.payload));

  // 起動時の更新検知。待たない・失敗しても黙る（起動を妨げないため）。追加ウィンドウではしない
  if (plan.checkUpdates) checkForUpdates();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
}

// テスト用にエクスポート
export { safemode, panes, theme };

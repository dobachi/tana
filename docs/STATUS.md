# Tana (棚) - 開発ステータス / 引き継ぎメモ

> このドキュメントは「別マシン・別セッションで開発を継続する」ための単一の入口です。
> リポジトリの現在地・コードマップ・決定事項・次の一手をまとめています。
> 機能の追加・変更時は **このファイルも更新** してください（特に「実装ステータス」「次の一手」）。

- **スナップショット日**: 2026-08-02
- **基準コミット**: v0.4.19 リリース済み。以降 検索の高速化（名前のみ既定/除外/正規表現/キャンセル）・ジャンプ修正・**WSL から Windows 側アプリで開く（FR-13 拡張）** を追加
- **現在のフェーズ**: **M2 ほぼ完了**（M1 完了済み）。FR-07/08/09/14/16/17/18 完了。二打鍵プレフィックス・ワークスペース・検索強化も実装。残: FR-16 +/−キー・FR-18 結果ストリーミング・動画プレビュー(将来)

関連: [README](../README.md) / [要求分析](REQUIREMENTS.md) / [設計](DESIGN.md) / [ローカルビルド](BUILD.md) / [プレビュー](PREVIEW.md) / [ドラッグ＆ドロップ](DRAG-AND-DROP.md) / [詳細表示＆ソート](DETAIL-VIEW-SORT.md) / [WSL連携](WSL.md) / [Docker動作確認](DOCKER.md) / [コントリビューション](../CONTRIBUTING.md)

---

## 1. 別マシンで継続するには（クイックスタート）

```bash
# 1. クローン
git clone git@github.com:dobachi/tana.git
cd tana

# 2. 前提条件チェック（Node / npm / cargo / Linuxはaptパッケージ）
make doctor
#   Rust 未導入なら: make install-rust  → source "$HOME/.cargo/env"
#   Linux で apt パッケージ不足の場合は doctor が sudo apt-get コマンドを提示する

# 3. 依存インストール（npm install + cargo build）
make setup

# 4. 起動 / テスト
make dev      # Tauri ネイティブで開発起動
make test     # Vitest + cargo test
make check    # format-check + lint + test + build:frontend（コミット前ゲート）
```

WSL / GUI が無い環境では、ホストを汚さない Docker 隔離環境で動作確認できる（[docs/DOCKER.md](DOCKER.md)）。

```bash
make docker-gui    # noVNC GUI → http://localhost:6080/vnc.html
make docker-test   # ヘッドレス全テスト
make docker-check  # CI相当チェック
```

> **Docker 注意**: イメージはソースを COPY する自己完結型。コード変更は `make docker-build`（または `docker-gui`/`docker-test` が依存で再ビルド）しないと反映されない。ライブリロード無し。

### 最初に読むべきもの
1. このファイル（現在地と次の一手）
2. [REQUIREMENTS.md](REQUIREMENTS.md)（何を作るか・FR/NFR・未決事項）
3. [DESIGN.md](DESIGN.md)（どう作るか・レイヤ・キーバインド）。ただし §2.2 のファイル一覧は**目標形**で、現状は下記「3. コードマップ」が真実源。
4. [CONTRIBUTING.md](../CONTRIBUTING.md)（テスト必須方針）

---

## 2. 品質ゲートの状態

| 項目 | 状態（2026-08-02 実測） |
|------|------|
| Vitest (JS) | ✅ 595 passed / 47 files |
| cargo test (Rust) | ✅ 60 passed（places 7 + search 13 + wsl 18 + 署名等の純粋ロジック含む） |
| ESLint | ✅ クリーン |
| Prettier | ✅ クリーン |
| build:frontend | ✅ 成功（成果物に新ロジックが含まれることを確認） |

**方針（[CONTRIBUTING.md](../CONTRIBUTING.md)）**: テストの無い変更は未完成。ロジックは純粋関数に切り出し、DOM/Tauri 非依存で単体テストする。コミット/プッシュ前に `make check` が green であること。

---

## 3. コードマップ（現状の実体）

> DESIGN.md §2.2 は将来の理想構成（`pane.js`/`places.rs`/`features/` 等）を記述しているが、**現状は以下が実体**。新規モジュールを切るときに DESIGN.md 側へ寄せていく。

### フロントエンド `src/js/`
| ファイル | 役割 |
|----------|------|
| `app.js` | メインオーケストレーター。初期化・キーバインド（`onKeydown`）・各モジュールの結線 |
| `backend.js` | Tauri `invoke` の抽象化 |
| `core/safemode.js` | 安全/操作モードの状態・切替・操作可否判定（破壊操作のゲート、真実源） |
| `core/panes.js` | 2ペイン管理・アクティブペイン・ペイン間操作（`PANE`定数） |
| `core/filepane.js` | 1ペインの一覧・選択・カーソル。純粋関数 `formatSize`/`clampCursor`/`isHidden`/`filterEntries` |
| `core/fileops.js` | コピー/移動/削除/リネーム/新規（安全モードでゲート） |
| `core/clipboard.js` | **ファイルクリップボードの状態（純粋）**。Ctrl+C=copy / Ctrl+X=move を登録し Ctrl+V で現在地へ貼り付け。エントリ配列＋操作種別を保持。実操作は fileOps、貼付先決定は app.js |
| `core/conflictdialog.js` | 同名衝突時の3択（名前変更=任意入力/上書き/キャンセル） |
| `core/inputdialog.js` | 汎用入力ダイアログ（リネーム・新規フォルダ名） |
| `core/favorites.js` | ネスト可能お気に入りツリー + 検索 + 永続化（localStorage） |
| `core/favoritesview.js` | お気に入りサイドバーUI（ツリー/追加/削除/ナビ/検索/Ctrl+B フォーカス） |
| `core/placesview.js` | **「場所(Places)」サイドバーUI (FR-07)**。ドライブ/標準フォルダの平坦リスト。クリック / j・k・Enter で移動、Esc・Tab でペインへ戻る。Ctrl+B の巡回に組み込み |
| `core/theme.js` | テーマ（ダーク/ライト等）切替と永続化 |
| `core/fontscale.js` | 文字サイズ（Ctrl + / - / 0） |
| `core/help.js` | ショートカット一覧ヘルプ（`?` / `F1`） |
| `core/toast.js` | トースト通知 |
| `core/selection.js` | 複数選択のロジック（選択はパスの Set）。純粋関数のみ |
| `core/updater.js` | 起動時の更新検知 + 手動チェック。純粋関数 `describeManualCheck` / `describeInstallPlan`（`update_env` を見てアプリ内更新か手動更新か）/ `describeInstallError` で判定だけを切り出し。適用できない環境（WSL の deb/rpm）ではボタンを「リリースページを開く」に差し替え、失敗時は理由を出したままにする |
| `core/menu.js` | 汎用ドロップダウン/コンテキストメニュー（Fude から移植） |
| `core/menubar.js` | メニューバー（Ctrl+Shift+B で開閉・既定は非表示・永続化） |
| `core/settings.js` | 設定画面（テーマ/文字サイズ/隠しファイル）。即時反映・即時保存で Save ボタンは無し |
| `core/pathnav.js` | パス直接入力/ブレッドクラムの純粋ロジック（`resolveInputPath` / `pathSegments`）|
| `core/keyguide.js` | 画面下のキーガイド（既定オフ。表示メニュー / 設定 / `v → k` で切替）の中身を決める純粋ロジック。ペインでは主なキーと二打鍵の入口（操作モードではファイル操作も）、お気に入りではお気に入りのキー、二打鍵の途中はその続き（keyprefix.js のヒントが真実源）を出す。続きの一覧はガイドがオフでも f 等を押した間だけ出す（従来のトーストを置き換え）。絞り込み中は解除キー f → a を先頭に強調 |
| `core/crumbfit.js` | 長いパスの途中省略の純粋ロジック。ペイン見出しのブレッドクラムは先頭と現在地側を残して途中の階層を `…`（押すと畳んだ最深階層へ）に、ステータスバーのパスも同様に途中を畳む |
| `core/menu-nav.js` | メニュー内のキーボード移動 |
| `core/session.js` | セッション復元 (FR-14)。ディレクトリ・アクティブペイン |
| `core/sort.js` / `core/sortstate.js` | 並び替えの純粋ロジックと共有状態（Intl.Collator 自然順・フォルダ先頭） |
| `core/preview.js` / `previewkind.js` / `previewplacement.js` | プレビュー (FR-09)。種別判定・配置は純粋関数に分離。詳細: [PREVIEW.md](PREVIEW.md) |
| `core/previewzoom.js` | **画像プレビューの表示モード (FR-16)**。fit（既定・ペインに収める）⇄ zoom（実寸基準の倍率）の純粋な状態＋Ctrl+ホイール連続ズーム。適用（class 切替・width）は app.js/render.js |
| `core/previewresize.js` | **プレビュー縦幅リサイズの純粋ロジック**。区切りドラッグ時の高さ計算(clamp)と localStorage 入出力。DOM/ドラッグ配線は app.js `initPreviewResize` |
| `core/navhistory.js` | **ナビゲーション履歴 (FR-17)**。ペインごとの戻る/進む（ブラウザ型スタック+index）の純粋な状態。配線は app.js（onChange で積む・Alt+←/→・マウス戻る/進む） |
| `core/tabs.js` | **タブの純粋な状態 (FR-08)**。ペインごとの add/close/activate/next/prev/move、各タブは dir + 表示状態。読み込み/保存の結線は app.js（`renderTabs`/`switchToActiveTab` と filepane の `getViewState`/`applyViewState`） |
| `core/keyprefix.js` | **二打鍵プレフィックスの純粋マッピング**。`(prefix, key)→アクションID`（s=並替/t=タブ移動/y=コピー/o=開く）とヒント文言。実行は app.js `runPrefixAction`。方針は memory `feedback_tana_prefix_shortcuts` |
| `core/searchview.js` | **現在ディレクトリ内検索のオーバーレイUI (FR-18)**。`Ctrl+F`/`/`。入力→debounce→backend `search_dir`（Channel でヒットをストリーミング受信し逐次描画）、Enter でジャンプ。トグル(本文/正規/大小/隠し)。マッチングは Rust `search.rs`（純粋部テスト済み） |
| `core/workspaces.js` | **ワークスペース（名前付きセッション）の純粋な状態**。ワークスペースごとにセッション（各ペインの場所・タブ・アクティブペイン）を持ち、保存する項目もワークスペースごとに選べる。使用中のワークスペースへはセッション保存 (FR-14) のたびに自動で記録。旧形式（タブ構成のスナップショット）は同名のワークスペースへ、それまでのセッションは `default` へ移行。localStorage 永続化。UI は workspacesview.js |
| `core/workspacesview.js` | **ワークスペースのオーバーレイUI**。ファイルメニューから開く。一覧から切り替え（j/k/Enter）、新規 n・名前を変更 r・削除 x（使用中は不可）、選んだワークスペースで保存する項目を選ぶ。追加ウィンドウでは「このウィンドウで開く」（使用中は変えない） |
| `core/dnd.js` | **D&D の判定（純粋）**。掴んだ対象・効果(copy/move)・不正ドロップの拒否。詳細: [DRAG-AND-DROP.md](DRAG-AND-DROP.md) |
| `core/dragdrop.js` | **D&D の追跡（DOM）**。ポインタイベントで自作。`resolveDropTarget` は OS ドロップでも再利用する。安全モードは拒否ゴースト＋トーストで示す。ウィンドウの外へ出たら `onLeaveWindow` で OS のドラッグへ引き継ぐ |
| `core/osdnd.js` | **OS との D&D の判定（純粋）**。物理→CSS 座標・ウィンドウ外判定・外へ出すものの計画（リモートは取り寄せ / リモートのフォルダは断る）・戻ってきたドロップの読み替え。詳細: [DRAG-AND-DROP.md](DRAG-AND-DROP.md) §10 |
| `core/osdragdrop.js` | **OS との D&D の配線**。外 → Tana（`onDragDropEvent`、常にコピー）と Tana → 外（`tauri-plugin-drag`、常にコピー） |
| `core/editmenu.js` | **メニューバー「編集」の項目（純粋）**。対象・宛先の有無で無効化を判定。app.js が状態と action を注入 |
| `core/wsl.js` | **WSL から Windows 側で開く判断（純粋, FR-13 拡張）**。既定オープン先（設定・WSL では既定 Windows）／外部アプリの起動先 auto 判定（`.exe`・`C:\…`）／メニューのラベル／localStorage。起動そのものは Rust `wsl.rs`。詳細: [WSL.md](WSL.md) |
| `core/remotepath.js` | **リモートの場所 `sftp://HOST/path` の純粋な扱い (FR-20)**。判定/分解/親/ブレッドクラム/表示名/READ_ONLY の言い換え/閲覧のみ判定 |
| `core/remotes.js` | **リモート接続の状態（純粋）**。最近の接続先・接続先ごとの最後の場所（localStorage）、書き込み許可の写し（保存しない）、候補の並べ方、入力→URI |
| `core/remoteview.js` | **リモート接続のオーバーレイUI**。接続先＋パスで開く、書き込み許可、接続中の一覧（許可切替/開く/切断） |
| `core/iconview.js` | **アイコン表示（写真のタイル並び）の純粋な部分**。表示の種類（ペインごと）とタイルの大きさ（4 段・全ペイン共通）の保存、上下左右の移動先 `gridMove`、段の数 `columnsFromTops`、タイルの大きさに合う縮小画像の大きさ `thumbPxFor`（64/128/256）。描画は filepane.js。キーは `h/l` 左右・`j/k` 上下（詳細一覧では `h/l` は何もしない）、`H/L` 親へ/開く、`v →` 表示、`Ctrl+Shift+ホイール` 大きさ。詳細: [PREVIEW.md](PREVIEW.md) §17 |
| `core/thumbs.js` | **一覧の名前の左の小さな写真**。対象の判断（ローカルの JPEG/PNG/GIF/WebP/BMP、50MB 以下）・設定（既定オン）・読み込みの順番待ち（同時 4 枚、取り消し可、結果は左右のペインで共有）。描画は filepane.js（写真のあるフォルダだけ枠、IntersectionObserver で見えた行だけ）。縮小とキャッシュは Rust `thumbs.rs`。詳細: [PREVIEW.md](PREVIEW.md) §16 |

テストは `src/js/__tests__/<name>.test.js` に対応（47ファイル）。

### バックエンド `src-tauri/src/`
`lib.rs` に集約（ファイル操作系）。`places.rs`（FR-07 の場所検出）を分離済み。`main.rs` は薄いエントリ。

- Tauri コマンド: `list_dir` / `home_dir` / `parent_dir` / `unique_name` / `copy_path` / `move_path` / `delete_to_trash` / `delete_permanent` / `rename_path` / `make_dir` / `read_preview` / `app_version` / `dir_signature` / `places::list_places` / `search::search_dir` / `search::cancel_search` / `updater_env::update_env` / `wsl::wsl_info` / `wsl::windows_path` / `wsl::open_in_windows` / `wsl::reveal_in_windows`
  - `thumbs::thumbnail`: 小さな写真を縮めて OS のキャッシュフォルダ（`tana/thumbs`）に PNG で置き、その場所を返す。起動時に合計 200MB を超えた分を古い順に消す
  - 登録漏れは `src/js/__tests__/commands.test.js` が検出する（backend.js の invoke 名 ⇄ `generate_handler!`）
- テスト対象の純粋関数: `is_hidden_entry` / `read_dir_entries` / `target_path` / `unique_target_name` / `copy_recursive` / `remove_any`
- **`search.rs`** (FR-18): `contains_match`/`snippet`/`build_matcher`（純粋・テスト済み）+ `search_dir_impl`（再帰走査: 名前一致＋本文一致(任意)、node_modules 等の除外、バイナリ/大サイズ/隠し除外、件数上限、`cancelled()` で中断）。`SearchState.epoch` によるキャンセル。コマンド `search_dir` / `cancel_search`
- **`wsl.rs`** (FR-13 の WSL 拡張): `to_windows_path`（`/mnt/c/x`→`C:\x` / それ以外→`\\wsl.localhost\<distro>\x`）/ `windows_to_linux_path`（登録アプリの `C:\…` を exec 可能な形へ）/ `looks_like_wsl`・`interop_enabled_from`・`automount_root_from_mounts`（判定はすべて引数注入の純粋関数）。起動は interop で `explorer.exe` を spawn（終了コードは見ない・待たない）
- **`updater_env.rs`**: アプリ内更新が完了できる環境かの判定。`bundle_type()`（deb/rpm は適用に root が要る）× `wsl::is_wsl()`（polkit のセッションが無く認証できない）で `can_install` を決め、コマンド `update_env` で返す。WSL の deb 版では updater が pkexec（コンソール）→ zenity（GUI）と 2 度パスワードを聞いた末に必ず失敗するため、その経路に入る前に手動更新へ誘導する
- **`sftp.rs`** (FR-20): 最小の SFTP v3 クライアント。パケットの組み立て/解釈は純粋、読み書きは先行要求で往復待ちを隠す。テストはローカルの `sftp-server` と実際に話す
- **`remote.rs`** (FR-20): `sftp://` の解釈・接続先の検証（`-` 始まり等を拒否）・`~/.ssh/config` の Host 抽出（純粋）、接続表（`Connector` 注入で張り直し）、閲覧のみゲート（`READ_ONLY:<host>`）、手元⇄リモート/リモート同士のコピー・移動、一時フォルダへの取得。コマンド `remote_*` は spawn_blocking で UI を止めない。本物の ssh の確認は `TANA_TEST_SSH_HOST=k16 cargo test -- --ignored real_ssh`
- **`places.rs`**: `build_places`（存在フィルタ+パス重複除去、注入で純粋テスト）/ `windows_drive_candidates`（A:〜Z: 生成）/ `standard_candidates`（dirs）/ `is_cloud_folder`・`cloud_places_from`（クラウド同期検出、純粋）/ `read_subdirs`（ボリューム/WSL 列挙、汎用）/ OS 別 `drive_candidates` / `wsl_places_from`（登録ディストロ → UNC の「場所」、純粋）・`installed_wsl_distros`（Win: レジストリ読み）
- 依存は最小（tauri / tauri-cli / plugin-dialog / opener / updater / process / serde / dirs / trash / **regex-lite**（FR-18 正規表現、軽量））

---

## 4. 実装ステータス（要求別）

凡例: ✅ 実装済 / 🟡 部分 / ⬜ 未着手

### 機能要求 (FR)
| ID | 要求 | 優先 | 状態 | 備考 |
|----|------|:----:|:----:|------|
| FR-01 | 2ペイン表示 | M | ✅ | 実ファイル一覧・hjkl ナビ |
| FR-02 | ペイン間コピー/移動 | M | ✅ | F5/F6（複数選択対応）＋ D&D。既定コピー / Shift で移動。他のアプリとの D&D（外からのドロップ・外へのドラッグ, いずれもコピー）にも対応。加えて Ctrl+C/Ctrl+X→Ctrl+V のファイルクリップボードで任意の現在地へ貼り付け可（core/clipboard.js） |
| FR-03 | 削除・リネーム・新規フォルダ・新規ファイル | M | ✅ | Delete/Shift+Delete・F2・F7・Shift+F4（空ファイル、リモートも可）。安全モードゲート |
| —     | 一覧の簡易絞り込み（フォルダだけ / ファイルだけ / 拡張子） | — | ✅ | ペインごと。`f`→`d`/`f`/`e`/`a`、表示メニュー、右クリック。帯に件数と × |
| —     | 複数ウィンドウ | — | ✅ | Ctrl+Shift+N（今のフォルダ）/ フォルダの右クリック、Ctrl+Shift+W で閉じる。前回のタブ構成は最初のウィンドウだけが保存・復元。お気に入り・ワークスペース・外部アプリ・最近の接続先・テーマ・文字サイズはウィンドウ間で同期（storage イベント）。リモートの書き込み許可はウィンドウごと。Tana は 1 つだけ起動し、起動中にもう一度起動すると: 場所の指定なし → 新しいウィンドウ、指定あり → 最初のウィンドウの新しいタブ |
| —     | 右クリックメニュー（部品ごと） | — | ✅ | ブラウザ既定のメニューを出さず、タブ・タブ帯・パンくず・見出し・列見出し/絞り込み帯・場所・お気に入り（ブックマーク/フォルダ/まとめ見出し/タグ/空き所）・検索結果・プレビューごとに専用メニュー。文字入力欄だけ既定のメニュー（core/contextmenus.js） |
| FR-04 | 安全/操作モード切替 | M | ✅ | Ctrl+Shift+Space トグル + 視覚表示 |
| FR-05 | お気に入り（ネスト） | M | ✅ | ツリー・Ctrl+D 追加・localStorage。手動並べ替え（ドラッグ / Alt+矢印）・自動並べ替え（名前順 / 登録日順・昇降）・まとめ方（接続先 / タグ、見出しはたためる）・タグ。詳細: [FAVORITES.md](FAVORITES.md) |
| FR-06 | お気に入り検索 | M | ✅ | インクリメンタル検索。`#タグ` とタグのチップで絞り込み |
| FR-07 | 場所(Places)検出 | S | ✅ | サイドバー「場所」に自動検出を表示・クリック/キーボード移動（`places.rs`+`placesview.js`）。ドライブ/ボリューム（Win=ドライブレター, mac=/Volumes, Linux=/mnt・/media）＋クラウド同期（OneDrive 個人/職場・Box・Dropbox・Google Drive）＋**WSL ディストロ（Win: レジストリ `HKCU\…\Lxss` の登録から UNC `//wsl$/<distro>`。`\\wsl$` 直下は列挙できないため。既定ディストロが先頭、docker-desktop 等の内部用は除外、止まっているディストロを起こさないよう存在確認はしない。pathnav を UNC 対応化）**＋標準フォルダ。Places の手動追加はお気に入り(FR-05)で代替（見送り） |
| FR-08 | タブ | S | ✅ | ペイン単位のタブ（Q3 確定）。Ctrl+T 新規/Ctrl+W 閉じる/Ctrl+Tab・Ctrl+Shift+Tab 切替＋タブ帯 UI（クリック/中クリック/×/＋）。各タブが dir＋カーソル/選択を保持し切替で復元（`core/tabs.js` + filepane getViewState/applyViewState）。起動時のタブ構成復元（session.js）＋**タブの D&D 並べ替え**（pointer ベース、クリックと閾値で判別）に対応 |
| FR-09 | 多形式プレビュー | S | ✅ | 画像/テキスト/Markdown/メタ + 配置(右/下)/Ctrl+P。Markdownは markdown-it を遅延チャンク化(html:false)+CSP。**動画(mp4/webm)は将来対応**(backlog)。詳細設計: [PREVIEW.md](PREVIEW.md) |
| FR-10 | 全機能キーボード到達 | M | ✅ | 網羅性点検を実施（2026-07-27）。コンテキストメニューを `Shift+F10`/`≣` で開いたとき先頭項目へフォーカスする（マウスと同じ即操作性）。同メニュー専用の「ファイルマネージャで表示・パス/名前コピー」の開き方をヘルプに明記。「同ペイン内フォルダへのドロップ」相当は Ctrl+C/Ctrl+X→Ctrl+V のファイルクリップボード（任意の現在地へ貼付）でキーボードからも到達可能にした。全機能キーボード到達を達成 |
| FR-11 | マウス操作（D&D/右クリック/複数選択） | M | ✅ | 右クリックメニュー・ブレッドクラム移動・複数選択・D&D。お気に入りへのドロップは段階2。D&D 実装時に「右クリックで複数選択が畳まれる」既存バグも修正 |
| FR-12 | パス入力/パンくず | S | ✅ | Ctrl+L で入力、ヘッダはブレッドクラム |
| FR-13 | コンテキストメニュー + 外部アプリ連携 | M | ✅ | 右クリック / Shift+F10。既定アプリ・ファイルマネージャ表示は opener。ファイルのダブルクリック / Enter で既定アプリを開く。**任意アプリ**は「別のアプリで開く…」/ `o → 1..9` / `o → a`、登録は設定画面(core/extapps.js)。**WSL 拡張**: WSL 上では Windows 側のアプリ/エクスプローラーでも開ける（既定オープン先を設定で選択・既定は Windows 側、`o → w`/`o → e`、外部アプリごとに起動先 auto/linux/windows、Windows パスのコピー）。`wsl.rs` + `core/wsl.js`、詳細: [WSL.md](WSL.md)。**登録の手間を削減(2026-11-10)**: 設定に「インストール済みから選ぶ…」（`apps.rs` の `list_installed_apps`: Windows=レジストリ / WSL=powershell.exe 経由 + .desktop / Linux=.desktop / mac=.app、UI は `core/apppicker.js`）と「参照…」。Windows / WSL は OS の「プログラムから開く」(`open_with_dialog`, `o → c`)。WSL 実機で一覧取得（165件・約1秒・7-Zip 含む・日本語名OK）を確認。**残**: ダイアログ起動と Windows ネイティブ版の実機確認 |
| FR-14 | セッション復元 | M/S | ✅ | ディレクトリ・アクティブペイン＋**各ペインのタブ構成（タブ dir 一覧・アクティブ index）**を localStorage で復元(core/session.js)。旧セッションとも後方互換 |
| FR-15 | 隠しファイル表示トグル | M | ✅ | Ctrl+H、両ペイン共通 |
| FR-18 | 現在ディレクトリ内検索(grep) | S | 🟡 | `Ctrl+F`・`/` で現在地配下を再帰検索。ファイル名＋テキスト内容一致を一覧、Enter でジャンプ（ファイルは親へ移動しカーソル）。トグル: **本文(`本文`, 既定OFF=名前のみで高速)・正規表現(`.*`)・大小区別(`Aa`)・隠し(`隠し`)**（正規表現は軽量 regex-lite）。**node_modules/target/.git 等の重いディレクトリは走査から除外**。バイナリ/大サイズ除外、件数上限500。世代(epoch)ベースの**キャンセル**（新検索/クローズで実行中を中断, `cancel_search`）。**結果は Tauri Channel でストリーミング**（見つかり次第 逐次表示）。`search.rs`+`searchview.js`。**残**: 並列走査・最小文字数等の微調整（任意） |
| FR-19 | ディレクトリ変更の自動反映 | S | ✅ | 外部の作成/更新/削除を表示に自動反映。**署名ポーリング方式**（`dir_signature` を 1.5s ごとに取得し前回と違えば再読込、カーソル/選択は保持）。WSL/mnt・ネットワーク/クラウドでも確実。非表示中は休止。`Ctrl+R` で即時再読込。将来: notify 系のライブ監視（環境が対応する場合の高速化） |
| FR-20 | リモート接続（SSH/SFTP） | S | ✅ | `Ctrl+Shift+X`（`o → s`）の接続画面（Fude と同じ「開く／接続中」構成。接続先は ssh ホストと Windows では WSL、パス補完付き） / `Ctrl+L` に `sftp://接続先/パス`。相手側インストール不要の SFTP v3 自前実装（`sftp.rs`）＋接続管理・転送（`remote.rs`）。ペイン/タブ/お気に入り/セッションに `sftp://` がそのまま流れる（振り分けは `backend.js`）。**既定は閲覧のみ**、接続ごとに書き込み許可（保存しない）。開くは一時コピー（書き戻し無し）、削除は完全削除のみ、検索は非対応。詳細: [REMOTE.md](REMOTE.md) |
| FR-16 | プレビューの表示制御(フィット/ズーム/パン) | S | ✅ | 画像で先行。既定フィット(contain)⇄実寸(100%)をクリックで切替＋Ctrl+ホイールで連続ズーム（画像上ではフォント拡縮より優先）＋**ズーム中はドラッグでパン**（クリックと閾値で判別、`img.draggable=false`）。横スクロール問題も解消（core/previewzoom.js）。＋/−キーでのズームは将来 |
| FR-17 | ナビゲーション履歴(戻る/進む) | S | ✅ | ペインごとの履歴。`Alt+←`/`Alt+→`＋マウスの戻る/進むボタン。親移動(`H`)とは別概念（時系列）。`core/navhistory.js`（純粋）+ app.js 配線 |

### 非機能 (NFR) 抜粋
| 項目 | 状態 | 備考 |
|------|:----:|------|
| NFR-U3 安全モード視覚表示 | ✅ | バッジ表示 |
| NFR-U4 テーマ | ✅ | theme.js |
| NFR-U5 文字サイズ | ✅ | fontscale.js (Ctrl ± 0) |
| NFR-U6 ヘルプ | ✅ | help.js (? / F1) |
| NFR-R1 破壊操作のゲート | ✅ | safemode.js を真実源にロジック層でゲート |

> **M1 完了（2026-07-27）**: 優先度 **M** の FR はすべて達成。FR-10 の点検も、D&D の `Shift`+ドロップ（移動）のネイティブ実機確認も完了した。以降は M2（FR-07 Places / FR-08 タブ）へ。

---

## 5. 決定事項と未決事項

### 解決済み
- **Q1 安全モードキー**: `Ctrl+Shift+Space`（トグル + 視覚表示）。`hjkl` 移動も v1 採用。
- **Q6 フォーカス移動**: `Tab`=ペイン往復 / `Ctrl+B`=サイドバー / `Ctrl+Alt+h,l`=空間移動。

### 未決（次に潰すもの）
- **Q4 お気に入り保存形式・場所**: 暫定 localStorage で動作中。Fude に倣い JSON をアプリ設定ディレクトリに移すか要決定（永続化方式の確定が M2 のセッション復元(FR-14)と関わる）。
- Q2 プレビュー初期形式 / Q3 タブ単位 / Q5 配布形態 — いずれも M2 以降。
- ~~Q7 外部アプリ連携の設定UI~~ — 設定画面「外部アプリ」で決着(表示名+コマンドを localStorage に登録)。

---

## 6. 既知の課題 / 進行中

- ~~**D&D の `Shift`+ドロップ（移動）が実機未確認**~~ ✅ **ネイティブ実機で確認済み（2026-07-27）**。noVNC 越しでは修飾キーが届かず検証できなかったが、`make dev` 起動での目視で `Shift`+ドロップが移動になること・フォルダ行への吸い込み・複数選択のドラッグを確認した（判定ロジックは単体テスト済み）。
- **ファイルクリップボード Ctrl+C / Ctrl+X → Ctrl+V を実装（2026-07-27）**。F5/F6 が「反対ペイン固定」なのに対し、任意の現在地（同ペイン内サブフォルダ・お気に入り先を含む）へ貼り付けられる汎用経路。これにより「同ペイン内フォルダへのドロップ」相当をキーボードでも汎用的にカバー。登録（コピー/切り取り）は非破壊なので安全モードでも可、貼り付けの実操作のみ fileOps 側で安全モードにゲートされる。状態は純粋モジュール `core/clipboard.js`。
- **お気に入りサイドバーへのドロップは未対応**（D&D 段階2）。当たり判定が `favoritesview.js` 側で別物になるため分離した。
- ~~**OS → Tana のネイティブドロップは未実装**~~ ✅ 外 → Tana / Tana → 外 の両方を実装（[DRAG-AND-DROP.md](DRAG-AND-DROP.md) §10）。**Windows / macOS の実機確認は未了**（WSLg は Windows アプリとの D&D を中継しないため WSL では確かめられない）。
- **セッション復元**（FR-14）: ディレクトリ・アクティブペインは復元対応済み（core/session.js）。タブ構成の復元はタブ(FR-08)実装時に対応。
- WSLg 等での日本語入力・GUI は Fude 同様に注意が必要 → Docker GUI で確認するのが安全。

---

## 7. 次の一手（着手順の推奨）

1. ~~**FR-10 キーボード到達性の点検**~~ ✅ 完了（2026-07-27）。全操作を棚卸しし、(a) キーボードで開いたコンテキストメニューの先頭フォーカス、(b) メニュー専用操作のヘルプ明記、(c) ファイルクリップボード Ctrl+C/Ctrl+X→Ctrl+V（任意の現在地へ貼付）の追加で抜けを埋めた。「同ペイン内フォルダへのドロップ」相当もキーボードから到達可能になった。
2. ~~**D&D のネイティブ実機確認**~~ ✅ 完了（2026-07-27）。`make dev` 起動で `Shift`+ドロップ＝移動・フォルダ行への吸い込み・複数選択ドラッグを目視確認。
3. ~~**M1 完了の宣言**~~ ✅ **M1 完了（2026-07-27）**。優先度 M の FR/NFR は達成。
4. **M2 進行中（実装済み）**: **FR-07 Places 完了**（ドライブ/クラウド同期/**WSL**/標準フォルダ）、**FR-16 完了**（フィット⇄実寸・連続ズーム・中央維持・パン）、プレビュー縦幅リサイズ、FR-17 履歴、**FR-08 タブ完了**、二打鍵プレフィックス（t/y/o）、**FR-18 検索（Ctrl+F・/, grep）**。**次**: (a) タブ構成をお気に入り保存(backlog `#idea`)、(b) FR-16 ＋−キー、(c) FR-18 真のキャンセル/正規表現、(d) `make release` 非対話化。Q4（お気に入りの永続化を localStorage→設定JSON）は残課題。
5. **WSL → Windows 連携（FR-13 拡張, 2026-08-02 実装）**: 既定オープン先の設定・`o → w`/`o → e`・外部アプリごとの起動先・Windows パスのコピーまで実装済み（[WSL.md](WSL.md)）。起動経路は WSL 実機で確認済み（開く=`explorer.exe <path>` ✅ / 選択表示=空白なしは直接 ✅・**空白ありは直接だと別の場所が開くため PowerShell の Start-Process 経由** ✅）。**残**: Tana 本体を `make dev` で起動しての通し確認（メニュー・二打鍵・設定 UI）。
6. モジュールを増やすたびに `__tests__` と Rust `#[cfg(test)]` を追加し、`make check` を green に保つ。コードを増やすにつれ DESIGN.md §2.2 の目標構成へ寄せる。

### バックログ（設計検討済み・未着手）
- **お気に入りサイドバーへのドロップ**（D&D 段階2）: [DRAG-AND-DROP.md](DRAG-AND-DROP.md) §3。`resolveDropTarget` に `.fav-item` の当たり判定を足す。
- **OS → Tana のネイティブドロップ**: 同 §2/§3。`onDragDropEvent` を購読して `resolveDropTarget` に流す。座標はデバッガを開いていると不正確になる既知の制限あり。

---

## 8. 更新ルール

- 機能をマージしたら本ファイルの **§2 品質ゲート**・**§4 実装ステータス**・**§7 次の一手** を更新する。
- 大きな設計判断をしたら **§5 決定事項** に反映し、必要なら DESIGN.md / REQUIREMENTS.md と同期する。
- 「スナップショット日」「基準コミット」も更新する。

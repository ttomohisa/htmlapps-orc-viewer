# ORC Viewer

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-orc-viewer/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-orc-viewer/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-orc-viewer/)

[English README](README.md)

Apache ORCファイルを外部へアップロードせず、スキーマ・ストライプ・列統計・メタデータ・圧縮方式・データをブラウザ内だけで確認できる単一HTMLビューアです。

## 🚀 デモ

### [GitHub PagesでORC Viewerを開く](https://ttomohisa.github.io/htmlapps-orc-viewer/)

GitHub Pagesから最初のHTMLを読み込んだ後、選択したファイルは端末内で読み込み・処理されます。アプリからファイル内容を外部サーバーへアップロードしません。

[![ORC Viewerの画面](assets/screenshot.png)](https://ttomohisa.github.io/htmlapps-orc-viewer/)

## 主な機能

- **ORCの末尾情報から確認** — PostScript / Footerを先に読み、行データを展開する前にファイル構造を確認します。
- **ファイル情報とスキーマを確認** — ストライプの構成、圧縮方式、メタデータ、入れ子の列を含むファイル全体の列統計を確認できます。
- **現在ページに必要なStripeだけデコード** — ORC全体を一度にメモリへ展開せず、現在ページに重なるStripeだけ読み込みます。
- **入れ子の値を確認** — 基本型に加え、STRUCT、LIST、MAP、UNIONに対応します。ルートがSTRUCT以外の場合、値はプレビューとCSVの `root` 列に表示されます。
- **一般的な圧縮方式に対応** — NONE / ZLIB / SNAPPY / LZ4に対応し、ブラウザにデコーダーがある場合はZSTDも利用します。
- **現在ページを確認・出力** — Table / Record、列名検索、表示列、キーボード対応の現在ページソート、Cell Inspector、CSVコピー／保存に対応します。
- **ファイルごとに状態を分離** — 壊れたORCがあっても他ファイルは開き、エラーや表示内容は別タブへ残りません。

CSVのコピー・保存は、選択したページの読み込みが正常に完了してから利用できます。ページの切り替え中や読み込みエラー時は出力できません。失敗したページは、1ページの行数を変更するか、別のファイルタブに移動して戻ると再試行できます。正常に読み込めた空のファイルは、列名だけのCSVを出力できます。

## すぐに使う

### Webで使う

[デモを開く](https://ttomohisa.github.io/htmlapps-orc-viewer/)だけで利用できます。インストールやアカウント登録は不要です。

### 単一HTMLをダウンロードして使う

1. [`orc-viewer.html`](orc-viewer.html) をGitHubで開き、**Download raw file** で保存します。
2. 最新のChromiumベースブラウザ、Firefox、Safariで直接開きます。

ローカルでビルドすると、通常版に加えて、起動時にブラウザ内で展開する圧縮版も生成されます。

### ローカルでビルドする

1. このリポジトリをダウンロードまたはクローンします。
2. Windowsで `build-standalone.bat` をダブルクリックします。
3. `dist/index.html` と `dist/index.self-extract.html` が生成され、単一HTMLとして検証されます。
4. 生成されたHTMLを端末上で直接開きます。

Python、Node.js、ローカルWebサーバーは不要です。Windows PowerShellと標準の `tar.exe` を使用します。

## 使い方

1. `.orc` ファイルを1つ以上選択するか、ドロップします。スマートフォンでは一覧でファイルを選び、隣の「閉じる」で選択中のファイルを閉じます。
2. 「ファイル情報」で行数や圧縮方式を確認します。メタデータ、ストライプ、列統計の各表にはTabキーで移動し、矢印キーでスクロールできます。
3. スキーマをTree / Rawで確認します。ファイルの検査に成功するとスキーマをコピーできます。
4. ページ操作でレコードを確認します。現在ページに必要なStripeだけデコードされます。
5. Table / Recordを切り替え、ネスト値はCell Inspectorで確認します。
6. **列**で最上位の列名を検索し、表示する列を選んで**完了**を押します。英字の大文字・小文字を区別しない文字列の部分一致です。検索中も選択状態を保持します。**すべて表示**は検索結果以外も選択し、**キャンセル**またはEscは変更を破棄します。開き直すと検索は空になります。
7. Tableの列名ボタンをクリック、またはEnter / Spaceで操作すると、現在ページが昇順・降順・元の順に切り替わります。矢印で並べ替え方向を示し、キーボードのフォーカスは列名に残ります。DECIMAL列は値の精度を保って数値順に並べ替えます。
8. 現在ページをCSVとしてコピーまたは保存します。検索だけでは表示列やCSVの内容は変わりません。

### キーボードと画面幅

- 幅621px以上では、各ファイル名と閉じるボタンにTabキーで順に移動できます。幅620px以下ではファイルの選択欄と画面下のナビゲーションを使います。最後のファイルを閉じると「ファイルを選択」にフォーカスが戻ります。
- TableではTabキーでデータ領域に出入りし、矢印キー・Home・Endで移動します。Enterでセルの詳細を開き、Escで閉じます。

### 値の読み方

- TIMESTAMPは書き込み側の現地時刻です。夏時間を反映し、タイムゾーンが未記録または不明な場合はUTCを使います。TIMESTAMP_INSTANTは常にUTCで、末尾に `Z` が付きます。
- プレビューとCSVは小数秒を最大9桁まで保持します。統計の最小値・最大値はファイルに記録された精度で表示します。古い形式の統計には最初のデータストライプのタイムゾーンを使います。
- 空のBINARYは `binary (0 B)` と表示し、nullや空文字と区別します。BINARY、GEOMETRY、GEOGRAPHYは16進数で表示します。長い値はCSVでも省略されます。地図表示には対応していません。

## GitHub Pagesで公開する

このリポジトリには、単一HTMLをビルドして `dist/` をGitHub Pagesへ自動公開するワークフローが含まれています。

1. リポジトリ名を `htmlapps-orc-viewer` としてGitHubへプッシュします。
2. **Settings → Pages → Build and deployment → Source** で **GitHub Actions** を選択します。
3. `main` ブランチへプッシュするか、Actions画面から **Deploy standalone app to GitHub Pages** を手動実行します。
4. ビルド成功後、`https://ttomohisa.github.io/htmlapps-orc-viewer/` で公開されます。

`main` へのプッシュ時にはリポジトリ検査、単一HTMLの再生成、検証を行い、GitHub Pagesが有効な場合に確認済みの `dist/` を公開します。

## 開発とビルド

```text
.
├─ src/index.template.html       # アプリ本体のテンプレート
├─ app.config.json               # アプリ情報・バージョン・ビルド設定
├─ dependencies.json             # 実行時依存の宣言
├─ dependencies.lock.json        # 依存ロック情報
├─ build-standalone.bat          # Windows用ビルド入口
├─ build-standalone.ps1          # 単一HTMLビルダー
├─ scripts/check-repository.ps1  # リポジトリ／ビルド検査
├─ dist/index.html               # 可読版の単一HTML
├─ dist/index.self-extract.html  # Self-extract版の単一HTML
└─ .github/workflows/
   ├─ build-standalone.yml       # ビルド検証
   └─ deploy-pages.yml           # GitHub Pages自動公開
```

### ビルドと検査

```bat
build-standalone.bat
```

リポジトリ検査だけを直接実行する場合：

```powershell
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File .\scripts\check-repository.ps1
```

ビルド／検査では、依存ロック、未置換プレースホルダー、実行時通信の制約、単一HTML生成、Self-extract版の生成・復元検証などを確認します。

リポジトリ全体の検査にはNode.js 24以降も必要です。Apache ORCのテストファイルで読み取り結果を検証し、テスト用データでページ切り替えや出力の動作を確認します。ソース変更後はビルドし、`dist/index.html` を追跡対象の `orc-viewer.html` にコピーしてから全体検査を実行してください。ビルド日時とソースリビジョンを除いて一致することを確認します。PlaywrightとChromiumがある環境では `node scripts/mobile-layout.browser.cjs` で画面幅とキーボード操作も検証できます。

## プライバシーと通信防止

生成された単一HTMLには `connect-src 'none'` を含むContent Security Policyがあります。選択したファイルはブラウザのFile APIで読み込まれ、端末内に留まります。アプリはAnalytics、Telemetry、外部API、実行時CDNを必要としません。

GitHub Pages版では最初のHTML配信だけ通信が発生します。その後、選択したファイルはアプリ内でローカル処理されます。ネットワークを完全に切って使う場合は `dist/index.html` を直接開いてください。

ORC Readerは公開されているApache ORCファイル形式仕様をもとに実装しています。Apache ORCはApache Software Foundationのプロジェクトで、本ツールは独立したViewerです。

## 制限事項

- 閲覧専用です。ORCファイルを編集・再生成する機能はありません。
- LZO解凍には対応していません。
- ZSTD対応はブラウザ機能に依存します。
- CSV保存はファイル全体ではなく現在ページが対象です。
- SQL / Query EngineではなくViewerです。

## 依存関係

ORC Viewerは実行時のサードパーティJavaScriptライブラリを同梱していません。

形式・プロジェクトに関する補足は [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) を確認してください。

## コントリビューション

バグ報告や機能提案はGitHub Issuesからお願いします。開発への参加方法は [CONTRIBUTING.md](CONTRIBUTING.md) を確認してください。

## ライセンス

Copyright © 2026 ttomohisa

このプロジェクトは [MIT License](LICENSE) で公開されています。

## バージョンとライセンス

ヘルプの「アプリ情報」で、このファイルの版、生成日時（UTC）、本体のライセンス全文とソースコードの入手先を確認できます。画面幅が820px以下ではフッターが非表示になりますが、ヘルプは引き続き利用できます。「バージョン情報をコピー」に含まれるのは公開ビルド情報だけです。入力内容やファイル名は含みません。

# かつらぎ町 地域情報マップ（地図読み込み修正版）

## 重要：Chromebookでの開き方
このアプリは `index.html` をダブルクリックして開く方式（`file://`）や、Googleドライブのプレビューでの実行を想定していません。
OpenStreetMapの地図タイルは、ローカルファイルからのアクセスでは参照元情報が適切に送られず、403になる場合があります。

**HTTPS対応のWebサーバーに配置し、Chromeで `https://...` のURLを開いてください。**
GitHub Pagesなどの静的ホスティングを利用できます。公開URLを知っている人がアプリの画面にアクセスできるため、関係者限定運用にする場合は認証・アクセス制御を別途実装してください。

## GitHub Pagesで公開する大まかな手順
1. GitHubにサインインし、新しいリポジトリを作成します。
2. このフォルダ内のファイル（`index.html`, `styles.css`, `app.js`, `manifest.webmanifest`, `sw.js`）をリポジトリの直下にアップロードします。
3. リポジトリの Settings → Pages を開き、Deploy from a branch を選択します。
4. Branchを `main`、Folderを `/(root)` にして保存します。
5. 公開された `https://ユーザー名.github.io/リポジトリ名/` をChromeで開きます。

## 修正内容
- 地図タイルURLをOpenStreetMapの標準ホスト `tile.openstreetmap.org` に統一
- HTTPSホスティング時の地図タイル画像に `strict-origin-when-cross-origin` の参照元ポリシーを設定
- 地図タイル読み込み失敗時に画面へ案内を表示
- Service Workerのキャッシュ名を更新

## 現在の機能と制限
- 地図クリックによる登録位置指定、GPS、写真複数登録、分類・状況・危険度、検索、編集・削除、JSON入出力
- 記録はIndexedDBに保存され、このブラウザ・端末内だけに保持されます。他の利用者・端末とは共有されません。
- Supabaseの認証・クラウドDB・写真ストレージ・権限管理はまだ接続されていません。
- OpenStreetMapの地図タイル利用には利用ポリシーと帰属表示の遵守が必要です。大量アクセスや自動大量取得は行わないでください。
- GPSなど一部機能はHTTPS環境が必要です。

# 雲のまち

[雲のまちを遊ぶ](https://kumo-no-machi.proto-jp.workers.dev/)

雲のまちは、指で空をなぞると、描いた形に沿って街が育つ縦画面の街づくりゲームです。空白から始めるには、右上のメニューで「全消去」を選びます。

## 遊び方

- 「描く」で空をなぞります。細い横道に橋が架かり、段差に庭や階段ができます。「消す」で削り、左右の矢印で一筆ずつ戻したりやり直したりできます。
- 「回す」で左右に回転、上下で傾きを変えます。どの道具でも2本指で移動、拡大縮小、ひねって回転できます。再生ボタンで自動回転します。
- 「街並み」で夕凪横丁、白壁の港、砂の都を選び、絵本と模型を切り替えます。「質感と緑を調整」で古び具合、明るさ、緑の量を変えられます。
- 太陽または月のボタンで朝、昼、夕暮れ、夜を選べます。「時間を進める」を選ぶと約64秒で一周します。
- 「別の街」で輪郭を残したまま建物が変わります。メニューの「ずらす」で輪郭の中の配置を区画ごとに動かせます。視点を戻すには「正面に戻す」を使います。
- メニューの「設定」で筆の太さ、建物の表示倍率、低電力モードを変えられます。

## 全画面表示

空はブラウザが使える領域いっぱいに描き、操作部と文字には安全な余白を取ります。[Android Chrome などの対応ブラウザ](https://web.dev/articles/fullscreen)では、最初のタップまたは一筆を終えたときに全画面を一度だけ要求します。断った場合もそのまま遊べます。解除後に戻すには「メニュー」→「設定」→「全画面」を使います。切り替えは API が使える場合だけ表示します。

- **iPhone Safari**　[Safari 16.4 の公式記録](https://developer.apple.com/documentation/safari-release-notes/safari-16_4-release-notes)で Fullscreen API 対応が明記されたのは macOS と iPadOS です。[iPhone の一般要素への対応要望](https://bugs.webkit.org/show_bug.cgi?id=206854)は未解決です。機能を検出できなければブラウザのバーは残ります。
- **ホーム画面**　追加したアイコンから、縦向きの fullscreen、次に standalone を希望します。[iOS のホーム画面の Web アプリ](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)はブラウザとは独立して起動します。OS のステータスバーなどが残ることがあります。

## 保存と共有

新しく始める街は v2 です。広く塗ると通りに沿って棟や広場ができ、夕凪横丁では時計台、白壁の港では灯台、砂の都ではドームの塔が目印になります。[v2 の大きな街を開く](https://kumo-no-machi.proto-jp.workers.dev/#IQRXAAAerYlLC1ULVQtVC1ULVQtVC1ULVQtVC1ULVQs)

以前のリンクや端末に保存した街は v1 のまま読み込みます。描き足し、消去、再保存の後も v1 です。同じ輪郭で v2 を試すには「別の街」を選びます。「全消去」で作り直すときも v2 になります。「元に戻す」で元の版に戻れます。

編集後の街と、メニューから個別に保存した街は、この端末の同じブラウザの localStorage に残ります。サイトデータを消す前に必要な街のリンクを控えてください。「読み込む」から最初の街も開けます。

右上の共有ボタンから、リンクのコピー、端末の共有、画像の保存ができます。[v1 の共有リンク例](https://kumo-no-machi.proto-jp.workers.dev/#EQRXAAAerYpwAV4EWwZaBlsEXQIf) のように、公開 URL の # 以降に生成の版、塗り終えた線の区画と配置・外観の種を格納します。視点、履歴、音や電力の設定は含めません。画像は操作部を含まない PNG です。表示した画像を長押しするか、対応ブラウザの「画像を共有」を使います。

## 起動と確認

Node.js 26 と pnpm 12 で確認しました。開発とプレビューは同じポートで起動します。片方ずつ実行してください。

```sh
pnpm install --frozen-lockfile
pnpm run dev
```

`http://localhost:5331/` を開きます。WebGL 2 が必要です。

```sh
pnpm run typecheck
pnpm run test
pnpm run build
pnpm run preview
```

プレビュー中に別の端末で `bash tests/display.sh` を実行すると、agent-browser と jq で初版の共有リンク、表示寸法、全画面の切り替え、アイコンとエラーの有無を確認できます。公開版は引数に公開 URL を指定します。Cloudflare 用の静的ファイル確認はビルド後に `cf deploy ./dist --dry-run` を実行します。

### LINE ミニアプリ

通常の起動に ID は不要です。LINE 共有を有効にする場合は `.env.local` に `VITE_LIFF_ID` を設定してビルドします。共有時にだけ LIFF を読み込み、LINE 内で利用可能なら shareTargetPicker を開きます。明示的なログインやプロフィール取得は行いません。LINE 側の設定と実機検証は未実施です。

- LINE Developers コンソールのエンドポイント URL は `https://kumo-no-machi.proto-jp.workers.dev/` です。[LINE ミニアプリは Full 固定](https://developers.line.biz/ja/docs/line-mini-app/discover/introduction/)で、モジュールモードは選べません。[ヘッダーやその一部を隠すこともできません](https://developers.line.biz/ja/docs/line-mini-app/discover/ui-components/)。
- [LINE ログインの通常の LIFF アプリ](https://developers.line.biz/ja/docs/liff/registering-liff-apps/)では「LIFF」の「サイズ」で Full を選びます。Full のときだけ設定できるモジュールモードで隠せるのはアクションボタンです。
- [LIFF URL で開く LIFF ブラウザと、トークから通常の URL で開く LINE 内ブラウザ](https://developers.line.biz/ja/docs/liff/differences-between-liff-browser-and-line-in-app-browser/)は別です。どちらも公式資料から `requestFullscreen()` の動作保証は確認できません。アプリから LINE のヘッダーや表示サイズは変更しません。

## 実装

- [設計](docs/design.md) と [計測・LINE デザインの照合](docs/verification.md)
- 32×48 の格子に最大144区画を配置します。区画の前後に奥行きを作り、外壁と屋根、足場に必要な空間を調べます。部屋単位の生成を約3 msずつに分け、描画は最大36,000部品に抑えます。小さい表示では人物、煙などを省略します。
- `src/view.ts` の Renderer が描画の境界です。現在は WebGL 2 のインスタンス描画を使います。WebGPU は未実装です。空、建物、素材、鳥、音は計算で作ります。
- `src/game.ts` の `DEBUG` が左上の表示と `window.__game` の共通スイッチです。通常はオンです。表示は描画 fps、JavaScript の処理時間、送信した部品数、画質です。Q0〜Q2 で内部解像度が変わります。コンソールで `await window.__game.bench(4000)` を実行すると、静止時の頻度制限を一時解除して計測します。
- LINE Seed JP は初回描画後、Google Fonts に静的な UI の文字だけを指定して読み込みます。通信できない場合はシステム書体で動きます。Material Icons は Vite で react-icons/md から使用分の図形を取り出します。React の実行環境は含みません。

## 参考とライセンス

[Piers Cowburn 氏の Cloud City](https://typo.toys/city) を遊びの参考にしました。描いた線が街に育つ感触と、回して発見する楽しさを目指しました。提供された観察と画面を参照し、生成規則、形状、配色、画面、コードはこのゲーム用に作成しました。参考サイトの JavaScript は読んでいません。

素材は MapSynth（旧 Matsynth、MPL-2.0）の「表面ができる過程を数式で表現する」という発想を参考にしました。シェーダーは独自実装です。

Material Design icons © Google、Apache License 2.0。react-icons は MIT。配布物の [NOTICE.txt](public/NOTICE.txt) に表記を収録しています。

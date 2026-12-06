# Reference Lab の Resolver L2 プレビュー

セットアップは Resolver v0.1.0-alpha.1（コミット
26b05a9162f72f99c585b4e67050098d4ba3bf5e）を固定し、Web Runtime
v0.3.0 の配布物を SHA-256 で照合します。既存の Pico 画面は
L1/Draft 5 のままです。署名付き案内の検証は別ページ /l2.html で行います。

利用を有効にする場合、運用者は Resolver に実機とは別の署名済み Anchor
を設定し、Lab 側に公開情報だけを含む l2-config.json を配置します。
独立した信頼経路から初期公開鍵と現行チェックポイントを取得してください。
Resolver 応答から信頼を作ったり、秘密鍵・管理認証情報をファイルに
書いたりしないでください。設定がなければ Resolver へは通信せず、
未検証を表示します。HTTPS を使い、Resolver の CORS が Lab を許可する
ことを確認してください。

JSON の項目は resolverService（/relink までの HTTPS ベース URL）、
maxAuthorityAgeSeconds（発行者の方針に従う鮮度上限）、trustAnchorBinding
です。[Runtime API リファレンス](https://github.com/ranmaru50/relink-web-runtime/blob/v0.3.0/docs/api.ja.md)を参照してください。
ページを再読み込みした際は運用者が用意した現行のチェックポイントを使います。

statement-only は署名付き案内を検証するだけです。l1-bound は元の
303 も照合します。通常のブラウザで Location が見えない場合は
UNVERIFIED になり、別モードには切り替わりません。このページでは
AR-XML の読み込みや機器の操作を行いません。

## 配備時の受入確認

固定した Resolver は公開応答に `Access-Control-Allow-Origin: *` を出力します。`setup-linux.sh` は CORS を上書きせず、再実行時に管理対象の VirtualHost を再生成します。配備方針で L2 応答を Lab の HTTPS オリジンに限定する場合は、運用者管理の設定で既存ヘッダーを置換し、重複させないでください。再実行後にも意図した値のヘッダーが1本だけ返ることを確認します。CORS は認可の代替ではありません。

公開配備前に、実ブラウザのネットワーク記録を見ながら確認します。

1. 独立した信頼設定と専用の署名済み Anchor で `statement-only` が `VERIFIED` になる。
2. `l1-bound` で元の 303 の Location が見えない場合、`UNVERIFIED` になり、自動でモードを切り替えない。
3. 設定なしでは `UNVERIFIED` になり、Resolver への通信はない。
4. どのケースでも AR-XML の取得や Capability 呼び出しがなく、既存の L1 温度表示は動作する。

通常の `pnpm test` は隔離 HTTPS 用の設定がない場合、ライブ 2 件をスキップします。
CI の Linux ジョブでは両方が必須です。CI の署名対象には実機と無関係な
テスト専用 URL を使います。これは実機の認証や Description の検証ではありません。

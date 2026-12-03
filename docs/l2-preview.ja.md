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

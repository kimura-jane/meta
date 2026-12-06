# Cloudflare Workers 移行手順

- Worker名: jomon-meta
- Durable Object: Main → MetaRoom（SQLite）
- WebSocket: wss://<Workerのホスト>/parties/main/main-stage
- GET /health は稼働確認用（秘密情報を返さない）
- 本番Worker: https://jomon-meta.la-kofu.workers.dev
- GitHub Pages / Cloudflare Pages 共通の接続先は本番Workerに切り替え済み。2026年12月6日の本番疎通テストで両Originと主催者認証を確認。

## 初回デプロイ

GitHub Settings → Secrets and variables → Actions に以下を登録する。
- CLOUDFLARE_API_TOKEN: 対象アカウントで Workers を編集できるAPIトークン
- CLOUDFLARE_ACCOUNT_ID: 対象アカウントID
- HOSTPASS: 主催者用の新しいパスワード（8文字以上、推奨16文字以上）
- ROOMPASS: 秘密会議用の別のパスワード（任意。未設定の場合は秘密会議の有効化を拒否する）

パスワードは GitHub Pages や JavaScript に埋め込まない。過去の公開コードにあった予備パスワードは再利用しない。
Actions → Cloudflare realtime server → Run workflow → main。
ローカルのWebSocket統合テストとバンドル検証が通過した場合だけ、明示的に起動されたmainのジョブがWorkerをデプロイする。
Actionsのデプロイ出力に表示されたworkers.dev URLで /health を確認してからフロントを切り替える。
無料プランで利用可能なSQLite Durable Objectを使う。ライブ接続中はメモリ状態を使うためハイバネーションは無効。利用量はCloudflare側で確認する。秘密会議モードのフラグは永続化するが、参加者やチャットは再起動後に復元しない。

注意: Agoraの音声認証・トークンは現状のまま。WebSocket側の入室制限はAgoraの音声チャンネル自体を保護するものではない。

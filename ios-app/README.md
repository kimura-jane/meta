# JOMON Meta iOS
App Store向けの開発ブランチ。既存の会場・Agoraの音声実装は変更せず、iPhoneネイティブの入口、通信・マイク不要の回転可能な3D見取り図、退出と再接続、会場のHTTPS/マイク制限を追加した。現行の公開会場を既定値として使用しない。iOS専用の構成は `ios-app/` に分け、既存のWeb版やCloudflare/PartyKit環境に変更は加えていない。

## Mac / Codemagicでの検証
1. Codemagicでこの開発ブランチの **JOMON Meta iOS simulator checks (no submission)** を選ぶ。Linux側では `python3 -m unittest discover -s ios-app/tools -v` で設定のガードを確認できる。Macでは `cd ios-app && xcodegen generate` 後、XcodeでJOMONMetaスキームを実行。
2. ステージング用の `META_ROOM_URL` を設定すると会場に入れる。空欄時は見取り図のみ使え、公開会場にフォールバックしない。ステージングは現在の公開サイトとは別の専用HTTPSオリジンで運用し、Agoraを継続する。端末用ビルドには正規の `APP_BUNDLE_ID`、`APPLE_TEAM_ID`、`META_PRIVACY_URL`、`META_SUPPORT_URL` も設定する。
3. Codemagicの **JOMON Meta unsigned archive preflight (no submission)** で署名なしアーカイブを検証。現在のベースラインは iOS 15、Xcode 27.2。App Store Connectへアップロードする署名入りIPAは、この検証とは別に所有者のApp ID・証明書・プロビジョニングを設定して作る。自動提出も配信も設定していない。

## 提出前に必ず解消すること
- **ユーザー生成コンテンツ（[Apple 1.2](https://developer.apple.com/jp/app-store/review/guidelines/#user-generated-content)）**: チャットと音声を対象に、違反内容のフィルタ、参加者・投稿を特定できる通報、管理者が通報を受けて対応する導線、不適切な参加者をユーザーがブロックできる仕組みを用意する。単にサポートへリンクするだけでは未対応。公開場でのランダム・匿名の会話を避け、参加方式を決める。App Reviewで確認できるテスト環境、連絡先、手順を用意する。
- **入室管理と音声**: 現行の公開バックエンドは提出に流用しない。PartyKitのiOS用環境を隔離し、本番で推測・共有可能なデフォルト認証に依存しない設計にする。Agoraの同じサービスを使い続けつつ、短命トークンをサーバー側で発行し、登壇できる本人・ルーム・権限を管理できるようにする。音声APIとWebの現行実装はこのブランチで未変更。
- **iPhone 2台で検証**: 聞くだけの利用でマイク許可が出ないこと、主催者の承認後のマイク許可・拒否、登壇と音声の双方向、Wi-Fiと携帯回線、Bluetooth切替、電話着信・バックグラウンド移行・退出でマイクが止まること、表示と操作が実機で崩れないことを確認。ブラウザ版の音量段と実機音量の安全性も確認する。
- **プライバシーと提出素材**: 公開URLが実際に利用できるプライバシーポリシーとサポートページ、利用規約、Agora・PartyKitのデータ取り扱いに合ったApp Privacy、スクリーンショット、オリジナル素材の権利、年齢レーティングを確認。現在のアイコンは既存OGPからの開発用暫定素材。
- **[Apple 4.2](https://developer.apple.com/jp/app-store/review/guidelines/#minimum-functionality)**: 3D見取り図はネイティブで動作するが、審査通過は保証されない。会場本体の体験、向き・画面サイズ、操作のしやすさを審査前に評価する。選定したレビュー環境と、通報・ブロック・マイクの再現手順を審査メモに記載する。
- **[SDK要件](https://developer.apple.com/app-store/submitting/)**: 2027年4月以降を見据えてiOS 27 SDKとiOS 15最小バージョンをビルド時・生成後に検査する。

ここに提出・配信は含まない。外部の有料機能も新規契約しない。

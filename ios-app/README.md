# JOMON Meta iOS
App Store向けの開発ブランチ。既存の会場とAgoraの音声サービスを利用し、iPhoneネイティブの入口、通信・マイク不要の回転可能な3D見取り図、退出と再接続、会場のHTTPS制限と標準オフのマイク許可スイッチを追加した。現行の公開会場を既定値として使用しない。iOS専用の構成は `ios-app/` に分け、公開中のWeb版やCloudflare/PartyKit環境には反映していない。

## Mac / Codemagicでの検証
1. Codemagicでこの開発ブランチの **JOMON Meta iOS simulator checks (no submission)** を選ぶ。Linux側では `python3 -m unittest discover -s ios-app/tools -v` で設定のガードを確認できる。Macでは `cd ios-app && xcodegen generate` 後、XcodeでJOMONMetaスキームを実行。
2. ステージング用の `META_ROOM_URL` を設定すると会場に入れる。空欄時は見取り図のみ使え、公開会場にフォールバックしない。ステージングは現在の公開サイトとは別の専用HTTPSオリジンで運用し、Agoraを継続する。端末用ビルドには正規の `APP_BUNDLE_ID`、`APPLE_TEAM_ID`、`META_PRIVACY_URL`、`META_SUPPORT_URL` も設定する。
3. Codemagicの **JOMON Meta unsigned archive preflight (no submission)** で署名なしアーカイブを検証。現在のベースラインは iOS 15、Xcode 27.2。App Store Connectへアップロードする署名入りIPAは、この検証とは別に所有者のApp ID・証明書・プロビジョニングを設定して作る。自動提出も配信も設定していない。

## 招待制ステージングの準備（未デプロイ）
- 別のPartyKitプロジェクトに `IOS_STAGING_INVITE_ONLY=1` を設定し、`HOST_PASSWORD` / `ROOM_PASSWORD` に異なる十分ランダムな24文字以上の値をシークレットとして設定する。このモードでは設定を欠くと接続を拒否し、公開モードに切り替えられない。共有パスワードは試験用で、公開用の本人確認・通報・ブロックの代替ではない。設定やパスワードをリポジトリには入れない。
- `python3 ios-app/tools/stage_web.py --output <未作成のローカルディレクトリ> --staging-partykit-host <別プロジェクトのDNS名> --staging-room <ios-で始まるルーム> --staging-agora-channel <ios-で始まる音声チャンネル>` でステージング用の静的ファイルを生成する。公開ルームへのフォールバックはない。本番Agoraとはチャンネルを分けるが、既存プロジェクトと同じAgora APIを利用する。使用量や利用料金の設定は変えない。
- 受信ミュートは聞こえる音をまとめて止める。その参加者のチャットを「非表示」にすると、同じ入室中の既存および新規メッセージも隠す。名前やPartyKitの接続を恒久的にブロックしたり、Agoraの特定相手だけをミュートしたりはしない。
- `node --test ios-app/tools/*.test.mjs` で招待制ガードとクライアント安全機能を検査できる。

## 提出前に必ず解消すること
- **ユーザー生成コンテンツ（[Apple 1.2](https://developer.apple.com/jp/app-store/review/guidelines/#user-generated-content)）**: チャットと音声を対象に、違反内容のフィルタ、参加者・投稿を特定できる通報、管理者が通報を受けて対応する導線、不適切な参加者をユーザーがブロックできる仕組みを用意する。単にサポートへリンクするだけでは未対応。公開場でのランダム・匿名の会話を避け、参加方式を決める。App Reviewで確認できるテスト環境、連絡先、手順を用意する。
- **入室管理と音声**: 現行の公開バックエンドは提出に流用しない。PartyKitのiOS用環境を隔離し、本番で推測・共有可能なデフォルト認証に依存しない設計にする。Agoraの同じサービスを使い続けつつ、短命トークンをサーバー側で発行し、登壇できる本人・ルーム・権限を管理できるようにする。Agoraのプロバイダと呼び出し先APIは維持している。試験用の受信音量は安全側の等倍にし、受信一括ミュートと入室中のチャット非表示を追加した。これらは恒久的なユーザーブロック・通報ではない。
- **iPhone 2台で検証**: 聞くだけの利用でマイク許可が出ないこと、ネイティブの許可スイッチと主催者の承認後のマイク許可・拒否、スイッチをオフにしたときのマイク停止、登壇と音声の双方向、Wi-Fiと携帯回線、Bluetooth切替、電話着信・バックグラウンド移行・退出でマイクが止まること、表示と操作が実機で崩れないことを確認。ブラウザ版の音量段と実機音量の安全性も確認する。
- **プライバシーと提出素材**: 公開URLが実際に利用できるプライバシーポリシーとサポートページ、利用規約、Agora・PartyKitのデータ取り扱いに合ったApp Privacy、スクリーンショット、オリジナル素材の権利、年齢レーティングを確認。現在のアイコンは既存OGPからの開発用暫定素材。
- **[Apple 4.2](https://developer.apple.com/jp/app-store/review/guidelines/#minimum-functionality)**: 3D見取り図はネイティブで動作するが、審査通過は保証されない。会場本体の体験、向き・画面サイズ、操作のしやすさを審査前に評価する。選定したレビュー環境と、通報・ブロック・マイクの再現手順を審査メモに記載する。
- **[SDK要件](https://developer.apple.com/app-store/submitting/)**: 2027年4月以降を見据えてiOS 27 SDKとiOS 15最小バージョンをビルド時・生成後に検査する。

ここに提出・配信は含まない。外部の有料機能も新規契約しない。

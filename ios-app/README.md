# 竪穴式生住居 iOS
既存の3D会場・Agora Web SDKを使うiPhoneアプリの開発ブランチ。オフラインで使える回転式3D見取り図、ネイティブの入口、退出・再接続、同一HTTPSサイトのメイン画面だけに制限したマイク許可、入室ごとにオフで始まるマイクスイッチを含む。公開中のWeb、PartyKit、Agora設定は未変更。初回の内部TestFlightは既存の公開会場を使い、通常入室にコードは不要。テスターへの配布制限と会場への入室制限は別です。

## Mac / Codemagic
- Codemagicでこのブランチを選び、まず **JOMON Meta iOS simulator checks (no submission)** を実行。iOS 15以上、Xcode 27.2で構成。Macなら `cd ios-app && xcodegen generate`。
- TestFlightへの手動アップロード用ワークフローは、既存の公開会場と公式のプライバシー・サポートURLを設定済みです。公開会場の許可はこのアップロード用ワークフローの指定URLだけに限ります。
- **JOMON Meta unsigned archive preflight (no submission)** には正規の `APP_BUNDLE_ID` と `APPLE_TEAM_ID` が必要。署名なしアーカイブの検査で、App Store Connectに送る署名入りIPAの代わりではない。提出や配信は自動化していない。手動アップロード専用の **JOMON Meta TestFlight (upload only)** と必要な設定・文言は [初回テスト配布ガイド](release/README.md)。

## 旧計画：招待制の別会場（未デプロイ・今回のTestFlightでは使用しない）
1. 公開版と別のPartyKitプロジェクトを使う。`IOS_STAGING_INVITE_ONLY=1` を有効にし、`IOS_INVITES_JSON` に配列として、招待者ごとのランダムなID、招待秘密文字列のSHA-256、表示名、権限、重複しないAgora UIDを設定する。対象の1人を `host`、身内は `member`。例の生成は `node ios-app/tools/make_invite.mjs 12345678 member 表示名` 。表示される招待コードは対象者だけに渡し、リポジトリや設定JSONには保存しない。JSONにはデータ行のみを追加する。必要ならIDとUIDを保ちながら秘密を更新し、使用中セッションを止めて反映する。旧版の共通パスワードにはフォールバックしない。
2. 管理者が日本語を含む拒否語を検討し、`IOS_CHAT_FILTER_TERMS` にカンマ区切りで設定。未設定なら起動後の接続を拒否する。検査は正規化・拒否語・URL・制御文字・文字数に限定したルールで、音声の自動文字起こしや網羅的な分類はしない。表示名は招待名簿で管理し、会場で変更できない。
3. AgoraプロバイダとWeb SDKは維持する。既存公開ルームへの影響を避けるため、Agoraの専用審査・ステージングプロジェクトを用意し、App CertificateとCo-host認証が実際に有効か確認する。確認済みの場合のみ、HTTPSで配備する声トークン発行サービス（`ios-app/voice-issuer`）に `AGORA_COHOST_AUTH_VERIFIED=1`、`AGORA_APP_ID`、`AGORA_APP_CERTIFICATE` を設定。PartyKitとの間だけで共有するランダムな `IOS_VOICE_ISSUER_SECRET` は32文字以上。どの秘密もブラウザー、ビルド出力、ログ、リポジトリへ公開しない。
4. PartyKitに `IOS_VOICE_ISSUER_URL=https://専用の発行元/issue` と上記共有秘密、両方に同一の `IOS_AGORA_CHANNEL` を設定。発行元は招待IDと紐付いた数値UIDに、5分有効の参加権限を発行する。会場ホストが登壇を承認したときだけ音声送信権限を追加し、映像・データ送信権限は追加しない。失効後の再取得には再確認が必要。既存Agora契約や料金設定は変更していない。
5. `python3 ios-app/tools/stage_web.py --output <新規ローカルフォルダ> --staging-partykit-host <専用DNS名> --staging-room <ios-で始まるルーム> --staging-agora-channel <同一ios-音声チャンネル>` で公開ルームから隔離した静的アセットを生成。設定した専用HTTPSオリジンに配備する場合のみiPhoneから利用できる。

## 通報・ブロック・運営
- 個別招待の固定IDを使うため、接続が変わってもブロックは残る。ブロックされた側の新規チャット・関連イベントは受信者に配信せず、既表示のチャットを隠し、Agora UIDに基づいて相手の受信音声をミュートする。解除可能。一括受信ミュートと入室中だけのチャット非表示も別途使える。
- 通報では対象の固定ID、区分、必要に応じて500文字までの補足を入力。チャット全文・録音・添付は自動収集しない。サーバーはID、通報元/対象ID、区分、補足、作成・更新・有効期限、対応状況を保存する。DB保存が成功した場合にのみ受付IDを返す。通報はホストの受信箱にだけ表示し、確認済・対応済に更新できる。メールは自動送信しないので、運営者が受信箱を確認する。サポート窓口は jomon@jomonkusama.com。
- `IOS_REPORT_RETENTION_DAYS` は既定30日（1～90日）。期限切れの通報は表示対象外になり、PartyKitのアラームで削除する設計。期限の計測はサーバー時刻。通報回数の日次カウンターと利用者が解除するまでのブロック一覧は別。実環境のバックアップ・アクセスログ・Agoraの扱いは、契約と設定を確認してから公開ポリシーへ反映する。
- 音声はAgora経由のリアルタイム通話。アプリは録音を保存しない。管理者は会場の進行を確認し、通報を判断して必要に応じて降壇を指示し、招待を無効にする。トークンは最長5分で期限切れになるが、委任済み発行元での即時失効・実環境の処分フローは別途確認する。

## 検証と提出ゲート
- `node --test ios-app/tools/*.test.mjs`、`python3 -m unittest discover -s ios-app/tools -v`、発行元フォルダの `npm ci && npm test`。ローカル検証から実サービスへの通信は行わない。
- iPhone2台で、招待、通報受付IDと運営確認、ブロック後の再入室と発話、解除、マイク拒否、加入と退出、着信・バックグラウンド、Wi-Fi・携帯回線、接続し直したときのトークンをテストする。機器や実際のストア提出はこのブランチ検証には含まない。
- [Apple 1.2 / 4.2](https://developer.apple.com/jp/app-store/review/guidelines/): 審査員が招待を使い、実機でフィルター、通報、ブロック、会場への参加を確認できる環境と説明を入れる。ルールとプライバシーポリシーの公開URL、App Privacy、既存素材の権利、年齢レーティング、運営側が通報を適時に処理できる体制を確認。審査通過は未確認。
- [Apple SDK要件](https://developer.apple.com/app-store/submitting/): 2027年4月以降の更新に備えて、iOS 27 SDK以上・対象iOS 15以上を事前に検査する。


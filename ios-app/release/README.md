# 竪穴式生住居：初回テスト配布
対象ブランチ：ios/app-store-prep。アプリ表示名：竪穴式生住居。アプリとストア掲載の既定言語：日本語。Bundle ID：com.tateana.app。正式リリース候補は1.0.0。ビルド番号はCodemagicの未使用番号。既存登録があればBundle IDと使用済みビルド番号を先に確認する。

## ビルド前（未設定）
1. 内部TestFlightでは既存の公開会場を使用。起動時に直接会場を表示し、通常入室にコードは不要。公開Webの設定は変えない。iPhoneから入室し、2台で音声を確認。
2. 会場・サポート・プライバシーポリシーの公開URLはTestFlightワークフローに設定済み。Agora証明書やAPIキーはURLや公開リポジトリに入れない。
3. Apple DeveloperでBundle IDを登録し、App Store Connectでアプリレコードを作るときは、プライマリ言語を「日本語」にする。Codemagicに同じIDのApp Store配布用の証明書とプロファイルを登録し、App Store Connect接続名を `Codemagic` にする（既存の名前を使うならYAMLの接続名を合わせる）。
4. `APPLE_TEAM_ID` はCodemagicがインストールした `com.tateana.app` 専用のApp Storeプロファイルから取得する。`META_BUILD_NUMBER` は未設定ならCodemagicのプロジェクト全体のビルド番号を使う。以前に異なる番号設定でアップロード済みの場合は、`jomon_meta_testflight` でApple側の最大値より大きい未使用番号を指定する。会場・サポート・プライバシーの上書き変数は不要。
5. Codemagicの手動ビルドで ios/app-store-prep を選ぶ。先に **JOMON Meta iOS simulator checks (no submission)**。確認後に **JOMON Meta TestFlight (upload only)**。後者は署名済みIPAのアップロードだけを行う。自動ビルド、審査依頼、テスターの追加、App Store提出は設定していない。最初の内部グループは自動配布をオフにし、自分だけを入れる。

## TestFlight
App Store Connect → 対象アプリ → TestFlight → 対象ビルドで、必要な場合は輸出コンプライアンスに実装とSDKに即して回答。「テスト内容」に [TestFlight文言](TestFlight_ja.txt) を貼り、ビルドを内部グループに手動で追加。身内がApp Store Connectの内部メンバーでなければ外部グループを使い、初回はベータ審査後に招待する。内部テスト中はテスター募集用の公開リンクを作らない。外部テストや本審査の前に、公開会場での通報・ブロックなどの対策と実際の操作を確認する。

## 素材
- [アプリアイコン](../Resources/Assets.xcassets/AppIcon.appiconset/AppIcon.png) は1024×1024、背景込み・透過なし。iOSプロジェクトに組み込み済み。
- iPhone 6.9インチとiPad 13インチの掲載画像は素材ZIPに収録。テスト会場のローカル版を架空の参加者で撮影した下書き。内部テストに画像は不要。本番掲載前にネイティブ版で再撮影・照合する。
- [App Store掲載文言](AppStore_ja.txt) は1.0.0用。実機で確認後、App Store Connectで手動提出する。

[Codemagicのアップロード設定](https://docs.codemagic.io/yaml-publishing/app-store-connect/) ・ [Appleの内部テスター設定](https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers/) ・ [Appleの画像仕様](https://developer.apple.com/jp/help/app-store-connect/reference/app-information/screenshot-specifications/)

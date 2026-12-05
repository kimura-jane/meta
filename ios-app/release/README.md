# 竪穴式生住居：初回テスト配布
対象ブランチ：ios/app-store-prep。アプリ表示名：竪穴式生住居。アプリとストア掲載の既定言語：日本語。Bundle ID：com.tateana.app。初回は0.1.0 (1)の想定。既存登録があればBundle IDと使用済みビルド番号を先に確認する。

## ビルド前（未設定）
1. 招待制のテスト会場を公開Web会場と分離。配備方法とAgoraの設定は [iOS README](../README.md)。iPhoneから専用HTTPS URLに到達でき、招待なしでは入れず、2台で音声が通ることを確認。
2. サポートとプライバシーポリシーの公開URLを用意。連絡先は jomon@jomonkusama.com。既存のプライバシーポリシー案を実際の配備先・サービス設定と照合して公開。招待コード、Agora証明書やAPIキーはURLや公開リポジトリに入れない。
3. Apple DeveloperでBundle IDを登録し、App Store Connectでアプリレコードを作るときは、プライマリ言語を「日本語」にする。Codemagicに同じIDのApp Store配布用の証明書とプロファイルを登録し、App Store Connect接続名を jomon-meta-asc にする（既存の名前を使うならYAMLの接続名を合わせる）。
4. Codemagicの変数グループ jomon_meta_testflight に APPLE_TEAM_ID、META_ROOM_URL、META_PRIVACY_URL、META_SUPPORT_URL、META_BUILD_NUMBER を設定し、このアプリへのアクセスを許可。最初は未使用なら1。次回はApp Store Connectで処理中も含めて確認し、最大値より増やす。別のBundle IDを使うならYAML内の2か所を差し替える。
5. Codemagicの手動ビルドで ios/app-store-prep を選ぶ。先に **JOMON Meta iOS simulator checks (no submission)**。確認後に **JOMON Meta TestFlight (upload only)**。後者は署名済みIPAのアップロードだけを行う。自動ビルド、審査依頼、テスターの追加、App Store提出は設定していない。最初の内部グループは自動配布をオフにし、自分だけを入れる。

## TestFlight
App Store Connect → 対象アプリ → TestFlight → 対象ビルドで、必要な場合は輸出コンプライアンスに実装とSDKに即して回答。「テスト内容」に [TestFlight文言](TestFlight_ja.txt) を貼り、ビルドを内部グループに手動で追加。身内がApp Store Connectの内部メンバーでなければ外部グループを使い、初回はベータ審査後に招待する。会場招待コードは各人に別途渡す。一般公開リンクは作らない。

## 素材
- [アプリアイコン](../Resources/Assets.xcassets/AppIcon.appiconset/AppIcon.png) は1024×1024、背景込み・透過なし。iOSプロジェクトに組み込み済み。
- iPhone 6.9インチとiPad 13インチの掲載画像は素材ZIPに収録。テスト会場のローカル版を架空の参加者で撮影した下書き。内部テストに画像は不要。本番掲載前にネイティブ版で再撮影・照合する。
- [App Store掲載文言](AppStore_ja.txt) は将来用。今は提出しない。

[Codemagicのアップロード設定](https://docs.codemagic.io/yaml-publishing/app-store-connect/) ・ [Appleの内部テスター設定](https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers/) ・ [Appleの画像仕様](https://developer.apple.com/jp/help/app-store-connect/reference/app-information/screenshot-specifications/)

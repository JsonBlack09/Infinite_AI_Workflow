# インストールと初回チャット

## VS Code

1. VS Code1.99またはそれ以降では,**拡張機能** を開き,**Darklight** で [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) を見つける。 `Darklight.octoai-infinite` を探し、**インストール** を選択します。
2. 手動インストールの場合は、Windows, Linux or macOS のための **VSIX** を [リリース](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) からダウンロードし、対応する x64 または ARM64 アーキテクチャを選択してください。 **拡張機能 → … → VSIX からインストール...** を選択し、そのファイルを選択します。
3. 知っている信頼できるフォルダを開きます。 アクティビティバーのタコアイコンを選択し、コマンドパレットの **Infinite AI Workflow: チャットを開く** を実行します。
4. インターフェースは英語で始まります。 メッセージ入力欄の隣の地球儀を使うか、**☰ → Open Settings → General → Interface language** を使う。 エディタにマッチするには **Follow VS Code** を選択してください。 コマンドパレットは常にエディタ言語に従います。

## JetBrains

IDE バージョン 2026.1 以上では、**Settings → Plugins → Marketplace** を開き、[Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) を見つけ、**Install** を選択します。 2024.3 から手動でインストールするには、あなたのプラットフォームに対応した JetBrains プラグイン ZIP をダウンロードしてください。 無傷のアーカイブを **Settings → Plugins → ⚙ → Install Plugin from Disk…** に選択します。

要求された場合は再起動します。 信頼できるローカルプロジェクトを開き、**View → Tool Windows → Infinite AI Workflow → New chat** を選択します。 設定とライセンス管理のためのツールウィンドウアクションを使用します。

## 送信する前に

使用を確認して VS Codeで **Infinite AI Workflow: License** (`octoaiInfinite.license`) を実行する。 選択はローカルに保存される。 個人はプロジェクトを無料で利用できる。 組織は、自分の代わりに仕事をするために有料ライセンスを必要とする。 [プロジェクトの条件](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) または [ライセンスを申請して](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml) を参照。

1. **☰ → 設定を開く → 接続 → 接続を追加** と [モデルやエージェントを選ぶのです](connections.md) を開く。
2. **新しいチャット** または **保存してチャットを開始** を選択します。 初めてエージェントを実行するときは、 **読み取り専用** を選択してフォルダをチェックします。
3. 例えば、「オーダーレポートのためのフィールドを2つ提案」を問い、その後「CSVヘッダでこれらのフィールドを使う」を問い合わせ、同じ名前が返ってくるか確認します。 このテストは個人データやファイルアクセスを必要としない。
4. リストから会話を再開します。 接続名とモデルを確認してください 答えが欠けた場合は [トラブルシューティング](troubleshooting.md) を参照。

![例えば、VS Code で検証するタスク、チャット履歴、変更](../../../media/marketplace-workbench.png)

## アップグレード

アクティブな作業を先に終了します。 0.7.xからアップグレードするときは、旧バージョンの拡張機能を無効にし、データを保存し、すべてのVS Codeウィンドウを再起動します。 古いインストールを削除する前に履歴とアカウントを確認してください。 [設定エクスポート](transfer.md) はログインデータを除外します。

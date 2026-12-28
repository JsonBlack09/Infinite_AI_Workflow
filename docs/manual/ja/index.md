# ユーザガイド

**Infinite AI Workflow** はモデルと符号化エージェントをエディタに持ち込む。 1つのアカウントが限界に達すると,自動的に同じタスクを同じまたは別のプロバイダの次の利用可能なアカウントに移動する。 作業は同じタブで続行されます。

- [初めてのチャット](start.md) 拡張機能をインストールし、言語を設定し、 VS Code または JetBrains で最初の返事をチェックします。
- [接続](connections.md) ローカルモデル、クラウドサービス、ファイルアクセスのある符号化エージェントを選択します。
- [6 と 10 のアカウントを持つ2つのグループ](sharing.md) 次のタスクが誰に与えられるか、共有をどう制限するかを見る。
- [メッセージキュー](queue.md) 現在のタスクを明確にし,次のタスクをスケジュールする。
- [割当と統計](usage.md) 予測、タスク予算、トークンレポートを比較する。
- [タスクが停止したとき](troubleshooting.md) メッセージ、HTTP状態、チャット状態によって原因を見つける。

上部の言語メニューを使って同じ章を他の言語で開きます。 リストをフィルタリングする言語名またはコードを入力してください。

## クイックリンク

| ゴール | 章 |
| --- | --- |
| 順序と共有アカウントを設定します | [アカウントグループ](groups.md) |
| 次のエージェントが受け取ったものをチェック | [会話記憶](rotation.md) |
| 要求に応答、最小化、停止 | [質問と承認](questions.md) |
| ↑ と ↓ でプロンプトを呼び出す | [チャット履歴](history.md) |
| 設定を他のコンピュータに移動 | [輸出入](transfer.md) |

[コマンドと設定](reference.md) · [API カタログ](catalog.md) · [GitHub](https://github.com/JsonBlack09/Infinite_AI_Workflow) · [作者をサポート](https://web.tribute.tg/d/Xmp)

```{toctree}
:hidden:
:maxdepth: 1
:caption: 始める

start
connections
api
work
```

```{toctree}
:hidden:
:maxdepth: 1
:caption: 口座と限度額

rotation
groups
sharing
usage
```

```{toctree}
:hidden:
:maxdepth: 1
:caption: チャットで作業

queue
questions
autopilot
history
```

```{toctree}
:hidden:
:maxdepth: 1
:caption: 参照

transfer
troubleshooting
reference
catalog
```

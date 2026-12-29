# 安裝和第一次聊天

## VS Code

1. 在VS Code 1.99或更高版本中,打開 **擴充功能** 並通過 **Darklight** 找到 [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) 。 搜索 `Darklight.octoai-infinite` 並選擇 **安裝** 。
2. 對於手動安裝,請從 [發行頁](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) 下載 **VSIX** 版本,適用於 Windows 、 Linux 或 macOS 以及相應的 x64 或 ARM64 架構。 選擇 **擴充功能 → … → 從 VSIX 安裝** 並選擇該文件。
3. 打開您知道的受信任文件夾。 選擇活動欄中的章魚圖標或在命令選擇區中運行 **Infinite AI Workflow: 打開對話** 。
4. 界面開始以英語顯示。 使用訊息輸入框旁邊的地球或 **☰ → Open Settings → General → Interface language** 。 選擇 **Follow VS Code** 以匹配編輯器。 命令選擇區始終遵循編輯器語言。

## JetBrains

在 IDE 版本 2026.1 或更高版本中,打開 **Settings → Plugins → Marketplace** , 找到 [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) 並選擇 **Install** 。 要從2024.3手動安裝,請下載適用於您平臺的JetBrains插件ZIP。 在 **Settings → Plugins → ⚙ → Install Plugin from Disk…** 中選擇完整的存檔。

如果提示,請重新啓動。 打開一個可信的本地項目,並選擇 **View → Tool Windows → Infinite AI Workflow → New chat** 。 使用工具窗口操作進行設置和許可證管理。

## 您發送之前

確認您的使用。 在VS Code中運行 **Infinite AI Workflow: License** (`octoaiInfinite.license`) 。 選擇將存儲在本地。 個人可以免費使用該項目,包括商業客戶端工作。 組織需要付費許可證來代表他們工作。 請參閱 [項目條款](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) 或 [申請許可證](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml) 。

1. 打開 **☰ → 打開設定 → 連線 → 新增連線** 和 [選擇一個模特或代理](connections.md) 。
2. 選擇 **新建對話** 或 **儲存並開始聊天**。 對於您的第一次代理運行,選擇 **只讀** 並檢查文件夾。
3. 問“建議兩個字段用於訂單報告 ” 。 回答後問“在CSV標題中使用這些字段 ” 。 檢查是否返回相同的名稱。 此測試不需要私人數據或文件訪問。
4. 從列表中重新打開對話。 檢查兩個消息,連接名稱和模型。 如果沒有答案,請參閱 [故障排除](troubleshooting.md) 。

![示例任務,聊天曆史記錄和更改審查在VS Code](../../../media/marketplace-workbench.png)

## 升級

先完成活動工作。 從 0.7 . x 升級時,禁用舊擴展,保留其數據並重新啓動所有 VS Code 窗口。 在刪除舊安裝之前,驗證歷史記錄和帳戶。 [設置導出](transfer.md) 排除登錄數據。

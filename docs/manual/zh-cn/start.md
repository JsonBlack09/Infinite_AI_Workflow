# 安装和第一次聊天

## VS Code

1. 在VS Code 1.99或更高版本中,打开 **扩展** 并通过 **Darklight** 找到 [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) 。 搜索 `Darklight.octoai-infinite` 并选择 **安装** 。
2. 对于手动安装,请从 [发布页](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) 下载 **VSIX** 版本,适用于 Windows 、 Linux 或 macOS 以及相应的 x64 或 ARM64 架构。 选择 **扩展 → … → 从 VSIX 安装** 并选择该文件。
3. 打开您知道的受信任文件夹。 选择活动栏中的章鱼图标或在命令面板中运行 **Infinite AI Workflow: 打开对话** 。
4. 界面开始以英语显示。 使用消息输入框旁边的地球或 **☰ → Open Settings → General → Interface language** 。 选择 **Follow VS Code** 以匹配编辑器。 命令面板始终遵循编辑器语言。

## JetBrains

在 IDE 版本 2026.1 或更高版本中,打开 **Settings → Plugins → Marketplace** , 找到 [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) 并选择 **Install** 。 要从2024.3手动安装,请下载适用于您平台的JetBrains插件ZIP。 在 **Settings → Plugins → ⚙ → Install Plugin from Disk…** 中选择完整的存档。

如果提示,请重新启动。 打开一个可信的本地项目,并选择 **View → Tool Windows → Infinite AI Workflow → New chat** 。 使用工具窗口操作进行设置和许可证管理。

## 您发送之前

确认您的使用。 在VS Code中运行 **Infinite AI Workflow: License** (`octoaiInfinite.license`) 。 选择将存储在本地。 个人可以免费使用该项目,包括商业客户端工作。 组织需要付费许可证来代表他们工作。 请参阅 [项目条款](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) 或 [申请许可证](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml) 。

1. 打开 **☰ → 打开设置 → 连接 → 添加连接** 和 [选择一个模特或代理](connections.md) 。
2. 选择 **新建对话** 或 **保存并开始聊天**。 对于您的第一次代理运行,选择 **只读** 并检查文件夹。
3. 问“建议两个字段用于订单报告 ” 。 回答后问“在CSV标题中使用这些字段 ” 。 检查是否返回相同的名称。 此测试不需要私人数据或文件访问。
4. 从列表中重新打开对话。 检查两个消息,连接名称和模型。 如果没有答案,请参阅 [故障排除](troubleshooting.md) 。

![示例任务,聊天历史记录和更改审查在VS Code](../../../media/marketplace-workbench.png)

## 升级

先完成活动工作。 从 0.7 . x 升级时,禁用旧扩展,保留其数据并重新启动所有 VS Code 窗口。 在删除旧安装之前,验证历史记录和帐户。 [设置导出](transfer.md) 排除登录数据。

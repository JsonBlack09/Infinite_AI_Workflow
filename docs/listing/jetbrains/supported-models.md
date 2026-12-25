## Choose a connection for your task

Use **Settings → Accounts** for automatic switching and **Settings → Providers** for individual text chats. The models you see depend on the provider, your account and the installed tools.

### Edit code and run tests

Open a trusted local project. Sign in to a supported coding agent or, in version 0.9.18 and later, add a **Model API** profile under **Settings → Accounts**. Choose a model in the chat and check the permission mode.

API profiles start in text mode. To let a model with tool support read files, make edits and run commands, enable **Agent · Project files** for that account. The provider receives file contents and command output. Review the [privacy policy](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/jetbrains/PRIVACY.md) before granting access.

For automatic rotation, connect at least two accounts in **Settings → Accounts**. Enable **Auto-switch accounts** to continue the same task when an account reaches its limit.

### Ask a question with a local model

Start a server such as **Ollama** or **LM Studio** and load a model. Choose **Local models**. Discovery checks ports 11434 and 1234 on this machine. For another address, choose **Other local server**. Check whether your server forwards requests before sharing private code.

### Use an API for a text chat

In **Settings → Providers**, choose a preset under **API** or select **Custom API**. Check the endpoint, then enter the key and model ID. The supported protocols are OpenAI Chat Completions, OpenAI Responses and Anthropic Messages.

These connections receive the conversation you send. They have no file or shell tools and stay outside automatic account rotation. API charges may be separate from a chat subscription.

Models exposed only through the VS Code language model API are unavailable in JetBrains IDEs. See the [JetBrains setup guide](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/jetbrains/README.md) for runtime requirements.

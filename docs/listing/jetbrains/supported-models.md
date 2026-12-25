## Choose a connection for your task

Open **Settings → Connections → Add connection** to add an installed agent, cloud provider, local model or custom API. The models you see depend on the provider, your account and the installed tools.

### Edit code and run tests

Open a trusted local project. Sign in to a supported coding agent or add an API connection. Choose a model in the chat and check the permission mode.

API profiles start in text mode. In **… → Permissions**, choose automatic rotation, project files and commands independently. Each API command requires confirmation. The provider receives file contents and command output. Review the [privacy policy](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/jetbrains/PRIVACY.md) before granting access.

For automatic rotation, connect at least two accounts in **Settings → Connections**. Enable **Auto-switch accounts** to continue the same task when an account reaches its limit.

### Ask a question with a local model

Start a server such as **Ollama** or **LM Studio** and load a model. Choose **Local model**. Discovery checks ports 11434 and 1234 on this machine. For another address, choose **Other local server**. Check whether your server forwards requests before sharing private code.

### Use an API for a text chat

In **Connections → Add connection**, choose a preset under **Cloud provider** or select **Custom API**. Check the endpoint, then enter the key and model ID. The supported protocols are OpenAI Chat Completions, OpenAI Responses and Anthropic Messages.

These connections receive the conversation you send. They have no file or shell tools and stay outside automatic account rotation. API charges may be separate from a chat subscription.

Models exposed only through the VS Code language model API are unavailable in JetBrains IDEs. See the [JetBrains setup guide](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/jetbrains/README.md) for runtime requirements.

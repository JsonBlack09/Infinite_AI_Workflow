## Choose a connection for your task

Open the plugin's **Settings → Providers**. The models you see depend on the provider, your account and the installed tools.

### Edit code and run tests

Install **Codex CLI** or **Claude Code**, sign in and open a trusted local project. Choose a model in the chat and adjust reasoning effort if the model offers it. Check the permission mode before allowing file changes or commands.

These two agents support automatic account rotation. Connect at least two eligible accounts and enable **Auto-switch accounts** to continue the same task when an account reaches its limit.

### Ask a question with a local model

Start a server such as **Ollama** or **LM Studio** and load a model. Choose **Local models**. Discovery checks ports 11434 and 1234 on this machine. For another address, choose **Other local server**. Check whether your server forwards requests before sharing private code.

### Use an API

Choose a preset under **API** or select **Custom API**. Check the endpoint, then enter the key and model ID. The supported protocols are OpenAI Chat Completions, OpenAI Responses and Anthropic Messages.

Text chats receive the conversation you send. They have no file or shell tools and do not rotate subscription accounts. API charges may be separate from a chat subscription.

Models exposed only through the VS Code language model API are unavailable in JetBrains IDEs. See the [JetBrains setup guide](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/jetbrains/README.md) for runtime requirements.

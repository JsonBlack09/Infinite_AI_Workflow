# Instalação e primeiro chat

## VS Code

1. Em VS Code 1.99 ou posterior, abra **Extensões** e encontre [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) por **Darklight**. Procure `Darklight.octoai-infinite` e escolha **Instalar**.
2. Para instalação manual, baixe o **VSIX** de [Liberações](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) para Windows, Linux ou macOS e a arquitetura x64 ou ARM64 correspondente. Escolha **Extensões → … → Instalar a partir do VSIX...** e selecione esse arquivo.
3. Abra uma pasta confiável que você conhece. Selecione o ícone de polvo na barra de atividades ou execute **Infinite AI Workflow: Abrir o chat** na paleta de comandos.
4. A interface começa em inglês. Use o globo ao lado do compositor ou **☰ → Abrir configurações → Geral → Idioma da interface**. Escolha **Usar o idioma do VS Code** para combinar com o editor. A Paleta de Comandos sempre segue o idioma do editor.

## JetBrains

Em uma versão do IDE 2026.1 ou posterior, abra **Configurações → Plugins → Marketplace**, encontre [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) e escolha **Instalar**. Para instalação manual a partir de 2024.3, baixe o plugin JetBrains ZIP para sua plataforma. Selecione o arquivo intacto em **Configurações → Plugins → ⚙ → Instalar Plugin a partir de Disco...**.

Reinicie se solicitado. Abra um projeto local confiável e escolha **Vista → Ferramenta de ferramenta Windows → Infinite AI Workflow → Nova conversa**. Use as ações da janela da ferramenta para configurações e gerenciamento de licenças.

## Antes de enviar

Confirme o uso. Em VS Code execute **Infinite AI Workflow: Licença de uso**. A escolha é armazenada localmente. Indivíduos podem usar o projeto gratuitamente, incluindo trabalhos comerciais de clientes. As organizações precisam de uma licença paga para trabalhar em seu nome. Veja o [termos do projeto](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) ou [solicitar uma licença](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml).

1. Abra **☰ → Abrir configurações → Conexões → Adicionar conexão** e [escolher um modelo ou agente](connections.md).
2. Escolha **Nova conversa** ou **Salvar e iniciar o chat**. Para a sua primeira execução do agente selecione **Somente leitura** e verifique a pasta.
3. Pergunte “Sugira dois campos para um relatório de pedidos”. Após a resposta, pergunte “Use esses campos em um cabeçalho CSV”. Verifique se os mesmos nomes são retornados. Este teste não precisa de dados privados ou acesso a arquivos.
4. Reabra a conversa na lista. Verifique as duas mensagens, nome da conexão e modelo. Se a resposta estiver faltando, consulte [resolução de problemas](troubleshooting.md).

![Exemplo de tarefa, histórico de chat e alterações para revisão em VS Code](../../../media/marketplace-workbench.png)

## Atualizações

Termine o trabalho ativo primeiro. Ao atualizar do 0.7.x, desabilite a extensão antiga, mantenha seus dados e reinicie todas as janelas do VS Code. Verifique o histórico e as contas antes de remover a instalação antiga. [Exportação de configurações](transfer.md) exclui dados de login.

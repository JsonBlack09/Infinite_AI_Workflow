# Histórico e contexto do chat

## Encontrar uma conversa

Pesquise **Gerenciador de sessão** por título ou solicitação. **Chats ativos** mostra tarefas em andamento e pendentes. **Projetos** encontra mensagens não enviadas. Os títulos vêm da primeira solicitação significativa localmente. **Mudar o nome** muda toda a cadeia. **Regenerar título** reconstrui o nome sem cota de modelo. Use pastas para organizar chats e [grupos de contas](groups.md) para escolher quem trabalha neles.

**Local** mostra as tarefas dos agentes instalados e os chats do servidor local. **Nuvem** mostra APIs externas, VS Code modelos e histórico disponível Claude Code. Alternar listas não carrega arquivos de projeto. Com uma extensão Claude Code compatível, atualize seu histórico de nuvem para acesso somente leitura. Ele permanece na memória até que a janela seja fechada.

## Reutilizar um prompt

Clique na caixa de mensagem de um agente ou modelo chat.

1. Pressione **↑** para lembrar o último prompt enviado. Pressione novamente para voltar mais para trás.
2. Pressione **↓** para avançar. Mais um clique após o prompt mais recente restaura o rascunho e a posição do cursor.
3. Para enviar um prompt novamente, edite-o se necessário e pressione **Enter**. As setas nunca enviam uma mensagem. O original permanece na conversa.

Em uma mensagem multilinha, **↑** lembra um prompt na primeira linha e **↓** avança na última linha. Isso inclui linhas que se encaixam na janela. Em outros lugares, as setas movem o cursor.

Cada bate-papo tem seu próprio histórico. Os prompts salvos permanecem disponíveis após uma reinicialização, incluindo aqueles de partes anteriores da mesma tarefa. Recall traz de volta apenas o texto. Anexar quaisquer arquivos que você precisa novamente. Os rascunhos não enviados ficam na memória enquanto a guia estiver aberta.

## Revisitar uma parte anterior

![Exemplo mostrando a parte quatro acima de três chats anteriores](../../../media/marketplace-chat-tree.png)

Depois de três switches, a parte quatro está no topo. Os três chats anteriores aparecem abaixo, o mais recente primeiro. A pesquisa encontra partes recolhidas. Selecione **Abrir o chat atual** na parte inferior de uma parte anterior para retornar. Compare seus [estatísticas](usage.md).

Em respostas longas, clique na solicitação fixada no topo para lê-la na íntegra. As setas à direita movem-se entre as solicitações. O contador abre uma lista com busca a partir de dez solicitações carregadas. Copie um bloco de código ou tabela por conta própria, ou use **Copiar texto** abaixo da resposta para toda a mensagem Markdown.

## Novo chat com contexto

Selecione **⋯ → Novo chat com contexto** na linha desejada. Você pode escolher uma parte anterior sem abri-la.

![Menu de linha de bate-papo em VS Code](../../product/vscode-chat-context.png)

Revise o contexto da conversa na nova guia e a cópia do rascunho de texto de um chat aberto. Remova detalhes indesejados, verifique pastas, permissões e contas e adicione anexos novamente. O modelo recebe o texto quando você o envia. O chat separado começa sem a fila original e árvores de trabalho. Copie rascunhos importantes antes de recarregar a janela.

O rascunho preserva os oradores e a ordem das mensagens. Se você vir “a segunda opção”, verifique se a resposta anterior inclui a lista de opções. Para uma longa discussão, veja o [resumo e trocas recentes](rotation.md).

## Excluir uma peça ou uma corrente

[Exportar a conversa](transfer.md) e salve edições úteis da árvore de trabalho primeiro. No chat atual, **⋯ → Excluir** mostra a contagem de peças. A exclusão de todas as partes inclui chats recolhidos. Excluir uma linha anterior afeta apenas essa parte. Verifique a contagem antes de confirmar.

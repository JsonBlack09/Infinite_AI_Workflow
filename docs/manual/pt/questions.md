# Perguntas e aprovações

Uma pergunta esclarece suas instruções. Uma aprovação concede acesso a uma ação específica. Verifique a operação, pasta de trabalho e arquivos antes de conceder acesso.

## Responder a uma pergunta

Em chats locais Codex e Claude Code o formulário aparece acima do campo de mensagem. Uma pergunta aberta adiciona **?** ao lado do chat e mantém-no em **Chats ativos**. Responda a perguntas de texto comuns no chat.

## Mover-se entre perguntas

O formulário mostra uma pergunta de cada vez.

![Pergunta 1 ou 2 com botões de navegação, recolhimento e paragem](../../product/vscode-question-first-0933.png)

1. **1/2** significa perguntar um de dois. Use a seta para a direita para ler a próxima pergunta sem responder. Volte com a seta para a esquerda.
2. Selecionar uma opção avança para a próxima pergunta sem resposta. Para múltiplas escolhas ou texto personalizado, use **Avançar**. Enter em um campo de texto ativa o botão atual. Shift+Enter insere uma linha.
3. Retorne a qualquer pergunta obrigatória ignorada, verifique suas respostas e envie o formulário.
4. Use **×** ou Esc dentro do formulário para parar a tarefa. Seu rascunho principal de chat permanece no lugar.

![Pergunta 2 ou 2 pede o nome do arquivo e inclui o botão de envio](../../product/vscode-question-second-0933.png)

## Recolher uma solicitação

Selecione a seta para cima ao lado de **×**. Uma única linha mostra **Esperando por resposta** ou **Aguardando aprovação**. Você pode ler o chat enquanto o agente aguarda. Selecione a seta para baixo para retornar à mesma página com o texto e as seleções intactos.

![Pergunta de nome de arquivo recolhida na página 2 de 2](../../product/vscode-question-folded-0933.png)

Você também pode recolher solicitações de aprovação, formulários MCP e prompts de agente ACP. O botão **×** ainda interrompe a tarefa quando a solicitação é recolhida.

**Enviar** responde a solicitação atual. Fechar o formulário interrompe toda a tarefa nesse chat, incluindo outras solicitações pendentes. A fila espera por você para retomá-la. Outros chats continuam independentemente. Compilações anteriores podem continuar funcionando depois que você fecha uma pergunta.

Quando solicitado a executar um comando, alterar um arquivo ou usar uma ferramenta, **Negar** recusa essa ação. A cruz **Pare de correr** interrompe toda a tarefa. As alterações já feitas permanecem no disco.

## Respostas no chat

![As duas respostas mostram o formato CSV e o nome do arquivo escolhido](../../product/vscode-question-answers.png)

Enviar um formulário deixa uma mensagem no chat. Cada pergunta mostra as opções selecionadas ou o texto digitado. Expanda uma pergunta com uma seta para rever suas opções e descrições originais. Você pode copiar as respostas.

Reabrir o chat também mostra as respostas salvas por versões anteriores. Se uma versão anterior truncou uma resposta longa, apenas a parte salva está disponível. Campos privados e rascunhos não enviados ficam fora desta mensagem. Respostas a perguntas anexadas a uma mensagem ainda aparecem como mensagens de bate-papo comuns.

## Aplicativos e formulários MCP

Verifique a conta selecionada e o acesso solicitado quando Codex oferecer uma conexão de aplicativo. Para um formulário MCP, inspecione o nome e os campos do servidor. **Enviar** envia suas respostas. **Negar** recusa o pedido. Fechar um formulário MCP ou a última guia de bate-papo com esse formulário interrompe a tarefa. Mantenha segredos fora da forma. Verifique o destino antes de seguir um link.

ACP formulários com escolhas fixas ou vários campos exigem sua entrada. As respostas automáticas podem preencher um campo de texto livre. Se um formulário desaparecer antes de você responder, marque [Configurações do piloto automático](autopilot.md).

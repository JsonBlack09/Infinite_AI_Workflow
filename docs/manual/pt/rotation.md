# Rotação e continuidade de tarefas

Quando uma conta atinge seu limite, a extensão escolhe automaticamente a próxima conta disponível do mesmo ou de outro provedor e continua a mesma tarefa na mesma guia. Isso requer que a rotação seja ativada e um destino elegível.

## Ativar a troca automática

1. Abra o **Configurações → Conexões**. Faça login em pelo menos duas contas qualificadas. Para perfis API ative **Rotação automática** e conceda as ferramentas necessárias para a tarefa.
2. Abra **Configurações → Grupos** e [adicionar as contas a um grupo](groups.md). Em **Rotação**, escolha uma estratégia e decida o que acontece no limite. Salve o grupo.
3. No seletor de contas, clique no nome do grupo para usar seus membros primeiro. Use o ícone ao lado do nome para alterar a estratégia. **Desativado** desativa a comutação.
4. Verifique o [orçamento](usage.md). Um token target permite a troca. Um orçamento percentual semanal fixa a tarefa a uma conta.

## Compare as estratégias

A primeira conta está no seu limite. O segundo tem 40% quota semanal restante e o terceiro tem 75%. Ambos estão ociosos e suportam a tarefa.

| Estratégia | Próxima conta |
| --- | --- |
| **Em ordem de lista** | A segunda conta. A seleção é quebrada no final da lista |
| **Maior quota semanal restante** | A terceira conta. Esse é o padrão para novos chats. Os laços seguem a ordem da lista |

Contas sem leituras semanais ficam atrás das contas medidas. Sem leituras, a ordem da lista se aplica. Acompanhamentos e mudanças de estratégia mantêm a conta corrente. Selecione **Auto** novamente para escolher novamente. Com a troca desativada, **Auto** começa com a primeira conta disponível e permanece lá.

## Quando a última resposta esgotou a quota

Envie o acompanhamento no mesmo chat. Uma conta elegível assume o controle. Caso contrário, **Esperando por quota** aparece ao lado da mensagem pendente. Evite enviá-lo duas vezes. Com a retomada automática ativada, o serviço aguarda a redefinição conhecida mais antiga. Sem tempo de redefinição, o intervalo de repetição padrão é de dez minutos. Em VS Code marque `octoaiInfinite.autoResumeOnLimitReset`.

Expanda **No limite** para tempos de reset. Se a quota estiver disponível, verifique [ferramenta de acesso](api.md) e [Contas ocupadas](queue.md). As cotas e taxas do provedor ainda se aplicam.

## O que o próximo agente recebe

Se o trabalho nunca começou, a solicitação completa pode ser re-tentada. Ao retomar o trabalho autorizado, o agente é solicitado a verificar o resultado de uma ação interrompida antes de tentar novamente. A pasta de trabalho e as edições salvas permanecem no lugar. O trabalho em fila aguarda a tarefa atual.

A próxima conta pode receber suas mensagens recentes, respostas, decisões, caminhos de arquivo, código e resultados de verificação. O serviço exclui logs brutos de terminal e campos de formulário marcados como secretos.

**Antes de habilitar a rotação**, certifique-se de que cada provedor potencial possa receber essa informação. O destinatário pode obter toda a conversa, incluindo código e dados colados em mensagens comuns. Para rever o contexto antes de enviar, use [Novo chat com contexto](history.md).

## Como funciona a memória de conversação

As alterações de conta preservam as discussões antes de atribuir qualquer trabalho. Por exemplo, o assistente sugere dois métodos de agrupamento. Você responde “o segundo” e pergunta por quê. Ambas as opções, sua resposta e a pergunta viajam juntas. O assistente é solicitado a responder a pergunta. Agir sobre uma proposta requer o seu acordo.

- **Trocas recentes.** A extensão lê mensagens públicas em ordem ao longo do ramo selecionado, incluindo respostas de assistente e respostas públicas para formulários. Uma conversa curta viaja na íntegra. Uma pausa anterior pode aparecer em seu lugar original antes de um pedido posterior para retomar.
- **História** Após uma resposta em uma longa conversa, a mesma conexão pode resumir alternativas, razões, decisões e correções. Essa solicitação separada em segundo plano consome tokens. A extensão armazena o resumo e sua última mensagem coberta localmente. A próxima atualização usa esse resumo e trocas subsequentes.
- **Estado de trabalho.** Quando as ferramentas são executadas, as chamadas recentes incluem seus nomes e se elas foram bem sucedidas, falharam ou tiveram um resultado desconhecido. Alterações de arquivo e etapas incompletas aparecem separadamente. Uma discussão sem ações não tem seção de trabalho.

**O que acontece em um switch**

Uma pergunta continua sendo uma pergunta. Um breve “faça isso” segue a proposta a que se refere. Perguntas de formulário público mantêm suas opções em ordem. A extensão espera que você responda a um formulário aberto. Se um limite chegar após uma resposta final confirmada, o serviço aguarda a próxima mensagem. Trabalho pausado permanece pausado. Use o botão de parada para interromper o trabalho de forma confiável. O modelo interpreta instruções de forma livre.

Se um limite interromper o trabalho, o agente seguinte recebe informações sobre operações anteriores. Verifique um resultado incerto antes de repetir a operação. Mensagens históricas e resumos por si só não autorizam ações.

**Quanto cabe**

O serviço estima o tamanho do texto e permite até 60% da janela de contexto do destinatário para o histórico e a solicitação. Isso deixa espaço para instruções, ferramentas e a resposta. Você pode especificar a janela para um [personalizado API](api.md). As janelas desconhecidas são padrão para uma estimativa de tokens 8,192 para API e modelos locais ou 32,768 para outras conexões. Alterar o modelo depois de abrir um rascunho pode encurtar o texto mais antigo novamente. O pedido no final permanece intacto.

Em um limite repentino, o serviço usa o resumo salvo e tantas trocas subsequentes quanto for possível. Sem um resumo, favorece trocas recentes. Uma mensagem muito longa pode ser encurtada até o final. Revise detalhes importantes no [novo chat rascunho](history.md). Abri-lo não chama o modelo.

O serviço solicita um resumo entre respostas em uma sessão de host local. Com um orçamento de token, ele verifica o limite restante e registra o uso relatado pelo provedor. Limites percentuais semanais, limites monetários e tempos de execução isolados desabilitam essa solicitação em segundo plano. O serviço não troca contas para preparar um resumo.

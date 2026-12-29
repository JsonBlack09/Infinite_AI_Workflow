# Fila de mensagens

**Fila** abaixo do campo de mensagem controla a entrega em um chat. Ele começa. Sua escolha sobrevive a reinicializações e alterações de conta.

| Estado | Enter ou Enviar | Alt+Enter |
| --- | --- | --- |
| Bate-papo ocioso, lista vazia | Comece agora mesmo | Comece agora mesmo |
| Trabalhando, Desligado | Esclarecer a tarefa atual | Colocar em fila a próxima tarefa |
| Trabalhando, Fila em | Colocar em fila a próxima tarefa | Esclarecer a tarefa atual |
| Bate-papo ocioso, lista pausada | Adicione se a fila estiver ativada, caso contrário, comece agora | Reverter essa ação uma vez |

**Shift+Enter** adiciona uma linha. Desativar a Fila altera a forma como as novas mensagens são enviadas e mantém a lista existente.

## Agendar tarefas em ordem

Enquanto o agente grava uma exportação, ative a fila. Envie “Teste CSV campos contendo vírgulas”, depois “Atualizar o exemplo no guia”. Ambos aparecem acima do campo de mensagem. Use **Alt+Enter** para um esclarecimento imediato, como “Manter os nomes das colunas atuais”.

- Reordenar, editar, enviar ou excluir itens na lista. **Desfazer** está disponível por dez segundos após a última exclusão.
- Editar uma linha mantém a entrega automática. **Salvar** ou Enter preserva anexos com o texto revisado. **Cancelar** ou Esc mantém o original. Se você fechou a guia durante a edição, marque **Reabrir a edição** e **Cancelar edição**.
- **Pausa** segura a lista e **Retomar** a libera. **Parar** também interrompe a corrida e o Piloto Automático. **Continuar tarefa** retoma a tarefa atual. **Comece na próxima** inicia a primeira tarefa pendente se nada a bloquear.
- Se o agente não puder fazer uma atualização imediata, escolha **Fila** ou **Parar e enviar**. Para **Entrega não confirmada**, verifique se o agente recebeu a mensagem antes de reenviá-la. Não há re-tentativa automática.

## Por que uma mensagem ainda está esperando

A próxima tarefa aguarda o término da atual. Verifique perguntas abertas, permissões, continuação automática, orçamento e pausas. Após uma troca de conta, a tarefa atual é retomada primeiro. Revise **Mensagens recuperadas** após uma atualização antes de escolher **Comece na próxima**.

Se você alterar grupos ou selecionar uma conta diferente durante uma execução, uma tentativa de adicionar uma mensagem à fila antiga a deixará no campo de mensagem. Aguarde a tarefa terminar e envie com a nova escolha ou volte e coloque a mensagem em fila.

| O que você vê | O que está esperando |
| --- | --- |
| Mensagem acima do campo de mensagem | A próxima solicitação neste chat |
| **Esperando por uma conta ociosa** | Nenhuma conta atribuída ainda. Verificar se várias tarefas são permitidas |
| **Em fila na conta** e um nome | Atribuída a uma conta cujo grupo tem a execução paralela desativada |
| **Esperando por quota** | Precisa de uma conta disponível ou de uma redefinição de quota |

[Configurações avançadas de grupo](groups.md) controle o trabalho simultâneo de diferentes bate-papos. Para tarefas dependentes, mantenha as solicitações em um chat e verifique sua ordem na lista.

# Grupos de contas

Um grupo de conta determina quem pode executar uma tarefa. Uma pasta de chat organiza conversas. Você pode atribuir um grupo a uma pasta. Veja [dois grupos com contas 6 e 10](sharing.md) para um exemplo completo.

## Criar e selecionar um grupo

1. Abra o **Configurações → Conexões**. Ative as contas, termine o login e permita [Rotação automática](api.md) nos perfis participantes API.
2. Selecione **Configurações → Grupos → Novo grupo de pessoas**. Escolha um nome exclusivo até 60 caracteres. Os nomes são insensitivos a maiúsculas e minúsculas.
3. Adicione membros na guia **Contas**. Cada conta pertence a no máximo um grupo. Use **…** em um membro para reorganizá-lo ou movê-lo entre grupos.
4. Em **Rotação**, defina a estratégia e a ação a ser tomada no limite. Escolha **Salvar o grupo**.
5. Clique no **nome do grupo** no seletor de conta para selecioná-la para sua próxima solicitação. O ícone à esquerda muda a estratégia do grupo. Verifique o nome antes de enviar. Você também pode atribuir um grupo ao criar ou renomear uma pasta de bate-papo. **Nenhuma restrição de grupo** remove essa atribuição.

![A guia Contas mostra seis membros e um menu em cada linha](../../product/vscode-groups-members-0928.png)

## Escolha outro grupo no limite

![O grupo de desenvolvimento usa a ordem de lista e pode mudar para o grupo de tradução](../../product/vscode-groups-simple-0928.png)

A captura de tela mostra um destino específico. Para permitir todos os grupos de compartilhamento, selecione a última opção em cada grupo.

## Como um membro é escolhido

Contas que podem começar agora têm prioridade. Dessas, o serviço prefere o menos ocupado. A estratégia quebra laços.

| Estratégia | Resultado |
| --- | --- |
| **Maior quota semanal restante** | O maior percentual semanal restante ganha. Leituras iguais seguem a ordem da lista |
| **Em ordem de lista** | Segue a ordem dos membros do grupo |
| **Desativado** | Desativa a comutação automática. O grupo também deixa de oferecer candidatos a outros grupos |

Em um novo chat, **Auto** pode escolher entre provedores elegíveis. Uma seleção de modelo pode restringir o provedor. O ícone ao lado de **Não agrupado** também controla **Auto**. Selecione um grupo explicitamente para começar com seus membros.

## Leitura das contagens do grupo

![Exemplo de previsão de quota em 0.9.31 com quatro tarefas em duas contas](../../product/vscode-account-tasks-0931.png)

**2/6** significa que dois dos seis membros do grupo estão disponíveis. O **2** ao lado do ícone de pessoas roxo significa que ambos estão ocupados. Na tabela, E mostra **▶ 3** e F mostra **▶ 1** para um total de quatro tarefas.

- **Disponível** conta membros do grupo conectado elegíveis para rotação sem limite atual, incluindo membros ocupados. Contas emprestadas de outros grupos são excluídas.
- O **pessoas ícone** conta cada conta ocupada uma vez.
- Um **azul ▶** mostra a contagem de tarefas para uma conta, incluindo tarefas aguardando aprovação. O ícone e a contagem desaparecem quando a conta está ociosa.
- **Livre** conta membros disponíveis sem tarefa ativa.

Nomes longos terminam em reticências. Passe o mouse sobre o grupo para ver seu nome completo, cotas, tempos de redefinição e chats ativos. Quando todos estiverem ocupados, [Configurações avançadas](#configurações-avançadas) determine quando a próxima tarefa pode começar.

## Classificação e movimentação de contas

Abra o seletor de contas e **passe o mouse sobre o nome do grupo**. Clicar no nome seleciona o grupo para o chat. Com o teclado, foque o grupo e pressione **Tab** para chegar aos cabeçalhos das colunas.

A tabela é aberta à direita da lista de grupos ou à esquerda em um layout da direita para a esquerda. Painéis estreitos mantêm a tabela acima ou abaixo do menu. Mova-se entre nomes para comparar grupos. Para classificar ou mover uma conta, mova-se diretamente para a tabela. Você pode cruzar outros nomes de grupos no caminho.

![Exemplo de previsão de quota em 0.9.32 com a tabela de contas à direita da lista de grupos](../../product/vscode-group-side-0932.png)

- **Redefinir** lista a redefinição mais antiga conhecida em primeiro lugar. Uma conta que atingiu dois limites pode ter que esperar por ambos. O dia da semana aparece antes da hora local. Passe o mouse sobre a hora para ver a data completa.
- Clique em **Conta**, **Plano**, **5h**, **Semana** ou **Redefinir**. Clique novamente para inverter a classificação. Valores ausentes aparecem como traços e ficam no final.
- A classificação afeta apenas a exibição. Altere a ordem de rotação em **Configurações → Grupos → Contas**.

Clique no **pasta à esquerda do ícone do provedor** para ver o endereço completo e contagens de disponibilidade para outros grupos. Selecione um destino, **Não agrupado** ou **Criar grupo...**. A alteração é salva imediatamente e a conta se junta ao final da lista de destino. Uma tarefa em execução continua e o chat mantém o grupo selecionado.

A mesa permanece aberta para mais movimentos. Enquanto o seletor estiver aberto, **Desfazer** restaura a última conta movida para sua posição original. Pressione **Esc** para fechar a lista de destino, depois a tabela e depois o seletor.

![Exemplo de mover uma conta para outro grupo](../../product/vscode-group-move-0929.png)

Nesta previsão de exemplo, as conexões de demonstração relatam apenas os tempos de redefinição. O plano e as porcentagens de quota são desconhecidos. Após a movimentação, o botão Desfazer aparece ao lado do endereço.

![Desfazer restaura a posição anterior](../../product/vscode-group-undo-0929.png)

## Quando o grupo atinge seus limites

Com a troca ativada, a ação escolhida se aplica quando todos os membros elegíveis atingirem um limite. Um grupo vazio, um erro de entrada ou todos os membros ocupados sozinhos não acionarão uma alternância.

| Ação | Onde o serviço olha |
| --- | --- |
| **Aguarde para reiniciar** | O grupo original após uma redefinição |
| **Usar uma conta não agrupada** | Uma conta selecionada ou a escolha da estratégia Ungrouped |
| **Usar outro grupo** | Um grupo específico ou todos os grupos que permitem o compartilhamento |
| **Use qualquer conta disponível** | Compartilhamento de grupos e contas não agrupadas |

Cada fonte oferece um candidato usando sua própria estratégia. Se vários candidatos se qualificarem, o grupo original os compara por carga e sua própria estratégia. Se você nomeou uma única fonte, a pesquisa permanece dentro dessa escolha, mesmo quando ela não estiver disponível. Revise [o que pode ir para outro provedor](rotation.md) antes de ativar o compartilhamento.

## Configurações avançadas

Novos grupos começam com **Configurações avançadas** desligado. Compartilhamento, várias tarefas e execução paralela são permitidas. O trabalho próprio do grupo não tem prioridade. Os grupos salvos antes da existência dessa opção mantêm suas restrições com as configurações avançadas ativadas. Ao desligá-lo, aplicam-se as regras comuns. Ativá-lo novamente restaura suas escolhas salvas.

![O grupo de tradução permite compartilhamento e tarefas paralelas e prioriza seus próprios pedidos](../../product/vscode-groups-advanced-0928.png)

Verifique o grupo **que possui a conta**. Desmarque **Permitir que outros grupos usem as contas desse grupo** para parar de oferecer membros a outros grupos. Com o compartilhamento habilitado, **Priorizar as tarefas deste grupo** dá prioridade ao trabalho pendente do proprietário. As tarefas em execução continuam.

| Permitir várias tarefas em uma conta | Permitir que tarefas sejam executadas em paralelo | Quando todos os membros elegíveis estiverem ocupados |
| --- | --- | --- |
| Desligado | Escondido | Espere por uma conta gratuita sem atribuir uma |
| On | Desligado | Colocar em fila uma conta específica até que ela fique livre |
| On | On | Iniciar outra tarefa se a quota e a capacidade de serviço permitirem |

Chats paralelos podem editar os mesmos arquivos. Use pastas de trabalho separadas ou execute alterações relacionadas em sequência. O [fila de mensagens](queue.md) controla solicitações dentro de um chat.

## Editar ou excluir

Desvincule conversas e pastas antes de excluir um grupo. A confirmação da exclusão deixa edições não salvas em outros grupos no formulário. A remoção de uma conexão também remove a conta do grupo. Grupos vazios mantêm suas configurações e são ignorados durante [exportação](transfer.md).

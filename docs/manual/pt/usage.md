# Quotas, orçamentos e estatísticas

## Estimar o tempo até uma pausa

Abra **Conta & utilização** para ver as quotas restantes de cinco horas e semanais e os tempos de reposição quando conhecidos. Use **Todas as contas** para compará-los. Contas prontas podem não ter leituras ainda. Logins repetidos com o mesmo provedor e e-mail contam uma vez.

![Exemplo de previsão e quotas restantes de cinco horas e semanais](../../../media/marketplace-account-quota.png)

O exemplo estima 1 h 30 min nesta conta sozinha e 14 h 48 min até a primeira pausa com comutação. Expanda a previsão para o tempo de retomada local e o próximo trecho de trabalho. As estimativas mudam com o uso.

A rotação pode cruzar provedores. A previsão usa medições do provedor atual. **Medição** precisa de pelo menos dez minutos de medições ativas e uma mudança de quota. Permita 15–30 minutos ativos para uma estimativa mais útil. Aguardar um formulário não conta como trabalho ativo.

## Definir um orçamento de tarefa

Abra o medidor de orçamento perto do campo de mensagem. O objetivo abrange a tarefa e os acompanhamentos. As verificações ocorrem nos limites de resposta, então uma resposta pode terminar sobre o alvo. Use controles de provedor para limitar as cobranças reais.

| Modo | Quando usá-lo |
| --- | --- |
| **Sem limite de tempo** | Pare manualmente. Limites de provedor permanecem |
| Tokens | Acompanhe várias rodadas e trocas de conta. O modelo API requer contagens de token de entrada e saída relatadas |
| Percentagem semanal | Acompanhe alterações em uma única conta sem mudar |

Metas percentuais estão disponíveis para Codex com login ChatGPT e uma janela de sete dias relatada. A janela de cinco horas não pode ser selecionada.

Começando em 35% usado, um extra 5% significa pausando em torno de 40% usado. Outros chats nessa conta podem mover a mesma leitura. Verifique o orçamento e a fila antes de continuar.

## Leia as estatísticas

Abra o **☰ → Abrir configurações → Geral**. Ligue **Mostrar tokens na lista de conversas** abaixo do seletor de idioma. Isso se aplica a todos os chats em workspaces no mesmo perfil VS Code. Após uma atualização, o primeiro espaço de trabalho aberto com uma preferência salva fornece o valor inicial.

Clique com o botão direito em um nome de bate-papo e escolha **Estatísticas**.

Para detalhes, escolha um chat ou **Toda a sequência de conversas**. Inspecione tokens de entrada e saída, tempo do agente, mensagens, chamadas de ferramentas e arquivos alterados, quando disponíveis. Recolher a cadeia para o total ou expandi-la para comparar as partes.

- **—** significa nenhum relatório, **≥** um total parcial e **≈** tempo aproximado.
- A entrada já inclui tokens em cache. A saída inclui tokens de raciocínio. Evite adicionar subtotais duas vezes.
- Chats Codex mais antigos podem recuperar um relatório local correspondente sem uma solicitação de modelo. Se o perfil e os relatórios desaparecerem, a extensão não poderá recuperar o uso da duração da conversa.

Tente o [exemplo interativo de três chats](https://jsonblack09.github.io/Infinite_AI_Workflow/#statistics) para comparar uma parte e toda a tarefa.

# Dois grupos com contas 6 e 10

Dois grupos podem ajudar um ao outro sem uma etapa de permissão extra. Com **Configurações avançadas** desligado, o compartilhamento já é permitido.

## Configurar acesso mútuo

Abra cada grupo em **Configurações → Grupos**. Verifique estas definições na guia **Rotação** e guarde cada grupo.

| Definição | Grupo A | Grupo B |
| --- | --- | --- |
| Membros | A1…A6 | B1…B10 |
| Auto-switching | Maior quota semanal restante | Maior quota semanal restante |
| Quando o grupo atinge seus limites | Use qualquer conta disponível | Use qualquer conta disponível |
| Configurações avançadas | Desligado | Desligado |

Selecione **A** no chat. Suponha que todos os membros estejam conectados, suportem as ferramentas necessárias para a tarefa e sejam as únicas contas disponíveis. Deixe o orçamento semanal percentual desativado.

1. Enquanto A tiver um membro elegível com quota, A usa as suas próprias contas. Mais quota em B sozinho não irá desencadear um switch.
2. Quando todas as seis contas atingirem seus limites, B oferece um membro. Entre contas igualmente ocupadas com leituras, B escolhe a maior porcentagem de quota semanal restante.
3. Mesmo que todos os dez membros estejam ocupados, um membro adequado de B com cota pode iniciar outra tarefa em paralelo, sujeito à capacidade de serviço.
4. Se a quota de A for redefinida a meio da tarefa, a tarefa em execução permanece com B. A próxima solicitação pode retornar para A. Isso funciona em ambos os sentidos.

**Exemplo de trabalho.** Com carga igual e sem leituras semanais, um servidor de teste retornou HTTP 429 para cada membro do grupo original. A1 → … → A6 → B1 · B1 → … → B10 → A1. A ordem real varia com leituras da disponibilidade, da carga e da quota.

## Mudar uma direção

A ação no limite controla onde o trabalho desse grupo pode ir. O compartilhamento controla se outros grupos podem usar os membros desse grupo.

| Alteração da configuração inicial | Pode A usar B? | Pode B usar A? |
| --- | --- | --- |
| Mantenha as configurações iniciais | Sim | Sim |
| Definir B para **Aguarde para reiniciar** | Sim | Não |
| Habilitar configurações avançadas em B e desabilitar o compartilhamento lá | Não | Sim |
| Defina ambos para **Aguarde para reiniciar** | Não | Não |

Esta tabela assume uma estratégia ativa em ambos os grupos. Escolhendo **Desativado** em **Auto-switching** em B impede B de oferecer um candidato e de mudar automaticamente para A.

## Limite o escopo

- **Apenas A e B.** A opção ampla pode incluir um futuro terceiro grupo ou contas não agrupadas. Defina **Usar outro grupo** em cada um e escolha o outro pelo nome.
- **Só o trabalho deste grupo.** Selecione **Aguarde para reiniciar** e desative o compartilhamento nas configurações avançadas. Atribua este grupo específico ao chat. **Auto** tem um escopo mais amplo.
- **Compartilhe, uma tarefa de cada vez.** No grupo proprietário, permita várias tarefas e desmarque a opção paralela aninhada. Desmarque ambos se você também quiser evitar atribuir uma tarefa pendente a uma conta específica.

## Se o chat estiver esperando

Verifique [seleção de conta](groups.md) e [Não há nenhuma queue status](queue.md). Uma conta ocupada, um login com falha e permissões de ferramentas ausentes são problemas separados. Se todas as cotas elegíveis estiverem esgotadas, marque [automatic resume download](rotation.md). Um resumo do seu trabalho pode chegar a outro provedor.

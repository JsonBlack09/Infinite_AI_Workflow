# Piloto automático

O piloto automático envia instruções para o modelo selecionado de acordo com as suas regras. Não utiliza nenhum modelo adicional. Execuções automáticas consomem cota de provedor.

## Experimente uma corrida supervisionada

1. Abra a engrenagem ao lado de **Piloto automático** em um novo chat local. Ele começa. Use **?** para exemplos.
2. Escolha um perfil antes de editar as instruções. **Apenas perguntas** responde formulários. **Autónomo** também continua a tarefa. **Noite** interrompe novas execuções na próxima hora local 08:00.
3. Mantenha os pedidos de permissão definidos para lhe perguntar. Para um primeiro teste, permita duas execuções automáticas e escolha esperar quando a ajuda for necessária. Revise a instrução enviada em vez da sua resposta. Por exemplo, “Use o formato já neste projeto. Pare se precisar de acesso a um sistema externo.”
4. **Salvar** deixa a posição atual do interruptor inalterada. **Salvar e habilitar** ativa-o para este chat. Se a resposta já estiver completa, escolha **Continue agora**. Um contador de **1 / 2** significa uma corrida automática usada em dois.

## Três decisões independentes

| Definição | Efeito |
| --- | --- |
| Respostas automáticas | Envia sua instrução para abrir e novos formulários. Perguntas de texto comuns permanecem no chat |
| Pedidos de permissão | Esperar por você, permitir operações verificáveis selecionadas ou recusar solicitações |
| Continuação automática | Enviar outra mensagem após uma resposta quando a condição escolhida for válida |

As ações selecionadas podem cobrir leituras ou edições únicas de arquivos de projeto existentes com caminhos verificáveis. Comandos, caminhos ocultos, links e privilégios adicionais precisam de sua decisão. A regra também se aplica a solicitações pendentes. O agente mantém as ações já permitidas pelo chat.

## Quando outra volta começa

- **Inteligente.** considera `CONTINUE` e etapas de plano inacabadas.
- **Até que seja feito** continua até `DONE`. Sinais ausentes podem desencadear mais solicitações.
- **Depois de cada resposta** pode continuar mesmo depois de `DONE`. Uma tarefa em fila tem precedência quando a atual termina.
- Para `BLOCKED`, escolha se deseja enviar instruções para tentar uma abordagem diferente ou esperar por sua resposta. Enquanto espera, Enter entrega sua resposta imediatamente.

O atraso padrão de continuação é de dez segundos. As respostas de formulário ignoram o atraso. A proteção de repetição verifica alterações de arquivo, resultados de comando, etapas de plano e texto de resposta. Pode pedir uma abordagem diferente e parar tentativas consecutivas sem progresso.

## Parar uma corrida

Defina um limite total de execução, um tempo de parada ou um [orçamento](usage.md). Uma resposta já em andamento pode terminar após o prazo. Mantenha o editor e o serviço em execução. Windows pode impedir o sono automático durante o trabalho. O repouso manual ou o fechamento da tampa podem interromper o trabalho. Reiniciar VS Code interrompe ACP as operações automáticas.

Desligue o interruptor para deixar a resposta atual terminar. **Parar** interrompe o trabalho, desativa o Piloto Automático e pausa a fila. Os perfis salvos podem ser reutilizados em outros chats nesse espaço de trabalho. Mantenha segredos fora dos prompts, pois eles são enviados para o provedor quando uma regra é acionada.

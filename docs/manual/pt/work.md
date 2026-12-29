# Trabalhar com arquivos de projeto

## Escolha a pasta e o modelo

Use o controle de pasta ao lado do botão de novo chat. Comece em um diretório vazio, subpasta ou Git checkout. A extensão mantém a subpasta que você escolheu e deixa a criação do repositório para você. Escolha uma pasta para um novo chat. Depois que o trabalho começa, a alteração de pastas abre uma guia separada e deixa a tarefa original e o rascunho intactos.

Escolha um modelo disponível e nível de raciocínio, se suportado. As escolhas do provedor podem diferir. Reverificar o raciocínio após a mudança de modelos. Em um chat suportado, `/status` mostra a configuração de execução.

## Escolha o acesso

| Modo | Adequado para: |
| --- | --- |
| **Somente leitura** | Explorando código e planejando mudanças |
| **Área de trabalho** | Edições de projeto com solicitações de permissão para revisão |
| **Acesso total** | Tarefas confiáveis que exigem comandos ou arquivos fora do projeto. Os prompts comuns podem ser ignorados |

Em um bate-papo local Codex ou Claude Code, use o controle de acesso ao lado do campo de mensagem ou digite `/permissions read-only`, `/permissions write` ou `/permissions full-access`. Alterar o acesso durante uma execução interrompe a etapa atual e retoma a tarefa com as novas permissões. As ações anteriores permanecem em vigor. Retomar pode usar quota.

Os perfis API têm [Permissões adicionais](api.md). Com ACP o programa instalado controla o acesso. O Piloto Automático lida apenas com solicitações que realmente chegam ao chat.

## Exemplo de correção com um resultado verificável

1. Use `git status --short` em um checkout de teste para registrar alterações pendentes. Comece com **Somente leitura**.
2. Pergunte “Encontre a função de exportação CSV. Explique o que acontece com uma vírgula dentro de um nome de produto e sugira um teste mínimo.” Verifique o caminho e a função no projeto.
3. Revise o plano e mude para **Área de trabalho**. Peça um teste de regressão com `Coffee, whole bean`, uma reprodução e uma correção. Revise o comando de teste sugerido separadamente.
4. Use `/diff` ou a visualização Git do editor. Verifique se a análise do CSV produz um único campo contendo a vírgula e se os testes existentes passam. Compare os arquivos alterados com o passo um.

Use o [chat queue](queue.md) para edições dependentes em um checkout. Escolha pastas de trabalho separadas para trabalho independente. Salve quaisquer alterações de árvore de trabalho que você precisar antes de excluir uma tarefa mais antiga.

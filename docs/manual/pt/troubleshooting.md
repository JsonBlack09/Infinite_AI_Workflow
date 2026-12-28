# Solução de problemas

Abra a parte atual do chat. Verifique seu estado, conta e última ação concluída. Em VS Code abra **Vista → Saída → Infinite AI Workflow**. Antes de tentar um comando novamente, verifique seus efeitos nos arquivos ou log.

## Problemas de conexão e resposta

| Sintomas | Verificar e próximo passo |
| --- | --- |
| Nenhuma seção **Grupos** | Verifique a sua versão e [atualizar a extensão](start.md) |
| Comandos ausentes ou falha ao iniciar o serviço | Verifique o perfil ativo, pasta confiável, plataforma VSIX e log de inicialização. Salvar o trabalho antes de reiniciar todas as janelas |
| Modelo em falta | Verifique o status de conexão, login e acesso do modelo neste perfil. Para um servidor local, verifique [porto e descoberta](connections.md) |
| O login requer uma janela local | Com SSH, WSL ou containers, use uma janela local VS Code para login no navegador |
| Agente executável ausente | Verifique o [nome do programa](reference.md) e o PATH do host da extensão. Reinicie o editor após a instalação |
| Modelo responde sem ver o projeto | Verifique a pasta, modo de bate-papo, [Permissões de arquivo](api.md) e suporte de ferramenta de modelo |
| HTTP 401 ou 403 | Verifique o login, chave e acesso a esse modelo específico |
| HTTP 404 | Verifique a base URL, prefixo de versão e protocolo. Evite adicionar o caminho de operação duas vezes. Enter um ID de modelo manual se a descoberta falhar |
| HTTP 429 | Verifique o tempo de redefinição, outras contas elegíveis e ação de limite. O chat de texto simples sozinho não habilita a rotação |

## Sem troca de conta

1. Verifique se a estratégia está ativada e se nenhum orçamento percentual está ativo. Para contas API verifique a rotação e o acesso a ferramentas usadas anteriormente.
2. Verifique se todos os membros elegíveis do grupo estão em um limite. Contas ocupadas e problemas de login têm diferentes remédios.
3. Marque a caixa [Compartilhando direções](sharing.md). Revise a ação do grupo solicitante e, em seguida, a estratégia e a configuração de compartilhamento do grupo proprietário. Selecionar uma fonte específica mantém esse limite.
4. Se a quota retornar enquanto outra conta estiver funcionando, deixe a tarefa atual terminar. Verifique qual conta recebe a próxima solicitação.

## Um chat paralisa ou desaparece

Verifique o [Fila](queue.md), edições abertas, [perguntas](questions.md), permissões, orçamento e [condições de paragem](autopilot.md). Para **Entrega não confirmada** leia a história primeiro. Para um chat ausente, verifique o perfil, espaço de trabalho, filtros, lista **Local** ou **Nuvem** e partes recolhidas. Deixe o banco de dados intacto.

## Relatar um problema

Em um [Relatório de bug](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=bug_report.yml), inclua OS e arquitetura, versões de IDE e extensão, método de instalação, tipo de conexão, etapas, resultados esperados e reais. Anexe um trecho de log higienizado sem detalhes da conta, código, URLs de login ou chaves.

[Relatar uma vulnerabilidade de forma privada](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/.github/SECURITY.md) · [Discussões](https://github.com/JsonBlack09/Infinite_AI_Workflow/discussions) · [Apoie o autor via Tributo](https://web.tribute.tg/d/Xmp). As doações são opcionais e não fornecem uma licença de organização.

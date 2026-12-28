# Exportação, importação e privacidade

## Escolha o arquivo certo

| Objetivo | Ação | Excluído |
| --- | --- | --- |
| Mover contas e preferências | Exportar e importar `.octoai` ou JSON | Chats, tokens, senhas e chaves API |
| Mantenha uma conversa legível | Exportar chat para Markdown ou JSON | Conteúdo de anexos e logs de ferramentas |
| Preservar o login antes da atualização | Faça um backup protegido separado e teste a restauração | Mesmo as exportações de configurações protegidas por senha excluem dados de login |

## Mover as preferências

1. Em um workspace confiável, abra **☰ → Abrir configurações → Exportar**. Os controles aparecem no cabeçalho, como setas em painéis estreitos.
2. Selecione contas, padrões de provedor e modelo, retoma automática e quaisquer perfis de Piloto Automático que desejar. Revise os rótulos e instruções para informações privadas.
3. Escolha um arquivo `.octoai` protegido por senha. Mantenha a senha separada. Readable JSON é adequado apenas quando você controla o acesso ao conteúdo.
4. No destino, escolha **Importar** e revise adições e alterações. As contas existentes mantêm a sua ordem e definições. Novos perfis do Piloto Automático aparecem desabilitados neste espaço de trabalho.
5. Abra **Conexões → Entrar** para cada nova conta. Re-insira o protocolo, endpoint, modelo e chave nas configurações do modelo API. Revise as permissões e execute um [Teste de chat curto](start.md) enquanto a instalação original ainda estiver disponível.

## Mover grupos de contas

Escolha cada membro de cada grupo. Se A usa B, inclua tudo de B também. Grupos parciais e vazios são ignorados. Exportar somente as configurações do modelo exclui grupos. A importação ignora grupos que entrem em conflito por nome, ID ou associação com um grupo salvo. Verifique a ação no limite e reatribua grupos a pastas de bate-papo.

## Salvar uma conversa

Selecione **⋯ → Exportar o Chat…** na linha de bate-papo. Escolha uma parte ou toda a cadeia. O arquivo inclui solicitações, respostas, carimbos de data/hora e nomes de anexos. O Chat JSON não pode ser importado como configurações. Remova dados e códigos privados antes de compartilhar um arquivo.

## Onde os dados vivem

O serviço armazena o [resumo de mensagens anteriores](rotation.md) e o ID da última mensagem que ele cobre no banco de dados de bate-papo. As exportações de configurações excluem ambos.

As conexões de texto pertencem ao seu perfil VS Code. Suas chaves e credenciais de navegador usam SecretStorage. O texto e o histórico ACP dependem do espaço de trabalho. O serviço armazena conversas, filas e estatísticas no SQLite local. O login pode depender do armazenamento de credenciais do sistema e de perfis separados CLI. Os rascunhos na memória podem desaparecer quando a exibição é fechada.

Para preservar o login durante uma atualização, faça backup separadamente da lista de contas, políticas de conexão e material de autenticação apropriado para cada método de login. Proteja o backup, exclua conversas e teste a restauração fora do perfil de trabalho. Mantenha a instalação original intacta se a verificação falhar. Sessões revogadas podem exigir um novo login.

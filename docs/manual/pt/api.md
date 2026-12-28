# Custom API e permissões

Abra o **Configurações → Conexões → Adicionar conexão → Personalizado API**. Para um serviço conhecido, use **Provedor de nuvem** e marque [catálogo](catalog.md). Verifique o operador e o domínio antes de inserir uma chave. O provedor pode cobrar por solicitações.

## Preencha a conexão

1. Escolha um rótulo reconhecível. Defina o formato API para corresponder ao servidor.
2. Enter a base URL com seu prefixo de versão. A extensão adiciona o caminho da operação. A tabela usa um domínio de exemplo.
3. Enter o ID do modelo ou escolha **Modelos de provedor de carga**. Coloque a chave no campo chave API. Mantenha credenciais e parâmetros de consulta fora do URL. Servidores remotos requerem HTTPS. Localhost pode usar HTTP sem uma chave.
4. Salve a conexão e envie uma mensagem curta sem dados privados. A primeira solicitação verifica o acesso ao modelo. Se a descoberta de modelo falhar, tente o ID de modelo exato manualmente.

Ativar rotação ou permissões de agente revela **Janela de contexto em tokens (opcional)**. Use a janela completa documentada pelo provedor de modelo, dos tokens 1,024 a 10,000,000. Deixe em branco se desconhecido. Esta definição ajuda o serviço [tamanho do histórico de conversação](rotation.md).

| Formato | Base | Caminho resultante |
| --- | --- | --- |
| OpenAI Compleções de bate-papo | `https://example.com/v1` | `/v1/chat/completions` |
| OpenAI Respostas de usuários | `https://example.com/v1` | `/v1/responses` |
| Anthropic MessagesTradução | `https://example.com/v1` | `/v1/messages` |

## Conceda apenas o acesso de que precisa

Novas conexões começam como chat de texto. Revise **… → Permissões** na conexão. Perfis mais antigos podem manter subsídios anteriores.

![Um perfil de demonstração permite rotação e arquivos de projeto com comandos desabilitados](../../product/connections/vscode-permissions.png)

| Permissão | O que muda |
| --- | --- |
| **Rotação automática** | Este perfil pode continuar a tarefa de outra conta. Habilite [comutação](rotation.md) no chat ou grupo também |
| **Arquivos do projeto** | Um modelo que suporta ferramentas pode trabalhar com arquivos dentro do nível de acesso do chat |
| **Executar comandos** | O provedor pode receber a saída de comando após aprovação individual. Comandos podem acessar arquivos diretamente |

Inicie no modo somente leitura. Peça ao agente que liste os arquivos em uma pasta de exemplo e identifique o título README. Compare a resposta com o editor. Com acesso de escrita no workspace, ele pode criar um arquivo ou substituir uma passagem única em um arquivo que ele leu.

Ferramentas de arquivo requerem caminhos relativos, diretórios existentes e arquivos UTF-8 até 128 KiB. Caminhos ocultos e links simbólicos são excluídos. Os comandos são executados na raiz do projeto por até 60 segundos com saída limitada. Uma rotação permite até 40 solicitações de modelo e 80 chamadas de ferramenta. Cada comando requer confirmação mesmo com acesso total.

Após HTTP 429 o serviço usa o tempo de retentação se for fornecido. Alternar pula API perfis que não possuem ferramentas que a tarefa já usou. O provedor pode receber conteúdo de arquivo, saída de comando e [contexto da conversa](rotation.md#o-que-o-próximo-agente-recebe). O conteúdo bruto do anexo é excluído desta transmissão API. [API Erros de execução](troubleshooting.md).

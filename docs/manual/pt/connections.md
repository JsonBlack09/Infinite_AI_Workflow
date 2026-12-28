# Conexões e modelos

Abra o **☰ → Abrir configurações → Conexões → Adicionar conexão**. Decida o que o modelo deve ver.

| Objetivo | Conexão | Verificação |
| --- | --- | --- |
| Explicar o código colado | Chat de texto | Envia a conversa sem ferramentas de projeto |
| Encontrar e corrigir um bug | Agente instalado ou [Perfil de API](api.md) com ferramentas | Pasta de trabalho, modelo e permissões |
| Continuar através dos limites de quota | Duas ou mais contas elegíveis | Permissão de rotação e ferramentas compatíveis em cada |
| Trabalhar através de um programa local ACP | ACP agente de segurança | O executável é visível para o editor e assinado |

![Quatro tipos de conexão em VS Code](../../product/connections/vscode-add.png)

## Modelos locais

1. Inicie o Ollama ou LM Studio, carregue um modelo e ative o servidor API.
2. Abra o **Modelo local**. A extensão verifica `http://127.0.0.1:11434/v1` para Ollama e `http://127.0.0.1:1234/v1` para LM Studio.
3. Para uma porta diferente, escolha **Outro servidor local** e insira a base URL. Escolha um modelo descoberto ou insira seu ID exato.
4. Para uma lista vazia, teste a descoberta do host de extensão. Para Ollama em PowerShell, execute o seguinte comando.

```powershell
(Invoke-RestMethod 'http://127.0.0.1:11434/v1/models').data | Select-Object id
```

Uma lista de IDs confirma o acesso ao catálogo. Envie uma mensagem curta de chat para verificar a inferência. Substituição da porta `1234` para LM Studio.

## Modelos de editor e serviços de nuvem

- **Encontrar VS Code modelos** mostra modelos que o editor disponibiliza. Verifique a extensão do provedor e faça login no mesmo perfil.
- Para **OpenRouter** ou **Abraçando o rosto**, faça login através do navegador a partir de uma janela local VS Code. Se necessário, insira o ID do aplicativo público em **Hugging Face · Avançado**.
- Em **Provedor de nuvem**, pesquise por nome ou domínio. Para um endereço diferente, configure um [personalizado API](api.md).

## Agentes instalados

Para Codex ou Claude Code, instale o programa correspondente. Selecione **Agente instalado → Entrar**, complete o login e verifique o status da conta. Em VS Code, **Copiar link de login** ao lado de Codex login permite que você escolha um navegador na mesma máquina. Deixe o editor aberto. Copiar novamente retorna o mesmo link até a conclusão, cancelamento ou expiração. Mantenha este link privado.

ACP conecta o chat a um programa de agente. Faça login através do terminal do editor. Google Antigravity usa `agy acp --login`, Mistral Vibe usa `vibe` e Kimi Code usa `kimi login`. O [executáveis para chat](reference.md) pode diferir dos comandos de login. Reinicie o editor após as alterações de PATH. O programa do agente controla suas ferramentas e permissões.

## Gerenciar as conexões

Chat mostra conexões habilitadas. Modelos de estrela frequentemente usados. Você pode salvar o modelo e o nível de raciocínio separadamente para cada agente suportado. Deixe esses campos vazios para padrões de provedor.

Pausar oculta a conexão e retém suas credenciais e histórico. Verifique o nome antes de escolher **… → Excluir conta de usuário**. Para uma conexão de texto vinculada, você pode retornar ao modo somente chat mantendo a conexão de textos. Revise [acesso ao projeto](work.md) antes de trabalhar em arquivos.

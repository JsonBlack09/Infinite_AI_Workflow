# Conexiones y modelos

Abre **☰ → Abrir configuración → Conexiones → Añadir conexión**. Decida qué debe ver el modelo.

| Meta | Conexión | Cheque |
| --- | --- | --- |
| Explicar código pegado | Chat de texto | Envía la conversación sin herramientas de proyecto |
| Encontrar y corregir un error | Agente instalado o [Perfil de API](api.md) con herramientas | Carpeta de trabajo, modelo y permisos |
| Continuar a través de los límites de cuota | Dos o más cuentas elegibles | Permiso de rotación y herramientas compatibles en cada |
| Trabajar a través de un programa local ACP | ACP agente | El ejecutable es visible para el editor y firmado en |

![Cuatro tipos de conexión en VS Code](../../product/connections/vscode-add.png)

## Modelos locales

1. Inicie Ollama o LM Studio, cargue un modelo y active el servidor API.
2. Abre **Modelo local**. La extensión comprueba `http://127.0.0.1:11434/v1` para Ollama y `http://127.0.0.1:1234/v1` para LM Studio.
3. Para un puerto diferente, elija **Otro servidor local** e ingrese la base URL. Elija un modelo descubierto o ingrese su ID exacto.
4. Para obtener una lista vacía, pruebe el descubrimiento desde el host de la extensión. Para Ollama en PowerShell, ejecute el siguiente comando.

```powershell
(Invoke-RestMethod 'http://127.0.0.1:11434/v1/models').data | Select-Object id
```

Una lista de ID confirma el acceso al catálogo. Envíe un mensaje de chat corto para comprobar la inferencia. Puerto sustituto `1234` para LM Studio.

## Modelos de editor y servicios en la nube

- **Buscar VS Code modelos** muestra los modelos que el editor pone a disposición. Compruebe la extensión del proveedor e inicie sesión en el mismo perfil.
- Para **OpenRouter** o **Cara de abrazo**, inicie sesión a través del navegador desde una ventana local VS Code. Si es necesario, ingrese el ID de aplicación pública en **Hugging Face · Avanzado**.
- En **Proveedor en la nube**, busque por nombre o dominio. Para una dirección diferente, configure un [Custom API](api.md).

## Agentes instalados

Para Codex o Claude Code, instale el programa correspondiente. Selecciona **Agente instalado → Iniciar sesión**, completa el inicio de sesión y verifica el estado de la cuenta. En VS Code, **Copiar enlace de inicio de sesión** junto a Codex el inicio de sesión le permite elegir un navegador en la misma máquina. Deja el editor abierto. Copiar de nuevo devuelve el mismo enlace hasta la finalización, cancelación o vencimiento. Mantenga este enlace privado.

ACP conecta el chat a un programa de agente. Inicie sesión a través del terminal del editor. Google Antigravity usa `agy acp --login`, Mistral Vibe usa `vibe` y Kimi Code usa `kimi login`. El [Ejecutables para chat](reference.md) puede diferir de los comandos de inicio de sesión. Reinicie el editor después de cambiar PATH. El programa agente controla sus herramientas y permisos.

## Administrar las conexiones

Chat muestra conexiones habilitadas. Modelos de uso frecuente. Puede guardar el modelo y el nivel de razonamiento por separado para cada agente compatible. Deje estos campos vacíos para los valores predeterminados del proveedor.

Al pausar, se oculta la conexión y se conservan sus credenciales e historial. Compruebe el nombre antes de elegir **… → Eliminar cuenta de usuario**. Para una conexión de texto vinculada, puede volver al modo de solo chat mientras mantiene la conexión de texto. Revise [Acceso al proyecto](work.md) antes de trabajar en archivos.

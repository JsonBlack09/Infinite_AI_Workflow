# Instalación y primer chat

## VS Code

1. En VS Code 1.99 o posterior, abra **Extensiones** y busque [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) por **Darklight**. Busque `Darklight.octoai-infinite` y seleccione **Instalar**.
2. Para la instalación manual, descargue la **VSIX** de [Releases](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) para Windows, Linux o macOS y la arquitectura x64 o ARM64 correspondiente. Elija **Extensiones → … → Instalar desde VSIX...** y seleccione ese archivo.
3. Abre una carpeta de confianza que conozcas. Seleccione el icono de pulpo en la barra de actividades o ejecute **Infinite AI Workflow: Abrir el chat** en la paleta de comandos.
4. La interfaz comienza en inglés. Usa el globo al lado del compositor o **☰ → Abrir configuración → General → Idioma de la interfaz**. Elige **Usar el idioma de VS Code** para coincidir con el editor. La paleta de comandos siempre sigue el idioma del editor.

## JetBrains

En una versión de IDE 2026.1 o posterior, abra **Configuración → Plugins → Marketplace**, busque [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) y elija **Instalar**. Para la instalación manual desde 2024.3, descargue el ZIP del plugin JetBrains para su plataforma. Seleccione el archivo intacto en **Configuración → Plugins → ⚙ → Instalar Plugin desde Disco...**.

Reinicie si se le solicita. Abra un proyecto local de confianza y elija **Vista → Herramienta de herramienta Windows → Infinite AI Workflow → Nuevo chat**. Utilice las acciones de la ventana de herramientas para la configuración y la gestión de licencias.

## Antes de enviar

Confirme su uso. En VS Code ejecute **Infinite AI Workflow: Licencia de uso**. La elección se almacena localmente. Las personas pueden usar el proyecto de forma gratuita, incluyendo el trabajo comercial de clientes. Las organizaciones necesitan una licencia de pago para trabajar en su nombre. Vea la [Términos del proyecto](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) o [Solicitar una licencia](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml).

1. Abra **☰ → Abrir configuración → Conexiones → Añadir conexión** y [Elige un modelo o agente](connections.md).
2. Seleccione **Nuevo chat** o **Guardar y iniciar chat**. Para su primera ejecución del agente seleccione **Solo lectura** y compruebe la carpeta.
3. Pregunta “Sugiere dos campos para un informe de pedidos”. Después de la respuesta pregunta “Usa esos campos en un encabezado CSV”. Revisa que los mismos nombres vuelvan. Esta prueba no necesita datos privados ni acceso a archivos.
4. Vuelve a abrir la conversación desde la lista. Compruebe los dos mensajes, nombre de conexión y modelo. Si falta la respuesta, consulte [Solución de problemas](troubleshooting.md).

![Ejemplo de tarea, historial de chat y cambios para revisión en VS Code](../../../media/marketplace-workbench.png)

## Mejoras

Termine el trabajo activo primero. Al actualizar desde 0.7.x, deshabilite la extensión antigua, mantenga sus datos y reinicie todas las ventanas de VS Code. Verifique el historial y las cuentas antes de eliminar la instalación antigua. [Exportación de configuración](transfer.md) excluye los datos de inicio de sesión.

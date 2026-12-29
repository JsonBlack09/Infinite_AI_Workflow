# Preguntas y aprobaciones

Una pregunta aclara tus instrucciones. Una aprobación otorga acceso a una acción específica. Compruebe la operación, carpeta de trabajo y archivos antes de conceder el acceso.

## Responder una pregunta

En los chats locales Codex y Claude Code el formulario aparece encima del campo de mensaje. Una pregunta abierta añade **?** al chat y lo mantiene en **Activos**. Responde preguntas de texto ordinario en el chat.

## Desplazarse entre preguntas

El formulario muestra una pregunta a la vez.

![Pregunta 1 de 2 con botones de navegación, contraer y detener](../../product/vscode-question-first-0933.png)

1. **1/2** significa pregunta uno de dos. Utilice la flecha derecha para leer la siguiente pregunta sin responder. Vuelve con la flecha izquierda.
2. Seleccionar una opción avanza a la siguiente pregunta sin respuesta. Para opciones múltiples o texto personalizado, utilice **Siguiente**. Enter en un campo de texto activa el botón actual. Shift+Enter inserta una línea.
3. Vuelva a cualquier pregunta obligatoria omitida, revise sus respuestas y envíe el formulario.
4. Utilice **×** o Esc dentro del formulario para detener la tarea. El borrador principal del chat permanece en su lugar.

![La pregunta 2 de 2 pregunta por el nombre del archivo e incluye el botón de envío](../../product/vscode-question-second-0933.png)

## Contraer una solicitud

Seleccione la flecha hacia arriba junto a **×**. Una sola fila muestra **Esperando respuesta** o **Esperando aprobación**. Puedes leer el chat mientras el agente espera. Seleccione la flecha hacia abajo para volver a la misma página con el texto y las selecciones intactas.

![Pregunta de nombre de archivo contraída en la página 2 de 2](../../product/vscode-question-folded-0933.png)

También puede contraer solicitudes de aprobación, formularios MCP y mensajes de agente ACP. El botón **×** todavía detiene la tarea cuando la solicitud se contrae.

**Enviar** responde a la solicitud actual. Al cerrar el formulario, se detiene toda la tarea en ese chat, incluidas otras solicitudes pendientes. La cola espera a que usted la reanude. Otros chats continúan de forma independiente. Las compilaciones anteriores podrían seguir funcionando después de cerrar una pregunta.

Cuando se le pide ejecutar un comando, cambiar un archivo o usar una herramienta, **Denegar** rechaza esa acción. La cruz **Dejar de correr** detiene toda la tarea. Los cambios ya realizados permanecen en el disco.

## Respuestas en chat

![Las dos respuestas muestran el formato CSV y el nombre de archivo elegido](../../product/vscode-question-answers.png)

Al enviar un formulario se deja un mensaje en el chat. Cada pregunta muestra las opciones que seleccionó o el texto que escribió. Expanda una pregunta con una flecha para revisar sus opciones y descripciones originales. Puede copiar las respuestas.

Al volver a abrir el chat también se muestran las respuestas guardadas por versiones anteriores. Si una versión anterior truncó una respuesta larga, solo la parte guardada está disponible. Los campos privados y los borradores no enviados permanecen fuera de este mensaje. Las respuestas a las preguntas adjuntas a un mensaje siguen apareciendo como mensajes de chat normales.

## Aplicaciones y formularios MCP

Compruebe la cuenta seleccionada y el acceso solicitado cuando Codex ofrezca una conexión de aplicación. Para un formulario MCP, inspeccione el nombre del servidor y los campos. **Enviar** envía sus respuestas. **Denegar** rechaza la solicitud. Cerrar un formulario MCP o la última pestaña de chat con ese formulario detiene la tarea. Mantenga los secretos fuera de la forma. Compruebe el destino antes de seguir un enlace.

ACP Los formularios con opciones fijas o múltiples campos requieren su entrada. Las respuestas automáticas pueden llenar un campo de texto libre. Si un formulario desaparece antes de que puedas responder, marca [Configuración del piloto automático](autopilot.md).

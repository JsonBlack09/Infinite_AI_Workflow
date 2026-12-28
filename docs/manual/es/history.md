# Historial y contexto del chat

## Buscar una conversación

Buscar **Administrador de Sesiones** por título o petición. **Activos** muestra las tareas en trabajo y espera. **Proyectos** encuentra mensajes no enviados. Los títulos provienen de la primera solicitud significativa localmente. **Renombrar** cambia toda la cadena. **Regenerar título** reconstruye el nombre sin cuota de modelo. Utiliza carpetas para organizar los chats y [Grupos de cuentas](groups.md) para elegir quién trabaja en ellos.

**Local** muestra las tareas de los agentes instalados y los chats del servidor local. **Nube** muestra APIs externas, VS Code modelos y Claude Code historial disponible. Cambiar listas no carga archivos de proyecto. Con una extensión compatible Claude Code, actualice su historial en la nube para acceder solo de lectura. Permanece en la memoria hasta que se cierra la ventana.

## Reutilizar un prompt

Haga clic en el cuadro de mensaje de un agente o modelo de chat.

1. Pulse **↑** para recordar su último mensaje enviado. Presione de nuevo para volver más atrás.
2. Pulse **↓** para avanzar. Una pulsación más después del nuevo mensaje restaura el borrador y la posición del cursor.
3. Para enviar una solicitud de nuevo, edite si es necesario y pulse **Enter**. Las flechas nunca envían un mensaje. El original permanece en la conversación.

En un mensaje multilínea, **↑** recuerda un mensaje en la primera línea y **↓** avanza en la última línea. Esto incluye líneas que se envuelven para adaptarse a la ventana. En otros lugares las flechas mueven el cursor.

Cada chat tiene su propio historial. Los mensajes guardados permanecen disponibles después de un reinicio, incluidos los de las partes anteriores de la misma tarea. Recall trae de vuelta el texto solamente. Adjunta cualquier archivo que necesites de nuevo. Los borradores no enviados permanecen en la memoria mientras la pestaña está abierta.

## Revisitar una parte anterior

![Ejemplo mostrando la parte cuatro arriba de tres chats anteriores](../../../media/marketplace-chat-tree.png)

Después de tres interruptores, la parte cuatro está en la parte superior. Los tres chats anteriores aparecen a continuación, el más reciente primero. La búsqueda encuentra partes contraídas. Seleccione **Abrir el chat actual** en la parte inferior de una parte anterior para volver. Compara sus [Estadísticas](usage.md).

En respuestas largas, haga clic en la solicitud fija en la parte superior para leerla en su totalidad. Las flechas de la derecha se mueven entre las solicitudes. El contador abre una lista con búsqueda a partir de diez solicitudes cargadas. Copia un bloque de código o tabla por sí mismo, o usa **Copiar** debajo de la respuesta para todo el mensaje Markdown.

## Nuevo chat con contexto

Seleccione **⋯ → Nuevo chat con contexto** en la fila deseada. Puedes elegir una parte anterior sin abrirla.

![Menú de fila de chat en VS Code](../../product/vscode-chat-context.png)

Revisa el contexto de la conversación en la pestaña nueva y la copia del borrador de texto de un chat abierto. Elimine los detalles no deseados, compruebe la carpeta, los permisos y la cuenta, y añada los archivos adjuntos de nuevo. El modelo recibe el texto cuando lo envías. El chat independiente comienza sin la cola original y los árboles de trabajo. Copia borradores importantes antes de recargar la ventana.

El borrador conserva los oradores y el orden de los mensajes. Si ves “la segunda opción”, comprueba que la respuesta anterior incluye la lista de opciones. Para una discusión más larga, revise el [Resumen e intercambios recientes](rotation.md).

## Eliminar una pieza o una cadena

[Exportar la conversación](transfer.md) y guardar primero las ediciones útiles del árbol de trabajo. En el chat actual, **⋯ → Eliminar** muestra el recuento de piezas. Eliminar todas las partes incluye chats contraídos. Eliminar una fila anterior afecta solo a esa parte. Compruebe el conteo antes de confirmar.

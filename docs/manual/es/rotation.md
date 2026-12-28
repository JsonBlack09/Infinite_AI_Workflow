# Rotación y continuidad de las tareas

Cuando una cuenta alcanza su límite, la extensión elige automáticamente la siguiente cuenta disponible del mismo o de otro proveedor y continúa la misma tarea en la misma pestaña. Esto requiere que la rotación esté habilitada y que el destino sea elegible.

## Habilitar el cambio automático

1. Abre **Configuración → Conexiones**. Inicia sesión en al menos dos cuentas elegibles. Para perfiles API habilitar **Rotación automática** y conceder las herramientas necesarias para la tarea.
2. Abra **Configuración → Grupos** y [Agregar las cuentas a un grupo](groups.md). En **Rotación**, elija una estrategia y decida qué sucede en el límite. Guarde el grupo.
3. En el selector de cuentas, haga clic en el nombre del grupo para usar primero sus miembros. Utilice el icono junto al nombre para cambiar la estrategia. **Desactivado** desactiva la conmutación.
4. Compruebe la [Presupuesto](usage.md). Un token target permite el cambio. Un presupuesto semanal porcentual fija la tarea a una cuenta.

## Compare las estrategias

La primera cuenta está en su límite. El segundo tiene 40% cuota semanal restante y el tercero tiene 75%. Ambos están inactivos y apoyan la tarea.

| Estrategia | Siguiente cuenta |
| --- | --- |
| **En orden** | La segunda cuenta. Ajuste de selección al final de la lista |
| **Más cuota semanal restante** | El tercer relato. Este es el valor predeterminado para los nuevos chats. Los lazos siguen el orden de la lista |

Las cuentas sin lecturas semanales se ubican detrás de las cuentas medidas. Sin lecturas, se aplica el orden de la lista. Los seguimientos y los cambios de estrategia mantienen la cuenta corriente. Seleccione **Auto** de nuevo para elegir de nuevo. Con el cambio desactivado, **Auto** comienza con la primera cuenta disponible y se queda allí.

## Cuando la última respuesta agotó la cuota

Envía el seguimiento en el mismo chat. Una cuenta elegible se hace cargo. De lo contrario, aparecerá **Esperando por cuota** junto al mensaje pendiente. Evita enviarlo dos veces. Con la reanudación automática activada, el servicio espera el restablecimiento más temprano conocido. Sin tiempo de restablecimiento, el intervalo de reintento predeterminado es de diez minutos. En VS Code marque `octoaiInfinite.autoResumeOnLimitReset`.

Expanda **Al límite** para los tiempos de restablecimiento. Si la cuota está disponible, marque [Acceso a herramientas](api.md) y [Cuentas ocupadas](queue.md). Las cuotas y cargos del proveedor siguen aplicándose.

## Lo que recibe el siguiente agente

Si el trabajo nunca comenzó, la solicitud completa se puede volver a intentar. Al reanudar el trabajo que usted autorizó, se le pide al agente que compruebe el resultado de una acción interrumpida antes de volver a intentarlo. La carpeta de trabajo y las ediciones guardadas permanecen en su lugar. El trabajo en cola espera la tarea actual.

La siguiente cuenta puede recibir sus mensajes recientes, respuestas, decisiones, rutas de archivos, código y resultados de comprobación. El servicio excluye los registros de terminales sin procesar y los campos de formulario marcados como secretos.

**Antes de habilitar la rotación**, asegúrese de que cada proveedor potencial pueda recibir esa información. El destinatario puede obtener toda la conversación, incluyendo código y datos pegados en mensajes ordinarios. Para revisar el contexto antes de enviar, utilice [Nuevo chat con contexto](history.md).

## Cómo funciona la memoria de conversación

Los cambios en la cuenta preservan las discusiones antes de asignar cualquier trabajo. Por ejemplo, el asistente sugiere dos métodos de agrupación. Respondes “el segundo” y preguntas por qué. Ambas opciones, tu respuesta y la pregunta viajan juntas. Se pide al asistente que responda la pregunta. Actuar sobre una propuesta requiere su acuerdo.

- **Intercambios recientes.** La extensión lee los mensajes públicos en orden a lo largo de la rama seleccionada, incluyendo respuestas de asistentes y respuestas públicas a formularios. Una breve conversación viaja en su totalidad. Una pausa anterior puede aparecer en su lugar original antes de una solicitud posterior de reanudar.
- **Historia** Después de una respuesta en una larga conversación, la misma conexión puede resumir alternativas, razones, decisiones y correcciones. Esta solicitud de fondo separada consume tokens. La extensión almacena el resumen y su último mensaje cubierto localmente. La próxima actualización utiliza ese resumen y los intercambios posteriores.
- **Estado de trabajo.** Cuando las herramientas se ejecutan, las llamadas recientes incluyen sus nombres y si tuvieron éxito, fallaron o tienen un resultado desconocido. Los cambios de archivo y los pasos no terminados aparecen por separado. Una discusión sin acciones no tiene sección de trabajo.

**Qué sucede en un interruptor**

Una pregunta sigue siendo una pregunta. Un breve “hacerlo” sigue a la propuesta a la que se refiere. Las preguntas de formulario público mantienen sus opciones en orden. La extensión espera a que respondas un formulario abierto. Si se llega a un límite después de una respuesta final confirmada, el servicio espera el siguiente mensaje. El trabajo pausado permanece pausado. Utilice el botón de parada para detener el trabajo de forma fiable. El modelo interpreta instrucciones de forma libre.

Si un límite interrumpe el trabajo, el siguiente agente recibe información sobre las operaciones anteriores. Compruebe un resultado incierto antes de repetir la operación. Los mensajes históricos y los resúmenes por sí solos no autorizan acciones.

**Cuánto cabe**

El servicio estima el tamaño del texto y permite hasta 60% de la ventana contextual del destinatario para el historial y la solicitud. Esto deja espacio para las instrucciones, herramientas y la respuesta. Puede especificar la ventana para un [Custom API](api.md). Las ventanas desconocidas se calculan por defecto con una estimación de tokens 8,192 para API y modelos locales o 32,768 para otras conexiones. Cambiar el modelo después de abrir un borrador puede acortar el texto antiguo de nuevo. La solicitud al final permanece intacta.

En un límite repentino, el servicio utiliza el resumen guardado y tantos intercambios posteriores como sea necesario. Sin un resumen, favorece los intercambios recientes. Un mensaje muy largo puede ser acortado hasta su final. Revise los detalles importantes en [Nuevo chat borrador](history.md). Al abrirlo no se llama al modelo.

El servicio solicita un resumen entre respuestas en una sesión de host local. Con un presupuesto token, comprueba la asignación restante y registra el uso reportado por el proveedor. Los límites de porcentaje semanales, los límites monetarios y los tiempos de ejecución aislados deshabilitan esta solicitud en segundo plano. El servicio no cambia las cuentas para preparar un resumen.

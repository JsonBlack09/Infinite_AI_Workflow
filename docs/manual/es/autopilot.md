# Piloto automático

El piloto automático envía instrucciones al modelo seleccionado de acuerdo con sus reglas. No utiliza ningún modelo adicional. Las ejecuciones automáticas consumen cuota de proveedor.

## Prueba una carrera supervisada

1. Abre el engranaje junto a **Piloto automático** en un nuevo chat local. Empieza a salir. Utilice **?** para ejemplos.
2. Elija un perfil antes de editar las indicaciones. **Preguntas solamente** responde formularios. **El modo autónomo** también continúa la tarea. **Noche** detiene las nuevas ejecuciones en la siguiente hora local 08:00.
3. Mantén las solicitudes de permiso configuradas para que te pregunten. Para una primera prueba, permita dos ejecuciones automáticas y elija esperar cuando se necesite ayuda. Revise la instrucción enviada en lugar de su respuesta. Por ejemplo, “Utilice el formato que ya está en este proyecto. Deténgase si necesita acceso a un sistema externo”.
4. **Guardar** deja la posición actual del interruptor sin cambios. **Guardar y habilitar** lo activa para este chat. Si la respuesta ya está completa, elija **Continuar ahora**. Un contador de **1 / 2** significa una carrera automática usada de dos.

## Tres decisiones independientes

| Configuración | Efecto |
| --- | --- |
| Respuestas automáticas | Envía su instrucción para formularios abiertos y nuevos. Las preguntas de texto ordinario permanecen en el chat |
| Solicitudes de permiso | Esperarle, permitir operaciones verificables seleccionadas o rechazar solicitudes |
| Continuación automática | Enviar otro mensaje después de una respuesta cuando la condición elegida se cumple |

Las acciones seleccionadas pueden cubrir lecturas o ediciones de un solo uso de archivos de proyecto existentes con rutas verificables. Los comandos, rutas ocultas, enlaces y privilegios adicionales necesitan su decisión. La regla se aplica también a las solicitudes pendientes. El agente conserva las acciones ya permitidas por el chat.

## Cuando comienza otro turno

- **Smart** considera `CONTINUE` y los pasos del plan inacabado.
- **Hasta que se haga** continúa hasta `DONE`. Las señales que faltan pueden desencadenar nuevas solicitudes.
- **Después de cada respuesta** puede continuar incluso después de `DONE`. Una tarea en cola tiene prioridad cuando finaliza la actual.
- Para `BLOCKED`, elija si desea enviar instrucciones para intentar un enfoque diferente o esperar su respuesta. Mientras espera, Enter entrega su respuesta inmediatamente.

El retraso de continuación predeterminado es de diez segundos. Las respuestas de formularios omiten el retraso. La protección de repetición comprueba los cambios de archivo, los resultados de comandos, los pasos de planificación y el texto de respuesta. Puede pedir un enfoque diferente y detener los intentos consecutivos sin progreso.

## Detener una carrera

Establezca un límite de carrera total, un tiempo de parada o un [Presupuesto](usage.md). Una respuesta ya en curso puede terminar después de la fecha límite. Mantenga el editor y el servicio en ejecución. Windows puede evitar el sueño automático durante el trabajo. El reposo manual o el cierre de la tapa pueden interrumpir el trabajo. Al reiniciar VS Code se detienen las funciones automáticas ACP.

Apague el interruptor para dejar que la respuesta actual termine. **Detener** interrumpe el trabajo, desactiva el piloto automático y pausa la cola. Los perfiles guardados se pueden reutilizar en otros chats de este espacio de trabajo. Mantenga los secretos fuera de los mensajes, ya que se envían al proveedor cuando se activa una regla.

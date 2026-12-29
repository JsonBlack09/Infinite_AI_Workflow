# Cola de mensajes

**Cola** debajo del campo de mensaje controla la entrega en un chat. Empieza a salir. Su elección sobrevive a los reinicios y cambios de cuenta.

| Estado | Enter o Enviar | Alt+Enter |
| --- | --- | --- |
| Chat inactivo, lista vacía | Comience ahora | Comience ahora |
| Trabajando, Cola fuera | Aclarar la tarea actual | Colocar en cola la siguiente tarea |
| Trabajando, cola en | Colocar en cola la siguiente tarea | Aclarar la tarea actual |
| Chat inactivo, lista pausada | Agregar si la cola está activada, de lo contrario, comienza ahora | Revertir esa acción una vez |

**Shift+Enter** añade una línea. Al desactivar la cola, se cambia la forma en que se envían los nuevos mensajes y se mantiene la lista existente.

## Programar tareas en orden

Mientras el agente escribe una exportación, active la cola. Enviar “Prueba CSV campos que contienen comas”, luego “Actualizar el ejemplo en la guía”. Ambos aparecen encima del campo de mensaje. Utilice **Alt+Enter** para una aclaración inmediata como “Mantener los nombres de columna actuales”.

- Reordenar, editar, enviar o eliminar elementos de la lista. **Deshacer** está disponible durante diez segundos después de la última eliminación.
- Editar una fila mantiene la entrega automática. **Guardar** o Enter conserva los archivos adjuntos con el texto revisado. **Cancelar** o Esc mantiene el original. Si cerraste la pestaña mientras editaba, marca **Reabrir la edición** y **Cancelar edición**.
- **Pausa** sostiene la lista y **Reanudar** la suelta. **Detener** también detiene la carrera y el piloto automático. **Continuar tarea** reanuda la tarea actual. **Comience el siguiente** inicia la primera tarea pendiente si nada la bloquea.
- Si el agente no puede realizar una actualización inmediata, seleccione **Cola** o **Parar y enviar**. Para **Entrega no confirmada**, compruebe si el agente recibió el mensaje antes de volver a enviarlo. No hay reintento automático.

## Por qué un mensaje sigue esperando

La siguiente tarea espera a que finalice la actual. Comprueba las preguntas abiertas, permisos, continuación automática, presupuesto y pausas. Después de un cambio de cuenta, la tarea actual se reanuda primero. Revise **Mensajes recuperados** después de una actualización antes de elegir **Comience el siguiente**.

Si cambia los grupos o selecciona una cuenta diferente durante una ejecución, un intento de agregar un mensaje a la cola antigua lo deja en el campo de mensaje. Espere a que la tarea termine y envíe con la nueva opción, o cambie de nuevo y coloque el mensaje en cola.

| Lo que ves | Lo que te espera |
| --- | --- |
| Mensaje encima del campo de mensaje | La siguiente solicitud en este chat |
| **Esperando una cuenta inactiva** | No hay cuenta asignada todavía. Compruebe si se permiten múltiples tareas |
| **En cola en cuenta** y un nombre | Asignado a una cuenta cuyo grupo tiene ejecución paralela desactivada |
| **Esperando por cuota** | Necesita una cuenta disponible o un restablecimiento de cuota |

[Configuración avanzada de grupo](groups.md) Controlar el trabajo simultáneo desde diferentes chats. Para tareas dependientes, mantenga las solicitudes en un chat y compruebe su orden en la lista.

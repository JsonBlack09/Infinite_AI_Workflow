# Dos grupos con cuentas 6 y 10

Dos grupos pueden ayudarse mutuamente sin un paso adicional de permiso. Con **Configuración avanzada de la cámara** apagado, el uso compartido ya está permitido.

## Configurar acceso mutuo

Abra cada grupo bajo **Configuración → Grupos**. Compruebe estos ajustes en la pestaña **Rotación** y guarde cada grupo.

| Configuración | Grupo A | Grupo B |
| --- | --- | --- |
| Miembros | A1…A6 | B1…B10 |
| Auto-switching | Más cuota semanal restante | Más cuota semanal restante |
| Cuando el grupo alcanza sus límites | Usa cualquier cuenta disponible | Usa cualquier cuenta disponible |
| Configuración avanzada de la cámara | Apagado | Apagado |

Selecciona **A** en el chat. Asuma que todos los miembros han iniciado sesión, admiten las herramientas que necesita la tarea y son las únicas cuentas disponibles. Deja el presupuesto semanal porcentual desactivado.

1. Mientras A tenga un miembro elegible con cuota, A usa sus propias cuentas. Más cuota en B por sí sola no activará un switch.
2. Una vez que las seis cuentas alcanzan sus límites, B ofrece un miembro. Entre las cuentas igualmente ocupadas con lecturas, B elige el porcentaje más alto de cuota semanal restante.
3. Incluso si los diez miembros están ocupados, un miembro adecuado de B con cuota puede iniciar otra tarea en paralelo, sujeto a la capacidad de servicio.
4. Si la cuota de A se restablece a mitad de tarea, la tarea en ejecución permanece con B. La siguiente solicitud puede volver a A. Esto funciona en ambas direcciones.

**Ejemplo de trabajo.** Con carga igual y sin lecturas semanales, un servidor de prueba devolvió HTTP 429 para cada miembro del grupo original. A1 → … → A6 → B1 · B1 → … → B10 → A1. El pedido real varía según la disponibilidad, carga y lecturas de cuota.

## Cambiar una dirección

La acción en el límite controla a dónde puede ir el trabajo de este grupo. Compartir controla si otros grupos pueden usar los miembros de este grupo.

| Cambio de la configuración inicial | ¿Puede A usar B? | ¿Puede B usar A? |
| --- | --- | --- |
| Mantener los ajustes iniciales | Sí | Sí |
| Establezca B a **Esperar por restablecimiento** | Sí | No |
| Habilitar la configuración avanzada en B y deshabilitar el uso compartido allí | No | Sí |
| Establezca ambos en **Esperar por restablecimiento** | No | No |

Esta tabla asume una estrategia activa en ambos grupos. Elegir **Desactivado** bajo **Auto-switching** en B detiene a B de ofrecer un candidato y de cambiar automáticamente a A.

## Limitar el alcance

- **Solo A y B.** La opción amplia puede incluir un futuro tercer grupo o cuentas no agrupadas. Establezca **Usar otro grupo** en cada uno y elija el otro por nombre.
- **Solo el trabajo de este grupo.** Seleccione **Esperar por restablecimiento** y desactive el uso compartido en la configuración avanzada. Asigna este grupo específico al chat. **Auto** tiene un alcance más amplio.
- **Comparte, una tarea a la vez.** En el grupo propietario, permita múltiples tareas y desactive la opción paralela anidada. Desactive ambas opciones si también desea evitar asignar una tarea pendiente a una cuenta en particular.

## Si el chat está esperando

Compruebe [Selección de cuenta](groups.md) y [Estado de la cola](queue.md). Una cuenta ocupada, un inicio de sesión fallido y permisos de herramientas faltantes son problemas separados. Si se han agotado todas las cuotas elegibles, marque [Resumen automático](rotation.md). Un resumen de su trabajo puede llegar a otro proveedor.

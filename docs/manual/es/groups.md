# Grupos de cuentas

Un grupo de cuentas determina quién puede ejecutar una tarea. Una carpeta de chat organiza las conversaciones. Puede asignar un grupo a una carpeta. Vea [Dos grupos con cuentas 6 y 10](sharing.md) para un ejemplo completo.

## Crear y seleccionar un grupo

1. Abre **Configuración → Conexiones**. Activa las cuentas, termina de iniciar sesión y permite [Rotación automática](api.md) en los perfiles participantes API.
2. Seleccione **Configuración → Grupos → Nuevo grupo**. Elige un nombre único de hasta 60 caracteres. Los nombres no distinguen mayúsculas de minúsculas.
3. Añade miembros en la pestaña **Cuentas**. Cada cuenta pertenece a un máximo de un grupo. Utilice **…** en un miembro para reordenarlo o moverlo entre grupos.
4. En **Rotación**, establece la estrategia y la acción a tomar en el límite. Seleccione **Guardar grupo**.
5. Haga clic en la **Nombre del grupo** en el selector de cuenta para seleccionarla para su próxima solicitud. El icono a su izquierda cambia la estrategia del grupo. Compruebe el nombre antes de enviar. También puede asignar un grupo al crear o cambiar el nombre de una carpeta de chat. **Sin restricción de grupo** elimina esa asignación.

![La pestaña Cuentas muestra seis miembros y un menú en cada fila](../../product/vscode-groups-members-0928.png)

## Elige otro grupo en el límite

![El grupo de desarrollo utiliza el orden de lista y puede cambiar al grupo de traducción](../../product/vscode-groups-simple-0928.png)

La captura de pantalla muestra un destino específico. Para permitir el uso compartido en todos los grupos, seleccione la última opción de cada grupo.

## Cómo se elige a un miembro

Las cuentas que pueden comenzar ahora tienen prioridad. De ellos, el servicio prefiere el menos ocupado. La estrategia rompe lazos.

| Estrategia | Resultado |
| --- | --- |
| **Más cuota semanal restante** | El porcentaje semanal restante más alto gana. Las lecturas iguales siguen el orden de la lista |
| **En orden** | Sigue el orden de los miembros del grupo |
| **Desactivado** | Deshabilita la conmutación automática. El grupo también deja de ofrecer candidatos a otros grupos |

En un nuevo chat, **Auto** puede elegir entre proveedores elegibles. Una selección de modelo puede restringir el proveedor. El icono junto a **No agrupados** también controla **Auto**. Seleccione un grupo explícitamente para comenzar con sus miembros.

## Leer los conteos de grupo

![Ejemplo de pronóstico de cuota en 0.9.31 con cuatro tareas en dos cuentas](../../product/vscode-account-tasks-0931.png)

**2/6** significa que dos de los seis miembros del grupo están disponibles. La **2** junto al icono de personas púrpura significa que ambos están ocupados. En la tabla, E muestra **▶ 3** y F muestra **▶ 1** para un total de cuatro tareas.

- **Disponible** cuenta los miembros del grupo conectado elegibles para la rotación sin límite actual, incluidos los miembros ocupados. Se excluyen las cuentas prestadas de otros grupos.
- El **Icono de personas** cuenta cada cuenta ocupada una vez.
- Una **azul ▶** muestra el recuento de tareas para una cuenta, incluyendo tareas pendientes de aprobación. El icono y el recuento desaparecen cuando la cuenta está inactiva.
- **Libre** cuenta los miembros disponibles sin tarea activa.

Los nombres largos terminan en un punto suspensivo. Pasa el cursor sobre el grupo para ver su nombre completo, cuotas, tiempos de restablecimiento y chats activos. Cuando todos están ocupados, [Configuración avanzada](#configuración-avanzada-de-la-cámara) determina cuándo puede comenzar la siguiente tarea.

## Clasificación y movimiento de cuentas

Abre el selector de cuentas y **Pasa el cursor sobre el nombre del grupo**. Al hacer clic en el nombre se selecciona el grupo para el chat. Con el teclado, enfoque el grupo y presione **Tab** para llegar a los encabezados de columna.

La tabla se abre a la derecha de la lista de grupos o a la izquierda en un diseño de derecha a izquierda. Los paneles estrechos mantienen la tabla por encima o por debajo del menú. Desplácese entre nombres para comparar grupos. Para ordenar o mover una cuenta, vaya directamente a la tabla. Puedes cruzar otros nombres de grupos en el camino.

![Ejemplo de pronóstico de cuota en 0.9.32 con la tabla de cuentas a la derecha de la lista de grupos](../../product/vscode-group-side-0932.png)

- **Reset** muestra primero el restablecimiento próximo más temprano conocido. Una cuenta que ha alcanzado dos límites puede tener que esperar por ambos. El día de la semana aparece antes de la hora local. Pasa el cursor sobre la hora para ver la fecha completa.
- Haga clic en **Cuenta**, **Plan**, **5h**, **Semana** o **Reset**. Haga clic de nuevo para invertir la ordenación. Los valores que faltan aparecen como guiones y se quedan al final.
- La ordenación afecta solo a la vista. Cambie el orden de rotación bajo **Configuración → Grupos → Cuentas**.

Haga clic en la **Carpeta a la izquierda del icono del proveedor** para ver la dirección completa y los conteos de disponibilidad para otros grupos. Seleccione un destino, **No agrupados** o **Crear grupo...**. El cambio se guarda inmediatamente y la cuenta se une al final de la lista de destino. Una tarea en ejecución continúa y el chat mantiene su grupo seleccionado.

La mesa permanece abierta para movimientos posteriores. Mientras el selector está abierto, **Deshacer** restaura la última cuenta movida a su posición original. Pulse **Esc** para cerrar la lista de destino, luego la tabla, luego el selector.

![Ejemplo de mover una cuenta a otro grupo](../../product/vscode-group-move-0929.png)

En este pronóstico de ejemplo, las conexiones de demostración informan solo los tiempos de restablecimiento. El plan y los porcentajes de cuota son desconocidos. Después de la mudanza, el botón deshacer aparece junto a la dirección.

![Deshacer restaura la posición anterior](../../product/vscode-group-undo-0929.png)

## Cuando el grupo alcanza sus límites

Con el cambio habilitado, la acción elegida se aplica una vez que todos los miembros elegibles han alcanzado un límite. Un grupo vacío, un error de inicio de sesión o que todos los miembros estén ocupados solos no activarán un cambio.

| Acción | Donde el servicio se ve |
| --- | --- |
| **Esperar por restablecimiento** | El grupo original después de un restablecimiento |
| **Usar una cuenta no agrupada** | Una cuenta seleccionada o la elección de la estrategia Ungrouped |
| **Usar otro grupo** | Un grupo específico o todos los grupos que permiten compartir |
| **Usa cualquier cuenta disponible** | Compartir grupos y cuentas no agrupadas |

Cada fuente ofrece un candidato utilizando su propia estrategia. Si varios candidatos califican, el grupo original los compara por carga y su propia estrategia. Si nombraste una única fuente, la búsqueda permanece dentro de esa elección incluso cuando no está disponible. Revise [Qué puede ir a otro proveedor](rotation.md) antes de habilitar el uso compartido.

## Configuración avanzada de la cámara

Los nuevos grupos comienzan con **Configuración avanzada de la cámara** apagado. Se permite compartir, múltiples tareas y ejecución paralela. El trabajo propio del grupo no tiene prioridad. Los grupos guardados antes de que existiera este interruptor conservan sus restricciones con la configuración avanzada activada. Al desactivarlo se aplican las reglas ordinarias. Al volver a activarlo, se restauran las opciones guardadas.

![El grupo de traducción permite compartir tareas paralelas y prioriza sus propias solicitudes](../../product/vscode-groups-advanced-0928.png)

Marque el grupo **Quién es el propietario de la cuenta**. Desmarca **Permitir que otros grupos usen las cuentas de este grupo** para dejar de ofrecer miembros a otros grupos. Con el uso compartido habilitado, **Priorizar las tareas de este grupo** da prioridad al trabajo pendiente del propietario. Las tareas en ejecución continúan.

| Permitir múltiples tareas en una cuenta | Permitir que las tareas se ejecuten en paralelo | Cuando todos los miembros elegibles están ocupados |
| --- | --- | --- |
| Apagado | Oculto | Esperar una cuenta gratuita sin asignar una |
| On | Apagado | Colocar en cola una cuenta específica hasta que esté libre |
| On | On | Iniciar otra tarea si la cuota y la capacidad del servicio lo permiten |

Los chats paralelos pueden editar los mismos archivos. Utilice carpetas de trabajo separadas o ejecute cambios relacionados en secuencia. El [Cola de mensajes](queue.md) controla las solicitudes dentro de un chat.

## Editar o borrar

Desvincula los chats y carpetas antes de eliminar un grupo. Al confirmar la eliminación, se dejan ediciones no guardadas en otros grupos del formulario. Al eliminar una conexión, también se elimina su cuenta del grupo. Los grupos vacíos conservan sus ajustes y se omiten durante [exportación](transfer.md).

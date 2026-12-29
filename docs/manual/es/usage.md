# Cuotas, presupuestos y estadísticas

## Estimar el tiempo hasta una pausa

Abre **Cuenta & uso** para ver las cuotas restantes de cinco horas y semanales y los tiempos de restablecimiento cuando se conozcan. Utilice **Todas las cuentas** para compararlos. Las cuentas listas pueden no tener lecturas todavía. Los inicios de sesión repetidos con el mismo proveedor y correo electrónico se cuentan una vez.

![Ejemplo de pronóstico y cuotas restantes de cinco horas y semanales](../../../media/marketplace-account-quota.png)

El ejemplo estima 1 h 30 min en esta cuenta solamente y 14 h 48 min hasta la primera pausa con conmutación. Expanda el pronóstico para el tiempo de reanudación local y el siguiente tramo de trabajo. Las estimaciones cambian con el uso.

La rotación puede cruzar proveedores. El pronóstico utiliza mediciones del proveedor actual. **Medición** necesita al menos diez minutos de mediciones activas y un cambio de cuota. Permita 15–30 minutos activos para una estimación más útil. Esperar un formulario no cuenta como trabajo activo.

## Establecer un presupuesto de tarea

Abre el medidor de presupuesto cerca del campo de mensaje. El objetivo abarca la tarea y los seguimientos. Las comprobaciones se producen en los límites de respuesta, por lo que una respuesta puede terminar sobre el objetivo. Utilice los controles del proveedor para limitar los cargos reales.

| Modo | Cuándo usarlo |
| --- | --- |
| **Sin límite de edad** | Detenga manualmente. Los límites del proveedor permanecen |
| Tokens | Realice un seguimiento de múltiples turnos y cambios de cuenta. El modelo API requiere contar los tokens de entrada y salida |
| Porcentaje semanal | Realice un seguimiento de los cambios en una sola cuenta sin cambiar |

Los objetivos de porcentaje están disponibles para Codex con inicio de sesión ChatGPT y una ventana de siete días reportada. No se puede seleccionar la ventana de cinco horas.

Comenzando en 35% usado, un 5% adicional significa pausando alrededor de 40% usado. Otros chats en esa cuenta pueden mover la misma lectura. Revise el presupuesto y la cola antes de continuar.

## Lea las estadísticas

Abre **☰ → Abrir configuración → General**. Activa **Mostrar tokens en la lista de chats** debajo del selector de idioma. Esto se aplica a todos los chats en espacios de trabajo del mismo perfil VS Code. Después de una actualización, el primer espacio de trabajo que abras con una preferencia guardada proporciona el valor inicial.

Haz clic con el botón derecho en un nombre de chat y selecciona **Estadísticas**.

Para más detalles, escoge un chat o **Toda la cadena de chats**. Inspeccione los tokens de entrada y salida, el tiempo del agente, los mensajes, las llamadas de herramientas y los archivos modificados cuando estén disponibles. Contraiga la cadena para ver el total o extiéndala para comparar partes.

- **—** significa que no hay informe, **≥** un total parcial y **≈** tiempo aproximado.
- La entrada ya incluye tokens en caché. La salida incluye tokens de razonamiento. Evite agregar subtotales dos veces.
- Los chats Codex más antiguos pueden recuperar un informe local coincidente sin una solicitud de modelo. Si el perfil y los informes desaparecen, la extensión no puede recuperar el uso de la duración de la conversación.

Prueba el [Ejemplo de tres chats interactivos](https://jsonblack09.github.io/Infinite_AI_Workflow/#statistics) para comparar una parte y la tarea entera.

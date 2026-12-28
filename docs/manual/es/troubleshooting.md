# Solución de problemas

Abrir la parte actual del chat. Compruebe su estado, cuenta y última acción completada. En VS Code abra **Vista → Salida → Infinite AI Workflow**. Antes de volver a intentar un comando, compruebe sus efectos en los archivos o registros.

## Problemas de conexión y respuesta

| Síntoma | Comprobación y siguiente paso |
| --- | --- |
| No **Grupos** sección | Compruebe su versión y [Actualizar la extensión](start.md) |
| Faltan comandos o el servicio no se inicia | Compruebe el perfil activo, la carpeta de confianza, la plataforma VSIX y el registro de inicio. Guardar trabajo antes de reiniciar todas las ventanas |
| Falta el modelo | Compruebe el estado de conexión, inicio de sesión y acceso de modelo en este perfil. Para un servidor local, compruebe [Puerto y descubrimiento](connections.md) |
| El inicio de sesión requiere una ventana local | Con SSH, WSL o contenedores, use una ventana local VS Code para el inicio de sesión del navegador |
| Falta el ejecutable del agente | Verifique el [Nombre del programa](reference.md) y la ruta de host de extensión. Reiniciar el editor después de la instalación |
| Modelo responde sin ver el proyecto | Compruebe la carpeta, el modo de chat, [Permisos de archivo](api.md) y el soporte de herramientas de modelo |
| HTTP 401 o 403 | Compruebe el login, clave y acceso a ese modelo específico |
| HTTP 404 | Compruebe la base URL, el prefijo de versión y el protocolo. Evite agregar la ruta de operación dos veces. Enter un ID de modelo manual si falla la detección |
| HTTP 429 | Compruebe el tiempo de restablecimiento, otras cuentas elegibles y la acción de límite. El chat de texto plano por sí solo no permite la rotación |

## Sin cambio de cuenta

1. Compruebe que la estrategia esté habilitada y que no haya ningún presupuesto porcentual activo. Para las cuentas API compruebe la rotación y el acceso a las herramientas utilizadas previamente.
2. Verifica que todos los miembros elegibles del grupo estén en un límite. Las cuentas ocupadas y los problemas de inicio de sesión tienen diferentes remedios.
3. Marque la casilla [Compartiendo direcciones](sharing.md). Revise la acción del grupo solicitante, luego la estrategia del grupo propietario y la configuración de uso compartido. Seleccionar una fuente específica mantiene ese límite.
4. Si la cuota se devuelve mientras otra cuenta está trabajando, deje que la tarea actual termine. Compruebe qué cuenta recibe la siguiente solicitud.

## Un chat se detiene o desaparece

Revisa el [Cola](queue.md), ediciones abiertas, [preguntas](questions.md), permisos, presupuesto y [Condiciones de parada](autopilot.md). Para **Entrega no confirmada** lee primero la historia. Para un chat que falta, revisa el perfil, el espacio de trabajo, los filtros, la lista **Local** o **Nube** y las partes contraídas. Deje intacta la base de datos.

## Reportar un problema

En un [Informe de bug](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=bug_report.yml), incluya el sistema operativo y la arquitectura, las versiones de IDE y extensiones, el método de instalación, el tipo de conexión, los pasos, los resultados esperados y reales. Adjunte un extracto de registro desinfectado sin detalles de cuenta, código, URL de inicio de sesión o claves.

[Informar de una vulnerabilidad de forma privada](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/.github/SECURITY.md) · [Debates](https://github.com/JsonBlack09/Infinite_AI_Workflow/discussions) · [Apoya al autor a través de Tribute](https://web.tribute.tg/d/Xmp). Las donaciones son opcionales y no proporcionan una licencia de organización.

# Custom API y permisos

Abre **Configuración → Conexiones → Añadir conexión → Personalizado API**. Para un servicio conocido, utilice **Proveedor en la nube** y marque [Catálogo](catalog.md). Verifique el operador y el dominio antes de ingresar una clave. El proveedor puede cobrar por las solicitudes.

## Rellena la conexión

1. Elige una etiqueta reconocible. Establezca el formato API para que coincida con el servidor.
2. Enter la base URL con su prefijo de versión. La extensión agrega la ruta de operación. La tabla utiliza un dominio de ejemplo.
3. Enter el ID del modelo o seleccione **Modelos de proveedor de carga**. Coloque la clave en el campo de la clave API. Mantenga las credenciales y los parámetros de consulta fuera de la URL. Los servidores remotos requieren HTTPS. Localhost puede usar HTTP sin una clave.
4. Guarda la conexión y envía un mensaje corto sin datos privados. La primera solicitud comprueba el acceso al modelo. Si falla la detección de modelos, intente el ID de modelo exacto manualmente.

Habilitar la rotación o los permisos de agente revela **Ventana de contexto en tokens (opcional)**. Utilice la ventana completa documentada por el proveedor de modelos, desde los tokens 1,024 hasta 10,000,000. Déjalo en blanco si no lo conoces. Esta configuración ayuda al servicio [Historial de conversación](rotation.md).

| Formato | Base | Trayectoria resultante |
| --- | --- | --- |
| OpenAI Compleciones de chat | `https://example.com/v1` | `/v1/chat/completions` |
| OpenAI Respuestas | `https://example.com/v1` | `/v1/responses` |
| Mensajes antrópicos | `https://example.com/v1` | `/v1/messages` |

## Conceda solo el acceso que necesita

Las nuevas conexiones comienzan como chat de texto. Revise **… → Permisos** en la conexión. Los perfiles antiguos pueden conservar las subvenciones anteriores.

![Un perfil demo permite rotar y proyectar archivos con comandos deshabilitados](../../product/connections/vscode-permissions.png)

| Permiso | Qué cambia |
| --- | --- |
| **Rotación automática** | Este perfil puede continuar la tarea de otra cuenta. Habilita [switching](rotation.md) en el chat o grupo también |
| **Archivos de proyecto** | Un modelo que admite herramientas puede trabajar con archivos dentro del nivel de acceso del chat |
| **Ejecutar comandos** | El proveedor puede recibir la salida de comandos después de la aprobación individual. Los comandos pueden acceder a los archivos directamente |

Inicie en modo de solo lectura. Pídale al agente que enumera los archivos en una carpeta de muestra e identifique el título README. Compara la respuesta con el editor. Con acceso de escritura al espacio de trabajo, puede crear un archivo o reemplazar un pasaje único en un archivo que ha leído.

Las herramientas de archivo requieren rutas relativas, directorios existentes y archivos UTF-8 de hasta 128 KiB. Se excluyen las rutas ocultas y los enlaces simbólicos. Los comandos se ejecutan en la raíz del proyecto durante hasta 60 segundos con salida limitada. Un giro permite hasta 40 solicitudes de modelo y 80 llamadas de herramienta. Cada comando requiere confirmación incluso con acceso completo.

Después de HTTP 429 el servicio utiliza el tiempo de reintento si se proporciona. El cambio salta los perfiles API que carecen de herramientas que la tarea ya ha utilizado. El proveedor puede recibir contenidos de archivos, salida de comandos y [Contexto de conversación](rotation.md#lo-que-recibe-el-siguiente-agente). El contenido de los archivos adjuntos sin procesar se excluye de esta entrega API. [Errores de API](troubleshooting.md).

# Exportación, importación y privacidad

## Elige el archivo correcto

| Meta | Acción | Excluidos |
| --- | --- | --- |
| Mover cuentas y preferencias | Exportar e importar `.octoai` o JSON | Chats, tokens, contraseñas y claves API |
| Mantenga una conversación legible | Exportar chat a Markdown o JSON | Contenidos de los archivos adjuntos y registros de herramientas |
| Conservar el inicio de sesión antes de actualizar | Realice una copia de seguridad protegida separada y pruebe la restauración | Incluso las exportaciones de configuración protegidas por contraseña excluyen los datos de inicio de sesión |

## Mover las preferencias

1. En un espacio de trabajo de confianza, abra **☰ → Abrir configuración → Exportación**. Los controles aparecen en el encabezado, como flechas en paneles estrechos.
2. Seleccione cuentas, proveedores y modelos predeterminados, reanudación automática y cualquier perfil de Piloto Automático que desee. Revise las etiquetas e instrucciones para información privada.
3. Elija un archivo `.octoai` protegido con contraseña. Mantenga la contraseña por separado. Leíble JSON es adecuado solo cuando se controla el acceso al contenido.
4. En el destino, seleccione **Importación** y revise las adiciones y cambios. Las cuentas existentes conservan su orden y configuración. Los nuevos perfiles de Piloto automático aparecen deshabilitados en este espacio de trabajo.
5. Abra **Conexiones → Iniciar sesión** para cada cuenta nueva. Vuelva a introducir el protocolo, el punto final, el modelo y la clave en los ajustes de Modelo API. Revise los permisos y ejecute un [Prueba corta](start.md) mientras la instalación original todavía está disponible.

## Mover grupos de cuentas

Elige a cada miembro de cada grupo. Si A usa B, incluye todo de B también. Se omiten los grupos parciales y vacíos. Exportar solo la configuración del modelo excluye los grupos. La importación omite los grupos que entran en conflicto por nombre, ID o pertenencia con un grupo guardado. Verifique la acción en el límite y reasigne grupos a carpetas de chat.

## Guardar una conversación

Selecciona **⋯ → Exportar chat…** en la fila de chat. Elija una parte o toda la cadena. El archivo incluye solicitudes, respuestas, marcas de tiempo y nombres de archivos adjuntos. Chat JSON no se puede importar como ajustes. Elimine los datos privados y el código antes de compartir un archivo.

## Donde viven los datos

El servicio almacena la [Resumen de mensajes anteriores](rotation.md) y el ID del último mensaje que cubre en la base de datos de chat. Las exportaciones de configuración excluyen ambas.

Las conexiones de texto pertenecen a tu perfil VS Code. Sus claves y credenciales del navegador utilizan SecretStorage. El texto y el historial ACP dependen del espacio de trabajo. El servicio almacena conversaciones, colas y estadísticas en SQLite local. El inicio de sesión puede depender del almacén de credenciales del sistema y de los perfiles CLI separados. Los borradores en memoria pueden desaparecer cuando se cierra la vista.

Para preservar el inicio de sesión durante una actualización, haga una copia de seguridad por separado de la lista de cuentas, las directivas de conexión y el material de autenticación apropiado para cada método de inicio de sesión. Proteja la copia de seguridad, excluya conversaciones y pruebe la restauración fuera del perfil de trabajo. Mantenga intacta la instalación original si falla la verificación. Las sesiones revocadas pueden requerir un nuevo inicio de sesión.

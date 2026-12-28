# Trabajar con archivos de proyecto

## Elige la carpeta y el modelo

Usa el control de carpetas junto al botón de chat nuevo. Comience en un directorio vacío, subcarpeta o Git checkout. La extensión mantiene la subcarpeta que eligió y deja la creación del repositorio a usted. Elige una carpeta para un nuevo chat. Después de que comience el trabajo, al cambiar de carpeta se abre una pestaña separada y se dejan intactos la tarea original y el borrador.

Elija un modelo disponible y el nivel de razonamiento si es compatible. Las opciones de proveedores pueden diferir. Vuelva a comprobar el razonamiento después de cambiar modelos. En un chat compatible, `/status` muestra la configuración de ejecución.

## Elija el acceso

| Modo | Adecuado para: |
| --- | --- |
| **Solo lectura** | Exploración del código y planificación de cambios |
| **Espacio de trabajo** | Ediciones de proyecto con solicitudes de permiso para revisión |
| **Acceso completo** | Tareas de confianza que requieren comandos o archivos fuera del proyecto. Los mensajes ordinarios pueden ser omitidos |

En un chat local Codex o Claude Code, utilice el control de acceso junto al compositor o ingrese `/permissions read-only`, `/permissions write` o `/permissions full-access`. Cambiar el acceso durante una ejecución interrumpe el paso actual y reanuda la tarea con los nuevos permisos. Las acciones anteriores siguen en vigor. La reanudación puede usar cuota.

Los perfiles API tienen [Obtener permisos adicionales](api.md). Con ACP el programa instalado controla el acceso. El piloto automático solo gestiona las solicitudes que realmente llegan al chat.

## Ejemplo de corrección con un resultado verificable

1. Use `git status --short` en una comprobación de prueba para registrar cambios pendientes. Comience con **Solo lectura**.
2. Pregunta “Encuentra la función de exportación CSV. Explica qué sucede con una coma dentro de un nombre de producto y sugiere una prueba mínima”. Verifica la ruta y la función en el proyecto.
3. Revise el plan y cambie a **Espacio de trabajo**. Pide una prueba de regresión con `Coffee, whole bean`, una reproducción y una corrección. Revise el comando de prueba sugerido por separado.
4. Usa `/diff` o la vista Git del editor. Compruebe que el análisis de la CSV produce un solo campo que contiene la coma y que las pruebas existentes pasan. Compare los archivos modificados con el paso uno.

Utilice la [Cola de chat](queue.md) para ediciones dependientes en una salida. Elija carpetas de trabajo separadas para trabajo independiente. Guarde los cambios que necesite en el árbol de trabajo antes de eliminar una tarea antigua.

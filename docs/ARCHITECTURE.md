# Arquitectura

## Captura y visualización separadas

El frontend consume `attributes.snapshot` de una entidad de HA. No publica MQTT
al montar la tarjeta, cambiar filtros o mover nodos. Una actualización solicitada
expresamente llama a un script compartido; el resultado anterior sigue visible.

El generador de configuración utiliza dos scripts, un receptor MQTT y dos sensores
de diagnóstico por discovery. El controlador incluye mode:single, cooldown
persistido (300 segundos), timeout (240 segundos) y transacciones correlacionadas.
Publica la petición raw de Z2M sin retención, QoS 0 y sin reintentos automáticos.
Solo una respuesta válida de la transacción activa puede reemplazar el snapshot.
Errores conservan el mapa anterior y cambian el estado de adquisición separado.

El snapshot se publica en un topic propio retenido. La hora registrada pertenece
a su adquisición, no a cuando un navegador lo abre. No hay escaneos periódicos
programados. El bloqueo cubre este controlador, no peticiones de otros clientes.

## Semántica de la malla

La normalización conserva tipos desconocidos, relaciones padre/hijo reportadas,
conflictos y enlaces de vecindad. No escoge un padre por el mayor LQI ni conecta
un nodo al coordinador por defecto. Los enlaces incompletos no se inventan.
No se representan como hechos rutas activas de mensajes deducidas de proximidad.

Los hallazgos incluyen evidencia y límites. No hay una puntuación global de salud.
LQI inferior a 50 es solo un umbral orientativo; requiere contraste con fabricante,
dirección, comportamiento y varias capturas. Consultas LQI fallidas no son offline.

## Disposición manual

La distribución por router acerca los finales a su padre reportado; los casos
sin evidencia quedan aparte. La alternativa por roles sigue disponible.
Los nombres se muestran por defecto, con saltos de línea y colocación de etiquetas.
La selección permite resaltar o aislar una rama con sus ancestros reportados.

El arrastre convierte coordenadas mediante la matriz SVG y repinta usando
requestAnimationFrame. Los extremos de las líneas siempre usan la posición
actual de sus IDs. Mover nodos no cambia la topología ni manda comandos a dispositivos.

Las posiciones se guardan en localStorage por usuario, red/coordinador, entidad y
distribución. Se valida formato, finitud, rango y tamaño antes de aplicarlas.
El almacenamiento es del navegador, no una sincronización entre equipos. Reset
se puede deshacer en la sesión; capturas nuevas conservan las posiciones fijadas.

## Límites

El modelo acepta hasta 2000 nodos y 20000 enlaces; son límites de entrada, no
rendimiento certificado. El layout y la accesibilidad de redes grandes requieren
validación adicional. No se oculta la antigüedad de una captura ni se equipara una
configuración válida con funcionamiento físico comprobado.

El filtrado de Recorder depende de cada instalación. Si se aumenta la frecuencia
de capturas, revisar la retención de atributos grandes. El historial persistente,
las series de entregas/LQI y el editor visual siguen pendientes. Los metadatos
HACS están preparados; su instalación real requiere una release publicada.

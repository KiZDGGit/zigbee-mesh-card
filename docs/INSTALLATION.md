# Instalación e integración

La tarjeta está en desarrollo. Su frontend es autónomo; la integración con una
red real requiere MQTT en Home Assistant y la API raw networkmap de Zigbee2MQTT.
El recolector utiliza sintaxis de scripts/automatizaciones de HA 2026.12; versiones
anteriores no están certificadas. No se incluye ningún acceso remoto ni token.

## 1. Construir y registrar la tarjeta

```sh
npm ci
npm run build
```

Copia `dist/zigbee-mesh-card.js` a `www/zigbee-mesh-card.js` dentro del directorio
de configuración de HA. Registra `/local/zigbee-mesh-card.js?v=0.3.0` como recurso
JavaScript module desde la configuración de dashboards. Recarga el navegador
después de actualizar un custom element ya cargado.

## 2. Revisar la configuración nativa generada

`dist/collector/` contiene:

- `scripts.yaml`: controlador de captura y procesador de respuesta.
- `automations.yaml`: receptor del topic bridge/response/networkmap.
- `manifest.json`: temas, discovery de sensores, tiempos y entidades previstas.

Los archivos `.yaml` usan el subconjunto JSON válido de YAML. El código generador
está en `src/collector.js`; permite cambiar namespace, baseTopic, cooldown y timeout.
Los valores predeterminados son `zigbee_mesh`, `zigbee2mqtt`, 300 y 240 segundos.
Si cambias el namespace, revisa también los IDs de la tarjeta y discovery.

Integra los archivos respetando la estructura existente de HA. Se pueden usar
includes etiquetados para separar los scripts y la automatización. No reemplaces
tus scripts o automatizaciones actuales por estos archivos. Valida la configuración
y aplica las recargas apropiadas cuando los controladores afectados estén inactivos.

## 3. Crear los sensores MQTT

El array `discovery` del manifiesto contiene dos elementos. Para cada uno, publica
`payload` serializado como JSON en su `topic`, con retain true y QoS 1, usando
`mqtt.publish` o un cliente MQTT de confianza. No añadas credenciales a este repo.

Los IDs solicitados son `sensor.zigbee_mesh_snapshot` y
`sensor.zigbee_mesh_acquisition`. Comprueba los IDs realmente asignados, ya que HA
puede añadir sufijos si ya existen entidades. Con esos predeterminados funcionan
los scripts generados; si hay conflicto, resuélvelo antes de iniciar una captura.

El receptor de respuestas debe estar activo antes de llamar a
`script.zigbee_mesh_capture`. La primera llamada publica el estado scanning y
solicita una captura. No ejecutes capturas repetidas al esperar la respuesta.

## 4. Añadir la tarjeta

Usa la configuración del README. La entidad snapshot debe contener el contrato v1;
un raw de Z2M sin envoltura ni fecha de adquisición no es suficiente.
La disponibilidad mostrada pertenece a la captura, salvo que un productor aporte
un enriquecimiento explícito. Roles y padres ausentes permanecen desconocidos.

Prueba el despliegue en un entorno controlado, conserva copias y registra un plan
de retirada. La publicación retained persiste hasta reemplazar o borrar sus topics;
desinstalar solo el JavaScript no elimina scripts, discovery ni snapshots.

No hay un instalador automático universal ni soporte HACS en esta versión.

# Preparar una publicación

Este repositorio solo incluye código, configuración genérica y datos sintéticos.
No contiene herramientas de acceso a una instalación concreta ni requiere estar
dentro de otro workspace. Mantener esa separación en futuras contribuciones.

Antes de publicar una nueva versión:

```sh
npm ci
npm test
npm run build
npm run test:browser
npm run screenshots
npm run audit:public
```

Guarda los cambios revisados en un commit y ejecuta `npm run package` (Git y
Python 3 son necesarios solo al preparar la distribución). Genera en `release/`:

- `zigbee-mesh-card.js`, que HACS obtiene como asset JavaScript.
- `zigbee-mesh-card-<versión>-install.zip`, listo para copiar en HA.
- `zigbee-mesh-card-<versión>-source.zip`, fuente exacta del commit compilado.
- `SHA256SUMS`, para verificar los tres archivos anteriores.

Adjunta los cuatro archivos a una release etiquetada con la versión correspondiente.
`hacs.json` permite preparar un repositorio personalizado de tipo Dashboard;
la rama predeterminada se oculta porque no contiene el bundle compilado.
HACS solo gestiona la tarjeta: la guía documenta la instalación del paquete nativo.
Prueba la descarga HACS después de publicar antes de anunciarla como verificada.

Revisar el diff y los archivos preparados para Git; no añadir node_modules,
capturas reales, datos de browser, copias de HA, artefactos temporales o credenciales.
Las imágenes de docs/images se generan solo desde la demo, con fecha ficticia fija.

Distribuir el código fuente correspondiente junto a los artefactos de compilación
y conservar los avisos aplicables. La licencia y los créditos se documentan en
los archivos de la raíz del proyecto. El repositorio público es
`https://github.com/KiZDGGit/zigbee-mesh-card`. No hay un proceso automático de
publicación; preparar los artefactos no los sube por sí solo.

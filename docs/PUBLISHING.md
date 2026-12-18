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

Revisar el diff y los archivos preparados para Git; no añadir node_modules,
capturas reales, datos de browser, copias de HA, artefactos temporales o credenciales.
Las imágenes de docs/images se generan solo desde la demo, con fecha ficticia fija.

Distribuir el código fuente correspondiente junto a los artefactos de compilación
y conservar los avisos aplicables. La licencia y los créditos se documentan en
los archivos de la raíz del proyecto. No se ha configurado un destino remoto ni
un proceso automático de publicación en nombre de un propietario.

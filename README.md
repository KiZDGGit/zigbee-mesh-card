# Zigbee Mesh Card

Un mapa de tu red Zigbee para Home Assistant: conexiones reportadas, dispositivos
agrupados por router y posiciones que puedes ordenar a mano.

**Versión 0.3.0 · en desarrollo · interfaz en español.** Las imágenes y la demo
usan exclusivamente una red ficticia. No contienen datos de ninguna vivienda real.

![Vista general con dispositivos agrupados por router](docs/images/overview-light.png)

## Qué hace

- Distingue coordinador, routers, dispositivos finales y roles desconocidos.
- Agrupa los finales junto a su padre reportado, sin inventar conexiones ausentes.
- Permite arrastrar nodos: todos sus enlaces siguen unidos a ellos.
- Guarda la disposición en este navegador, por usuario, red, entidad y modo.
- Incluye deshacer, restablecer, búsqueda, filtros, zoom y vista por órbitas.
- Muestra nombres completos en varias líneas y permite aislar una rama.
- Separa parentescos, vecinos y conflictos; LQI es una pista, no una nota de salud.
- Lee la última captura guardada; abrir el mapa no inicia otro escaneo.
- Ofrece un generador de scripts y automatización nativos para captura MQTT
  compartida, con transacción, bloqueo, timeout y conservación del último resultado válido.

No representa el recorrido real de cada mensaje. Las posiciones son visuales,
no físicas. Un enlace ausente no demuestra que un dispositivo esté desconectado.

## Capturas

| Tema oscuro | Una rama seleccionada |
| --- | --- |
| ![Mapa en tema oscuro](docs/images/overview-dark.png) | ![Detalle de una rama con sus dispositivos](docs/images/router-branch.png) |

<details>
<summary>Vista móvil</summary>

<img src="docs/images/mobile.png" alt="Demo en pantalla móvil" width="390">

</details>

## Probar la demo

Node.js 22 o posterior:

```sh
npm ci
npm run build
npm run dev
```

Abre [la demo local](http://127.0.0.1:4174/demo/). El servidor escucha en loopback
y solo sirve los directorios públicos. «Simular captura» genera datos ficticios;
no conecta a Home Assistant, MQTT ni a una red Zigbee.

## Usar en Home Assistant

La tarjeta necesita una entidad que publique una captura con el contrato v1.
El generador produce una propuesta de configuración nativa bajo `dist/collector/`.
La integración requiere adaptar esa configuración a tu instalación.

```yaml
type: custom:zigbee-mesh-card
entity: sensor.zigbee_mesh_snapshot
acquisition_entity: sensor.zigbee_mesh_acquisition
refresh_script: script.zigbee_mesh_capture
cooldown_seconds: 300
title: Mi red Zigbee
```

Consulta [la instalación](docs/INSTALLATION.md) y el [contrato de datos](docs/DATA_CONTRACT.md).
No hay un instalador universal ni distribución HACS en esta versión.

## Desarrollo y comprobaciones

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
npm run screenshots
npm run audit:public
```

Si usas Chrome ya instalado, puedes seleccionar el canal mediante la variable
`PLAYWRIGHT_CHANNEL=chrome`. Las capturas son reproducibles, con fecha ficticia
fija y datos sintéticos; se generan desde el mismo componente que usa la tarjeta.

El bundle de ejecución no necesita librerías externas, CDN, fuentes remotas ni
credenciales. Playwright es una dependencia de desarrollo. Las posiciones se
guardan localmente y no se sincronizan entre navegadores.

## Uso y responsabilidades

El proyecto se ofrece sin garantías, en la medida permitida por la ley. Consulta
el [aviso de responsabilidad](DISCLAIMER.md) antes de usarlo con una red real.
La captura de topología puede reducir temporalmente la respuesta de Zigbee;
el usuario decide cuándo solicitarla. No se programan escaneos al abrir el mapa.

Documentación adicional: [arquitectura](docs/ARCHITECTURE.md),
[publicación](docs/PUBLISHING.md) y [créditos](NOTICE.md).

## Licencia y créditos

**[GNU GPL versión 3 o posterior](LICENSE)** (`GPL-3.0-or-later`). Puedes usar,
estudiar, modificar y redistribuir el proyecto conforme a esa licencia. Al
distribuir versiones derivadas se mantienen sus obligaciones de copyleft y de
código fuente correspondiente; no es una licencia de «solo atribución».

La atribución se dirige al proyecto **Zigbee Mesh Card**. Se reconoce por separado
la inspiración visual de [ha-connection-map-card](https://github.com/jlfernandezo/ha-connection-map-card).
No se añaden condiciones de atribución personal ni restricciones adicionales a la GPL.

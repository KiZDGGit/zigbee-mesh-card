# Zigbee Mesh Card

Un mapa de tu red Zigbee para Home Assistant: conexiones reportadas, dispositivos
agrupados por router y posiciones que puedes ordenar a mano.

**Versión 0.4.0 · en desarrollo · interfaz en español.** Las imágenes y la demo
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

Descarga el ZIP instalable de la [última release](https://github.com/KiZDGGit/zigbee-mesh-card/releases/latest): incluye la tarjeta compilada, un único
paquete nativo para crear los sensores y gestionar capturas, y un configurador
local opcional para cambiar el topic de Zigbee2MQTT sin instalar herramientas.
Requiere HA 2026.12+, MQTT con discovery y Zigbee2MQTT.

1. Copia el paquete a `packages/` y la tarjeta a `www/`.
2. Activa el paquete, valida y reinicia HA.
3. Registra el recurso JavaScript, añade `card.yaml` al dashboard y solicita la primera captura.

La [guía de instalación](docs/INSTALLATION.md) explica cada paso, actualizaciones,
retirada y la alternativa HACS para el frontend. Añade
`https://github.com/KiZDGGit/zigbee-mesh-card` a HACS como repositorio personalizado
de tipo Dashboard; el recolector se instala con el paquete.

```yaml
type: custom:zigbee-mesh-card
entity: sensor.zigbee_mesh_snapshot
acquisition_entity: sensor.zigbee_mesh_acquisition
refresh_script: script.zigbee_mesh_capture
cooldown_seconds: 300
title: Mi red Zigbee
```

Consulta también el [contrato de datos](docs/DATA_CONTRACT.md).

## Desarrollo y comprobaciones

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
npm run screenshots
npm run audit:public
```

Para preparar una distribución desde un commit revisado y con Git limpio:
`npm run package` (requiere también Git y Python 3). Genera los archivos de release
en `release/`, con licencia, código fuente correspondiente y sumas SHA-256;
no publica ni instala en HA.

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

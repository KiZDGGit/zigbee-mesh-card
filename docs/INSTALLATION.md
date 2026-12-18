# Instalación sencilla

Necesitas Home Assistant 2026.12 o posterior, MQTT configurado con discovery
activado y Zigbee2MQTT conectado al mismo broker. El prefijo de discovery y el
mensaje de nacimiento MQTT se presuponen predeterminados (`homeassistant` y
`homeassistant/status`, payload `online`). No es compatible con ZHA.

## 1. Descargar y copiar

Descarga `zigbee-mesh-card-0.4.0-install.zip` de los archivos de la
[última release](https://github.com/KiZDGGit/zigbee-mesh-card/releases/latest) y
extráelo en tu ordenador. No necesitas Node.js, Python ni tokens en HAOS.
El ZIP contiene:

```text
packages/zigbee_mesh.yaml    Paquete nativo: scripts, receptor y discovery
www/zigbee-mesh-card.js     Tarjeta compilada
card.yaml                  Configuración de la tarjeta
configure.html             Configurador opcional, local y sin conexión
INSTALLATION.md             Esta guía
LICENSE / NOTICE.md / DISCLAIMER.md
```

Si el topic base de Z2M es `zigbee2mqtt`, utiliza los archivos incluidos.
Si lo cambiaste, abre `configure.html` con tu navegador, introduce el topic base
y descarga el paquete y la configuración de tarjeta personalizados. El navegador
solo genera archivos: no accede a HA ni instala nada. Puedes usarlo también para
cambiar el prefijo `zigbee_mesh`. Conserva el mismo prefijo en futuras actualizaciones.

Con File editor, Studio Code Server o Samba, copia el paquete a
`packages/zigbee_mesh.yaml` y la tarjeta a `www/zigbee-mesh-card.js`, dentro de
la carpeta de configuración de HA (la que contiene `configuration.yaml`). Crea
esas carpetas si no existen. Si generaste un paquete personalizado, utiliza su
nombre y no copies también el predeterminado.

## 2. Activar el paquete

Si todavía no cargas paquetes, añade dentro de `homeassistant:` en
`configuration.yaml`:

```yaml
homeassistant:
  packages:
    zigbee_mesh: !include packages/zigbee_mesh.yaml
```

Añade estas claves a los bloques existentes; no dupliques `homeassistant:` ni
`packages:` y conserva el resto de tu configuración. Si ya usas
`packages: !include_dir_named packages`, basta con copiar el archivo al directorio.
Si usas otra estructura, adapta el include según la
[documentación de paquetes de HA](https://www.home-assistant.io/docs/configuration/packages/).
Los archivos generados usan JSON, que también es YAML válido.

Conserva una copia de tu configuración, ejecuta la comprobación de configuración
de Home Assistant y, si pasa, reinicia HA para cargar el paquete por primera vez.
El paquete anuncia dos sensores mediante discovery MQTT al arrancar y al recibir
el mensaje de nacimiento predeterminado. Esto no solicita un escaneo Zigbee.

En Ajustes → Dispositivos y servicios → MQTT debe aparecer **Zigbee Mesh Card**.
Comprueba que sus entidades son `sensor.zigbee_mesh_snapshot` y
`sensor.zigbee_mesh_acquisition`. Si no aparecen, ejecuta
`script.zigbee_mesh_setup` desde Herramientas de desarrollador → Acciones.
Es normal que no tengan datos antes de la primera captura.

Si HA asigna sufijos como `_2`, existe un conflicto: resuelve los IDs antes de
capturar, ya que el recolector necesita los IDs previstos. Con otro prefijo,
usa los nombres correspondientes. Si has personalizado MQTT discovery o su
mensaje de nacimiento, adapta el paquete antes de instalarlo.

## 3. Añadir la tarjeta y solicitar la primera captura

En Ajustes → Paneles de control → Recursos (activa el modo avanzado de tu perfil
si es necesario), añade como **módulo JavaScript**:

```text
/local/zigbee-mesh-card.js?v=0.4.0
```

Edita el dashboard, añade una tarjeta Manual y pega el contenido de `card.yaml`.
Solicita la primera captura desde el botón de la tarjeta. El escaneo puede tardar
varios minutos; espera a que termine. Las aperturas posteriores leen el resultado
guardado, sin generar otro escaneo. No se programan capturas periódicas.

## Alternativa: HACS para la tarjeta

Añade `https://github.com/KiZDGGit/zigbee-mesh-card` en HACS → Repositorios
personalizados como tipo **Dashboard** y descarga la tarjeta de la release.
Comprueba el recurso que registra HACS y, si es necesario,
añade `/hacsfiles/zigbee-mesh-card/zigbee-mesh-card.js` como módulo JavaScript
(la carpeta corresponde al nombre real del repositorio).

Con esta opción no copies `www/zigbee-mesh-card.js` ni registres `/local/...`.
El paquete de los pasos 1–2 sigue siendo necesario: HACS gestiona el frontend,
no instala el recolector nativo. Evita cargar ambos recursos simultáneamente.
Los metadatos y el archivo de la release están preparados para HACS; falta probar
la instalación desde una instancia real. No está incluido en su catálogo predeterminado.
Referencia: [tarjetas en HACS](https://hacs.dev/docs/publish/plugin/).

## Actualización y retirada

Para actualizar, conserva el prefijo y topic originales. Revisa los cambios del
paquete antes de sustituirlo; no instales el paquete junto con los antiguos
includes separados de scripts y automatizaciones. Espera a que no haya captura
en curso, valida la configuración y reinicia si cambias el paquete. Actualiza el
JavaScript (o usa HACS), cambia su parámetro de versión y recarga el navegador.
HACS no actualiza automáticamente el paquete YAML.

Para retirar: elimina la tarjeta del dashboard, su recurso, el archivo JavaScript,
el include y el paquete; valida y reinicia. Para eliminar también los sensores
y los datos retenidos, publica payload vacío con retain true en los cuatro topics:

```text
homeassistant/sensor/zigbee_mesh_snapshot_v1/config
homeassistant/sensor/zigbee_mesh_acquisition_v1/config
zigbee_mesh/v1/snapshot
zigbee_mesh/v1/acquisition
```

Adapta los topics si cambiaste el prefijo. Borra estos retained una vez retirada
la automatización de discovery para que no vuelva a anunciar los sensores.

## Para desarrolladores

`npm ci && npm run build` genera `dist/install/` y los componentes individuales
en `dist/collector/`. Con Git limpio y los cambios revisados guardados en un
commit, `npm run package` prepara el ZIP instalable, el JavaScript para HACS, el
ZIP de código fuente correspondiente y `SHA256SUMS` en `release/`. Este comando
requiere Node.js 22+, Git y Python 3; no conecta ni publica en ningún servicio.

La generación y el configurador se verifican localmente con datos sintéticos.
El nuevo flujo de instalación completo aún requiere validación en una instancia
limpia de HA; generar un paquete no equivale a certificar su ejecución en HA.

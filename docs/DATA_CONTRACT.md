# Contrato snapshot v1

`normalizeSnapshot` consume este objeto, también usado en
`hass.states[entity_id].attributes.snapshot`:

```json
{
  "schema_version": 1,
  "id": "capture-unique-id",
  "captured_at": "2025-01-01T12:00:00Z",
  "source": "zigbee2mqtt",
  "synthetic": true,
  "scan": {"status": "partial", "routes": false},
  "topology": {
    "nodes": [
      {"ieeeAddr": "demo-c", "friendlyName": "Coordinador", "type": "Coordinator"},
      {"ieeeAddr": "demo-r", "friendlyName": "Repetidor", "type": "Router"},
      {"ieeeAddr": "demo-e", "friendlyName": "Sensor", "type": "EndDevice"}
    ],
    "links": [
      {"source": {"ieeeAddr": "demo-e"}, "target": {"ieeeAddr": "demo-r"},
       "relationship": 1, "lqi": 170}
    ]
  }
}
```

Los `demo-*` son identificadores ficticios. El productor envuelve
`bridge/response/networkmap.data.value` como topology y añadirá la fecha real.
La tarjeta nunca pone una fecha nueva a datos viejos. `id` debe ser único por
adquisición; si falta se usa captured_at. `synthetic` debe ser true en fixtures.

## Semántica

- `source` del enlace es el vecino; `target` es quien lo reporta en su tabla.
- relationship 1: source es hijo de target; relationship 0: source es padre de target.
- Otras relaciones se conservan como vecindad, sin inferir un padre por mejor LQI.
- Un candidato padre debe estar presente y tener rol Router o Coordinator.
- Si hay varios padres candidatos, estado conflict y padre null.
- Si no hay evidencia suficiente, estado unknown y padre null.
- El padre del coordinador no aplica; la UI lo expresa así.
- lqi tiene que ser un número finito 0–255; ausencia o tipo incorrecto es null.
  linkquality se acepta como nombre heredado; cero sigue siendo un valor válido.
- Los enlaces sin extremo presente o hacia sí mismos no se dibujan, pero sus índices
  quedan en rejectedLinks para diagnóstico. No se completan inventando nodos.

Los nodos admiten opcionales raw definition/modelID, manufacturerName y lastSeen.
Enriquecimiento futuro opcional: area, powerSource, availability (online/offline).
En ausencia de esos datos la interfaz dice «no informado» o «sin dato».
No convertir silenciosamente un rol ausente en EndDevice.

Campos de diagnóstico normalizados: devices, links, parents, rejectedLinks y scan.
El objeto original no se modifica. La última captura válida y sus hallazgos
permanecen disponibles ante una actualización inválida.

## Pendiente antes de v1 estable

Formalizar JSON Schema, validar tipo de campos opcionales, procedencia/fecha de
enriquecimientos, correlación transaction, tiempos/duración y esquema separado de
estado de adquisición. Si se añaden rutas de routing, distinguir next-hop/destino
de los enlaces de vecindad existentes; no interpretar routes como parentesco.

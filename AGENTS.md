# Project development

- This repository contains a Home Assistant card and a native MQTT collector generator.
- Use only synthetic fixtures in committed examples, tests and screenshots.
- Never commit credentials, real network captures, host addresses or user-specific paths.
- Preserve the distinction between reported parent relationships, neighbors and unknown data.
- Opening the card must never initiate a Zigbee network scan.
- Layout changes must not modify topology, device state or parent relationships.
- Run npm test, npm run build and npm run test:browser for relevant changes.
- Browser tests and screenshots must use the local demo, without external services.
- Keep licensing notices, attribution and disclaimer consistent when distributing builds.
- Do not deploy to a real Home Assistant instance or publish remotely without authorization.

# Project status

Public repository: https://github.com/KiZDGGit/zigbee-mesh-card
The first distribution is v0.4.0. Publishing is performed explicitly; build and
packaging scripts do not create remote repositories or releases.

## 0.4.0 — installation distribution

- `npm run build` generates the standalone card, collector components and `dist/install/`.
- The install tree contains one native HA package, card configuration, compiled
  frontend, an offline HTML configurator, instructions, license and notices.
- The setup script only publishes discovery configs. Startup and the default
  MQTT birth message can call setup; neither triggers a Zigbee network scan.
- Discovery templates are quoted inside a Jinja expression to preserve the inner
  MQTT value templates when HA executes setup.
- `npm run package` requires a clean committed Git tree, Git and Python 3.
  It builds an install ZIP from an explicit file list, a corresponding source
  ZIP from HEAD, a JavaScript asset and checksums. Artifacts stay ignored.
- HACS metadata expects a published JavaScript release asset. No remote or release
  is created by these scripts. HACS manages the frontend, not the native package.
- Unit and browser checks use synthetic data only. The new combined package and
  HACS installation still need end-to-end testing against a clean HA instance and
  an actual published repository. Do not equate local generation with that validation.
- The README and installation guide document prerequisites, package includes,
  custom topics, entity ID conflicts, updating and removal of retained data.

// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Zigbee Mesh Card contributors
import {existsSync} from 'node:fs';
import {chromium} from '@playwright/test';

// Prefer Playwright's browser. A standard Chrome installation is an optional fallback.
export const browserChannel=process.env.PLAYWRIGHT_CHANNEL||
  (!existsSync(chromium.executablePath())&&process.platform==='darwin'&&
   existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')?'chrome':undefined);

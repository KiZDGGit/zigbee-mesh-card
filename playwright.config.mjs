import {defineConfig} from '@playwright/test';
import {browserChannel} from './scripts/browser.mjs';
export default defineConfig({
  testDir:'./tests',testMatch:'*.spec.mjs',workers:1,
  use:{baseURL:'http://127.0.0.1:4174',channel:browserChannel,
    headless:true,viewport:{width:1440,height:1100},reducedMotion:'reduce'},
  webServer:{command:'npm run dev',url:'http://127.0.0.1:4174/demo/',reuseExistingServer:!process.env.CI,timeout:15000},
});

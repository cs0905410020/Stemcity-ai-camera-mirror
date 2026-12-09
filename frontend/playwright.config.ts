import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'./e2e',timeout:45000,workers:1,
  reporter:[['list'],['json',{outputFile:process.env.MIRROR_QA_DEV==='1'?'../reports/testing/raw/playwright-dev.json':'../reports/testing/raw/playwright.json'}]],
  outputDir:'../reports/testing/raw/browser-artifacts',
  use:{baseURL:'http://127.0.0.1:4091',trace:'retain-on-failure',screenshot:'only-on-failure'},
  webServer:[
    {command:'.\\.venv\\Scripts\\python.exe scripts/qa_server.py',cwd:'../backend',url:'http://127.0.0.1:8000/api/v1/health',reuseExistingServer:false,timeout:60000},
    {command:process.env.MIRROR_QA_DEV==='1'?'npm run dev':'npm run start',url:'http://127.0.0.1:4091',reuseExistingServer:false,timeout:60000},
  ],
});

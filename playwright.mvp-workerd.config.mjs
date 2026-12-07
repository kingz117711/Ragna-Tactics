import {defineConfig} from '@playwright/test';
const port=process.env.TEST_PORT||'5421',baseURL='http://127.0.0.1:'+port;
export default defineConfig({
 testDir:'./tests/browser',timeout:45000,workers:1,reporter:'list',outputDir:'browser-output',
 use:{baseURL,viewport:{width:390,height:840},browserName:'chromium',
  launchOptions:{executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH,args:['--disable-gpu','--no-zygote','--renderer-process-limit=1'],ignoreDefaultArgs:['--disable-dev-shm-usage']}},
 webServer:{command:'node scripts/serve.mjs',url:baseURL,env:{PORT:port},reuseExistingServer:false}
});

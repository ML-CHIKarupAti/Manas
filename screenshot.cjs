const { chromium } = require('playwright');
const { spawn } = require('child_process');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const server = spawn('npm', ['run', 'dev'], { shell: true });
  
  await new Promise(r => setTimeout(r, 2000));
  await page.goto('http://localhost:5173');
  await new Promise(r => setTimeout(r, 2000));
  await page.screenshot({ path: 'screenshot.png' });
  
  await browser.close();
  server.kill();
})().catch(console.error);

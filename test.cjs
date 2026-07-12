const { chromium } = require('playwright');
const { spawn } = require('child_process');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  page.on('console', msg => console.log('BROWSER_LOG:', msg.text()));
  page.on('pageerror', err => console.log('BROWSER_ERROR:', err));
  
  const server = spawn('npm', ['run', 'dev'], { shell: true });
  
  await new Promise(r => setTimeout(r, 2000));
  await page.goto('http://localhost:5173');
  
  // Wait to capture load errors or WebGL errors
  await new Promise(r => setTimeout(r, 3000));
  
  await browser.close();
  server.kill();
})().catch(console.error);

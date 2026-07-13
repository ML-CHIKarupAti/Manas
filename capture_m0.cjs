const { chromium } = require('playwright');
const { spawn } = require('child_process');

(async () => {
  console.log('Starting Vite on port 4000...');
  const server = spawn('npx', ['vite', '--port', '4000'], { shell: true, stdio: 'inherit' });
  
  await new Promise(r => setTimeout(r, 4000));
  
  console.log('Launching browser...');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  
  console.log('Navigating to http://localhost:4000...');
  await page.goto('http://localhost:4000');
  await new Promise(r => setTimeout(r, 2000));
  
  console.log('Switching to Mockup A...');
  await page.click('#m0-btn-a', { force: true });
  await new Promise(r => setTimeout(r, 1000));
  await page.screenshot({ path: 'C:\\Users\\mkarupat\\.gemini\\antigravity-ide\\brain\\0de3adf3-9041-40a8-b452-0bd7bfdf9f39\\mockup-a.png' });
  console.log('Saved mockup-a.png');

  console.log('Switching to Mockup B...');
  await page.click('#m0-btn-b', { force: true });
  await new Promise(r => setTimeout(r, 1000));
  await page.screenshot({ path: 'C:\\Users\\mkarupat\\.gemini\\antigravity-ide\\brain\\0de3adf3-9041-40a8-b452-0bd7bfdf9f39\\mockup-b.png' });
  console.log('Saved mockup-b.png');
  
  await browser.close();
  server.kill();
  console.log('Done.');
})().catch(err => {
  console.error(err);
  process.exit(1);
});

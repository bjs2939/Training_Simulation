import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { createServer, preview } from 'vite';

const executablePath = process.env.BROWSER_PATH;
if (!executablePath) throw new Error('Set BROWSER_PATH to the installed Chrome or Edge executable.');
const server = await createServer({
  server: { host: '127.0.0.1', port: 4191 },
  optimizeDeps: { include: ['@babylonjs/core/Engines/engineStore'] },
});
let production;
let browser;
try {
  await server.listen();
  production = await preview({ base: '/prototype/', preview: { host: '127.0.0.1', port: 4192 } });
  const devUrl = server.resolvedUrls.local[0];
  const prodUrl = production.resolvedUrls.local[0];
  console.log('Testing ' + devUrl + ' and ' + prodUrl);
  browser = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(20_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.location().url + ' ' + message.text());
  });
  await mkdir('artifacts', { recursive: true });

  await page.goto(devUrl);
  console.log('Development page loaded');
  await page.getByRole('button', { name: 'Start simulation' }).click();
  await page.waitForFunction(() => document.pointerLockElement?.id === 'room');
  await page.waitForFunction(() => !document.querySelector('#hud').hidden);
  const scene = await page.evaluateHandle(async () => ({
    ...(await import('/tests/browser-scene.ts')),
  }));
  const position = () => scene.evaluate(api => api.position());
  const aim = target => scene.evaluate((api, point) => api.aim(point), target);
  const pose = (position, target) => scene.evaluate((api, { position, target }) => api.pose(position, target), { position, target });

  const start = await position();
  await page.keyboard.down('w');
  try {
    await page.waitForFunction(async z => (await import('/tests/browser-scene.ts')).position()[2] > z + 3.5, start[2]);
    assert.ok((await position())[2] < 0.5);
  } finally {
    await page.keyboard.up('w');
  }
  assert.ok(Math.abs((await position())[1] - 1.68) < 0.04);
  await page.mouse.move(640, 400);
  const beforeLook = await scene.evaluate(api => api.rotation());
  await page.mouse.move(720, 415);
  await page.waitForFunction(async yaw => Math.abs((await import('/tests/browser-scene.ts')).rotation()[1] - yaw) > 0.005, beforeLook[1]);

  async function checkBarrier(position, target, lower, upper) {
    await pose(position, target);
    await page.keyboard.down('w');
    try {
      await page.waitForFunction(async bound => (await import('/tests/browser-scene.ts')).position()[2] > bound, lower);
      await page.waitForTimeout(440);
      const final = await scene.evaluate(api => api.position());
      assert.ok(final[2] < upper, `Barrier ends at z=${upper}, camera reached ${final.join(', ')}`);
    } finally {
      await page.keyboard.up('w');
    }
  }
  await checkBarrier([5.9, 1.68, 5.3], [5.9, 1.68, 6.5], 5.93, 6.10);
  await checkBarrier([0.24, 1.68, 1.1], [0.24, 1.68, 3.5], 2.10, 2.21);
  await pose([0.05, 1.68, -1.9], [0.73, 1.55, 3.33]);
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'artifacts/mechanical-room.png' });
  await pose([0.24, 1.68, 1.12], [0.24, 0.22, 2.48]);
  async function use(name, nextTitle) {
    await page.locator('#prompt').filter({ hasText: name }).waitFor();
    await page.keyboard.press('e');
    if (nextTitle) await page.getByRole('heading', { name: nextTitle }).waitFor();
  }
  await use('Read plate', 'Open the control cabinet');
  await pose([-2.67, 1.68, 1.18], [-2.67, 1.54, 3.29]);
  await use('Open cabinet', 'Enable the demo switch');
  await use('Switch ON', 'Open the demo valve');

  await pose([2.20, 1.68, 1.12], [2.20, 1.56, 2.86]);
  await use('Open valve', 'Read the pressure gauge');
  await aim([2.20, 2.59, 2.86]);
  await use('Read pressure');
  await page.getByRole('heading', { name: 'Exercise complete' }).waitFor();
  await page.getByText('100%', { exact: true }).waitFor();
  await page.getByText('5/5', { exact: true }).waitFor();
  await page.getByText('Passed · Simulated pressure · 36 psi.', { exact: true }).waitFor();
  await page.screenshot({ path: 'artifacts/completion.png' });
  await page.getByRole('button', { name: 'Start a new session' }).click();
  await page.getByRole('button', { name: 'Start simulation' }).waitFor();
  assert.deepEqual(errors, []);
  console.log('Development build: startup, pointer lock, mouse look, WASD, gravity, wall and skid collisions, five objectives, 100% summary and restart.');

  await page.goto(prodUrl);
  await page.getByRole('button', { name: 'Start simulation' }).click();
  await page.getByRole('heading', { name: 'Identify the pump' }).waitFor();
  await page.evaluate(() => document.exitPointerLock());
  await page.getByRole('heading', { name: 'Session paused' }).waitFor();
  await page.getByRole('button', { name: 'Restart session' }).click();
  await page.getByRole('button', { name: 'Start simulation' }).waitFor();
  assert.deepEqual(errors, []);
  console.log('Production build: nested-path startup, pointer lock, pause and reset.');
} finally {
  await browser?.close();
  await server.close();
  if (production) {
    production.httpServer.closeAllConnections();
    await new Promise(resolve => production.httpServer.close(resolve));
  }
}

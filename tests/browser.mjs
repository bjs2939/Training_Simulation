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
  page.setDefaultTimeout(60_000);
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
  await page.close();

  const sidebar = await browser.newPage({ viewport: { width: 800, height: 650 } });
  sidebar.setDefaultTimeout(60_000);
  await sidebar.addInitScript(() => {
    HTMLCanvasElement.prototype.requestPointerLock = () =>
      Promise.reject(new DOMException('Pointer lock blocked', 'NotAllowedError'));
  });
  await sidebar.goto(devUrl, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await sidebar.getByRole('button', { name: 'Start simulation' }).click();
  await sidebar.getByText('Click and drag to look').waitFor();
  const sidebarScene = await sidebar.evaluateHandle(async () => ({
    ...(await import('/tests/browser-scene.ts')),
  }));
  const yaw = await sidebarScene.evaluate(api => api.rotation()[1]);
  await sidebar.mouse.move(400, 340);
  await sidebar.mouse.down();
  await sidebar.mouse.move(565, 370, { steps: 6 });
  await sidebar.mouse.up();
  await sidebar.waitForFunction(async yaw => Math.abs((await import('/tests/browser-scene.ts')).rotation()[1] - yaw) > 0.025, yaw);
  await sidebar.keyboard.down('Shift');
  await sidebar.keyboard.down('ArrowUp');
  try {
    await sidebar.waitForFunction(async () => (await import('/tests/browser-scene.ts')).position()[2] > -3.5);
  } finally {
    await sidebar.keyboard.up('ArrowUp');
    await sidebar.keyboard.up('Shift');
  }
  await sidebar.keyboard.press('Escape');
  await sidebar.getByRole('heading', { name: 'Session paused' }).waitFor();
  await sidebar.getByRole('button', { name: 'Resume simulation' }).click();
  await sidebar.getByText('Click and drag to look').waitFor();
  await sidebar.close();
  console.log('Blocked mouse capture: drag look, Shift + arrows, Escape and resume.');

  const mobile = await browser.newPage({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
  mobile.setDefaultTimeout(60_000);
  await mobile.goto(devUrl, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await mobile.getByRole('button', { name: 'Start simulation' }).tap();
  const pad = await mobile.getByRole('img', { name: 'Drag the joystick to walk and strafe' }).boundingBox();
  const cdp = await mobile.context().newCDPSession(mobile);
  const touch = (type, points = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  await touch('touchStart', [{ x: pad.x + pad.width / 2, y: pad.y + 12, id: 1 }]);
  await mobile.waitForFunction(async () => (await import('/tests/browser-scene.ts')).position()[2] > -4);
  await touch('touchEnd');
  const mobileScene = await mobile.evaluateHandle(async () => ({
    ...(await import('/tests/browser-scene.ts')),
  }));
  const mobileYaw = await mobileScene.evaluate(api => api.rotation()[1]);
  await touch('touchStart', [{ x: 210, y: 400, id: 2 }]);
  await touch('touchMove', [{ x: 325, y: 410, id: 2 }]);
  await touch('touchEnd');
  await mobile.waitForFunction(async yaw => Math.abs((await import('/tests/browser-scene.ts')).rotation()[1] - yaw) > 0.05, mobileYaw);
  await mobileScene.evaluate(api => api.pose([0.24, 1.68, 1.12], [0.24, 0.22, 2.48]));
  await mobile.getByRole('button', { name: 'Interact' }).tap();
  await mobile.getByRole('heading', { name: 'Open the control cabinet' }).waitFor();
  await mobile.getByRole('button', { name: 'Pause' }).tap();
  await mobile.getByRole('heading', { name: 'Session paused' }).waitFor();
  console.log('Mobile emulation: joystick, swipe look, Interact and Pause.');
} finally {
  await browser?.close();
  await server.close();
  if (production) {
    production.httpServer.closeAllConnections();
    await new Promise(resolve => production.httpServer.close(resolve));
  }
}

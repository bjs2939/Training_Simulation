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
  await pose([0, 1.68, -2.8], [0, 1.55, 2]);
  await page.keyboard.press('f');
  await page.waitForFunction(api => api.technician().visible, scene);
  const technicianHeight = await scene.evaluate(api => api.technicianReady());
  assert.ok(technicianHeight > 1.2 && technicianHeight < 2.2, 'Rendered technician height: ' + technicianHeight);
  await page.keyboard.down('w');
  try {
    await page.waitForFunction(api => api.technician().clip === 'Walking', scene);
    await page.screenshot({ path: 'artifacts/third-person.png' });
    await page.keyboard.down('Shift');
    await page.waitForFunction(api => api.technician().clip === 'Running', scene);
  } finally {
    await page.keyboard.up('Shift');
    await page.keyboard.up('w');
  }
  await page.waitForFunction(api => !api.technician().clip, scene);
  await page.keyboard.press('f');
  assert.deepEqual(await scene.evaluate(api => api.technician()), {
    view: 'technician', visible: false, clip: undefined,
  });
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

  await page.getByLabel('Training demo').selectOption('electrical');
  await page.getByRole('heading', { name: 'Electrical troubleshooting' }).waitFor();
  await page.getByRole('button', { name: 'Start simulation' }).click();
  await page.getByRole('heading', { name: 'Identify the fault' }).waitFor();
  const cabinet = (x, y, z) => pose([x, 1.68, -2.4], [x, y, z]);
  const bench = (x, y, z) => pose([x, 1.68, -1.85], [x, y, z]);
  const prove = () => bench(-1.55, 1.31, -0.305);
  const fuse = () => cabinet(-4.31, 1.66, -0.24);
  await cabinet(-3.95, 1.48, -0.50);
  await use('Open cabinet');
  await page.getByRole('status').filter({ hasText: 'Access blocked' }).waitFor();
  await cabinet(-4.82, 2.39, -0.52);
  await use('Read work order', 'Isolate the equipment');
  await cabinet(-3.36, 2.07, -0.46);
  await use('Switch OFF');
  await use('Switch ON');
  await page.getByRole('status').filter({ hasText: 'Power restoration blocked' }).waitFor();
  await cabinet(-3.36, 1.38, -0.46);
  await use('Apply lock and tag', 'Prove the multimeter');
  await bench(-2.39, 1.49, -0.277);
  await use('Collect meter');
  await page.keyboard.press('2');
  await bench(-1.97, 1.22, -0.38);
  await use('Measure resistance');
  await page.locator('#meter-reading').getByText('4.7 Ω', { exact: true }).waitFor();
  await prove();
  await use('Check meter');
  await page.locator('#meter-reading').getByText('MODE ERROR', { exact: true }).waitFor();
  await page.keyboard.press('1');
  await use('Check meter', 'Verify absence of voltage');
  await page.locator('#meter-reading').getByText('12.0 V', { exact: true }).waitFor();
  await cabinet(-3.95, 1.48, -0.50);
  await use('Open cabinet');
  await cabinet(-4.99, 1.75, -0.218);
  await use('Measure simulated voltage');
  await page.locator('#meter-reading').getByText('0.0 V', { exact: true }).waitFor();
  await fuse();
  await use('Test fuse');
  await page.getByRole('status').filter({ hasText: 'Fuse access blocked' }).waitFor();
  await prove();
  await use('Check meter', 'Diagnose the fuse');
  await fuse();
  await use('Test fuse');
  await page.getByRole('alert').filter({ hasText: 'Fuse test blocked' }).waitFor();
  await page.keyboard.press('v');
  assert.equal(await page.getByRole('button', { name: 'Resistance mode' }).getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('v');
  assert.equal(await page.getByRole('button', { name: 'Continuity mode' }).getAttribute('aria-pressed'), 'true');
  await use('Test fuse', 'Replace the defective fuse');
  await page.locator('#meter-reading').getByText('OL · OPEN', { exact: true }).waitFor();
  await page.screenshot({ path: 'artifacts/electrical-demo.png' });
  await use('Remove fuse');
  await bench(-0.89, 1.23, -0.35);
  await use('SIM-F1 cartridge');
  await page.getByRole('status').filter({ hasText: 'Replacement rejected' }).waitFor();
  await bench(-0.58, 1.23, -0.35);
  await use('SIM-F2 cartridge');
  await fuse();
  await use('Install selected fuse', 'Restore the equipment');
  await pose([-4.45, 1.68, -1.55], [-5.65, 1.48, -1.24]);
  await use('Close cabinet');
  await cabinet(-3.36, 0.96, -0.46);
  await use('Complete simulation checklist');
  await cabinet(-3.36, 1.38, -0.46);
  await use('Remove lock and tag');
  await cabinet(-3.36, 2.07, -0.46);
  await use('Switch ON', 'Verify operation');
  await bench(0.93, 0.92, -0.26);
  await use('Verify motor operation');
  await page.getByRole('heading', { name: 'Exercise complete' }).waitFor();
  await page.getByText('8/8', { exact: true }).waitFor();
  await page.getByText('70%', { exact: true }).waitFor();
  await page.getByText('Passed · Motor running · Green indicator ON · Red fault cleared.', { exact: true }).waitFor();
  await page.screenshot({ path: 'artifacts/electrical-completion.png' });
  await page.getByRole('button', { name: 'Choose demo' }).click();
  await page.getByLabel('Training demo').selectOption('pump');
  await page.getByRole('heading', { name: 'Pump bay familiarization' }).waitFor();
  assert.deepEqual(errors, []);
  console.log('Electrical demo: all eight objectives, keyboard meter cycling, fuse warning, six blocked attempts and restored motor.');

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
  await sidebar.getByText('Move mouse over the room to look').waitFor();
  const sidebarScene = await sidebar.evaluateHandle(async () => ({
    ...(await import('/tests/browser-scene.ts')),
  }));
  const yaw = await sidebarScene.evaluate(api => api.rotation()[1]);
  await sidebar.mouse.move(400, 340);
  await sidebar.mouse.move(430, 345, { steps: 6 });
  await sidebar.waitForFunction(async yaw => Math.abs((await import('/tests/browser-scene.ts')).rotation()[1] - yaw) > 0.025, yaw);
  await sidebarScene.evaluate(api => api.aim([0.1, 1.68, 2]));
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
  await sidebar.getByText('Move mouse over the room to look').waitFor();
  await sidebar.evaluate(() => {
    Object.defineProperty(document, 'pointerLockElement', { configurable: true, value: document.querySelector('#room') });
    document.dispatchEvent(new Event('pointerlockchange'));
  });
  await sidebar.getByText('Move mouse over the room to look').waitFor({ state: 'hidden' });
  await sidebar.getByRole('heading', { name: 'Identify the pump' }).waitFor();
  await sidebar.close();
  console.log('Mouse capture fallback: button-free look, Shift + arrows, Escape, resume and late capture.');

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

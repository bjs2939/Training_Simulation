import './ui/style.css';
import { createWorld } from './engine/world.ts';
import { buildRoom } from './environment/room.ts';
import { standaloneReporter, type ResultReporter } from './integration/results.ts';
import { createPlayer } from './player/player.ts';
import { initialEquipment, TrainingSession } from './training/session.ts';
import { createInterface } from './ui/interface.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#room')!;
const ui = createInterface(document.querySelector<HTMLElement>('#app')!);

function startApplication(reporter: ResultReporter) {
  const { engine, scene } = createWorld(canvas);
  const player = createPlayer(scene);
  const equipment = initialEquipment();
  const room = buildRoom(scene, equipment);
  let session = new TrainingSession();
  let started = false;
  let active = false;
  let locking = false;

  function setActive(value: boolean) {
    if (active === value) return;
    active = value;
    if (active) {
      started = true;
      player.enable();
      ui.play();
    } else {
      player.disable();
      if (session.current) ui.pause(started);
    }
  }

  function lockError() {
    locking = false;
    ui.notice('Mouse capture is unavailable. Try again in a desktop browser or open the simulator in its own tab.');
  }

  document.addEventListener('pointerlockchange', () => {
    locking = false;
    const locked = document.pointerLockElement === canvas;
    if (locked && !session.current) document.exitPointerLock();
    setActive(locked && !!session.current);
  });
  document.addEventListener('pointerlockerror', lockError);
  window.addEventListener('blur', () => {
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  });

  async function requestLock() {
    if (locking || active || !session.current) return;
    locking = true;
    ui.notice('');
    try {
      await canvas.requestPointerLock();
    } catch {
      lockError();
    }
  }

  ui.launch.addEventListener('click', requestLock);
  canvas.addEventListener('click', requestLock);
  ui.speed.addEventListener('input', () => player.camera.speed = ui.speed.valueAsNumber);
  ui.sensitivity.addEventListener('input', () => player.camera.angularSensibility = 7200 / ui.sensitivity.valueAsNumber);

  function reset() {
    session = new TrainingSession();
    Object.assign(equipment, initialEquipment());
    player.reset();
    room.update(115);
    started = false;
    ui.notice('');
    ui.objective(session);
    ui.pause(false);
    ui.launch.focus();
  }
  ui.retry.addEventListener('click', reset);
  ui.restart.addEventListener('click', reset);

  window.addEventListener('keydown', event => {
    if (!active || event.repeat || event.code !== 'KeyE') return;
    const target = room.targets.aimedAt(scene, player.camera);
    if (!target) return;
    const detail = target.use();
    const feedback = session.interact(target.action, equipment);
    ui.objective(session);
    if (session.current) {
      ui.feedback(detail + ' ' + feedback);
      return;
    }
    const finished = session;
    const result = finished.result();
    setActive(false);
    document.exitPointerLock();
    ui.complete(result, finished.total, detail);
    Promise.resolve().then(() => reporter.report(result)).catch(() => {
      if (session === finished) ui.reportError();
    });
  });

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    ui.notice('Graphics context lost. Wait for it to recover, or reload the page if the problem persists.');
  });
  canvas.addEventListener('webglcontextrestored', () => ui.notice(''));
  ui.objective(session);
  room.update(115);
  engine.runRenderLoop(() => {
    const ms = engine.getDeltaTime();
    room.update(ms);
    scene.render();
    if (active) {
      session.tick(ms);
      const target = room.targets.aimedAt(scene, player.camera);
      ui.showPrompt(target?.name, target?.verb());
    }
  });
}

try {
  startApplication(standaloneReporter);
} catch (error) {
  console.error(error);
  ui.launch.disabled = true;
  ui.notice('The 3D room could not start. Use a desktop browser with WebGL enabled and reload.');
}

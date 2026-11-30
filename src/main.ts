import './ui/style.css';
import { createWorld } from './engine/world.ts';
import { buildRoom } from './environment/room.ts';
import { standaloneReporter, type ResultReporter } from './integration/results.ts';
import { createPlayer } from './player/player.ts';
import { initialEquipment, TrainingSession } from './training/session.ts';
import { createInterface } from './ui/interface.ts';
import { bindJoystick } from './ui/joystick.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#room')!;
const ui = createInterface(document.querySelector<HTMLElement>('#app')!);

function startApplication(reporter: ResultReporter) {
  const { engine, scene } = createWorld(canvas);
  const player = createPlayer(scene);
  const resetJoystick = bindJoystick(ui.joystick, player.steer);
  const coarsePointer = window.matchMedia('(pointer: coarse)');
  const equipment = initialEquipment();
  const room = buildRoom(scene, equipment);
  let session = new TrainingSession();
  let started = false;
  let active = false;
  let dragLook = false;
  let touch = coarsePointer.matches;
  let lockTimer: number | undefined;
  function updateSensitivity() {
    player.camera.angularSensibility = (touch ? 1440 : 7200) / ui.sensitivity.valueAsNumber;
  }

  function setActive(value: boolean, useDrag = false) {
    if (active === value) return;
    active = value;
    dragLook = useDrag;
    if (active) {
      started = true;
      updateSensitivity();
      player.enable();
      ui.play(dragLook, touch);
      canvas.focus();
    } else {
      resetJoystick();
      player.disable();
      if (session.current) ui.pause(started);
    }
  }

  function clearLockRequest() {
    window.clearTimeout(lockTimer);
    lockTimer = undefined;
  }

  function useDragLook() {
    if (lockTimer === undefined) return;
    clearLockRequest();
    if (session.current) setActive(true, true);
  }

  function pause() {
    clearLockRequest();
    setActive(false);
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  }

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    if (locked) {
      if (lockTimer === undefined || !session.current) {
        document.exitPointerLock();
        return;
      }
      clearLockRequest();
      setActive(true);
    } else if (!dragLook) {
      setActive(false);
    }
  });
  document.addEventListener('pointerlockerror', useDragLook);
  window.addEventListener('blur', pause);

  async function requestLock(event: MouseEvent) {
    if (lockTimer !== undefined || active || !session.current) return;
    touch = coarsePointer.matches || (event instanceof PointerEvent && event.pointerType === 'touch');
    ui.notice('');
    if (touch) {
      setActive(true, true);
      return;
    }
    const requestTimer = window.setTimeout(useDragLook, 750);
    lockTimer = requestTimer;
    try {
      await canvas.requestPointerLock();
    } catch {
      if (lockTimer === requestTimer) useDragLook();
    }
  }

  ui.launch.addEventListener('click', requestLock);
  canvas.addEventListener('click', requestLock);
  ui.speed.addEventListener('input', () => player.camera.speed = ui.speed.valueAsNumber);
  ui.sensitivity.addEventListener('input', updateSensitivity);
  ui.pauseButton.addEventListener('click', pause);
  ui.interactButton.addEventListener('click', interact);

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
    if (event.code === 'Escape' && (active || lockTimer !== undefined)) {
      pause();
      return;
    }
    if (!event.repeat && event.code === 'KeyE') interact();
  });

  function interact() {
    if (!active) return;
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
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    ui.complete(result, finished.total, detail);
    Promise.resolve().then(() => reporter.report(result)).catch(() => {
      if (session === finished) ui.reportError();
    });
  }

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    pause();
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

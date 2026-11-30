import './ui/style.css';
import { createWorld } from './engine/world.ts';
import { buildRoom } from './environment/room.ts';
import { standaloneReporter, type ResultReporter } from './integration/results.ts';
import { createPlayer } from './player/player.ts';
import { initialEquipment, TrainingSession } from './training/session.ts';
import { createInterface } from './ui/interface.ts';
import { bindJoystick } from './ui/joystick.ts';
import { ElectricalSession } from './training/electrical.ts';
import type { MeterMode } from './training/multimeter.ts';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

const canvas = document.querySelector<HTMLCanvasElement>('#room')!;
const ui = createInterface(document.querySelector<HTMLElement>('#app')!);

function startApplication(reporter: ResultReporter) {
  const { engine, scene } = createWorld(canvas);
  const player = createPlayer(scene);
  const resetJoystick = bindJoystick(ui.joystick, player.steer);
  const coarsePointer = window.matchMedia('(pointer: coarse)');
  const equipment = initialEquipment();
  let pumpSession = new TrainingSession();
  let electricalSession = new ElectricalSession();
  const room = buildRoom(scene, equipment, () => electricalSession);
  const electricalSelected = () => ui.demo.value === 'electrical';
  const currentSession = () => electricalSelected() ? electricalSession : pumpSession;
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
      if (currentSession().current) ui.pause(started);
    }
  }

  function clearLockRequest() {
    window.clearTimeout(lockTimer);
    lockTimer = undefined;
  }

  function useDragLook() {
    if (lockTimer === undefined) return;
    clearLockRequest();
    if (currentSession().current) setActive(true, true);
  }

  function pause() {
    clearLockRequest();
    setActive(false);
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  }

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    if (locked) {
      if (lockTimer === undefined || !currentSession().current) {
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
    if (lockTimer !== undefined || active || !currentSession().current) return;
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
  ui.bindMeterModes(selectMeterMode);

  function reset(focusLaunch = true) {
    pumpSession = new TrainingSession();
    electricalSession = new ElectricalSession();
    Object.assign(equipment, initialEquipment());
    player.reset();
    if (electricalSelected()) player.camera.setTarget(new Vector3(-3.7, 1.65, -0.35));
    room.update(115);
    room.electrical.show(electricalSelected());
    room.electrical.update(135);
    started = false;
    ui.notice('');
    ui.objective(currentSession());
    ui.meter();
    ui.pause(false);
    if (focusLaunch) ui.launch.focus();
  }
  ui.retry.addEventListener('click', () => reset());
  ui.restart.addEventListener('click', () => reset());
  ui.chooseDemo.addEventListener('click', () => {
    reset(false);
    ui.demo.focus();
  });
  ui.demo.addEventListener('change', () => reset(false));

  function selectMeterMode(mode: MeterMode) {
    if (!active || !electricalSelected() || !electricalSession.state.hasMeter) return;
    electricalSession.selectMode(mode);
    ui.meter(electricalSession.meter);
    canvas.focus();
  }

  const meterKeys = new Map<string, MeterMode>([
    ['Digit1', 'voltage'], ['Digit2', 'resistance'], ['Digit3', 'continuity'],
  ]);

  window.addEventListener('keydown', event => {
    if (event.code === 'Escape' && (active || lockTimer !== undefined)) {
      pause();
      return;
    }
    if (event.repeat) return;
    if (event.code === 'KeyE') interact();
    const mode = meterKeys.get(event.code);
    if (mode) selectMeterMode(mode);
  });

  function interact() {
    if (!active) return;
    const session = currentSession();
    let detail: string;
    if (electricalSelected()) {
      const target = room.electrical.targets.aimedAt(scene, player.camera);
      if (!target) return;
      detail = target.use();
      ui.meter(electricalSession.state.hasMeter ? electricalSession.meter : undefined);
    } else {
      const target = room.targets.aimedAt(scene, player.camera);
      if (!target) return;
      detail = target.use();
      const feedback = pumpSession.interact(target.action, equipment);
      if (session.current) detail += ' ' + feedback;
    }
    ui.objective(session);
    if (session.current) {
      ui.feedback(detail);
      return;
    }
    const finished = session;
    const result = finished.result();
    setActive(false);
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    ui.complete(result, finished.total, detail);
    Promise.resolve().then(() => reporter.report(result)).catch(() => {
      if (currentSession() === finished) ui.reportError();
    });
  }

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    pause();
    ui.notice('Graphics context lost. Wait for it to recover, or reload the page if the problem persists.');
  });
  canvas.addEventListener('webglcontextrestored', () => ui.notice(''));
  reset(false);
  engine.runRenderLoop(() => {
    const ms = engine.getDeltaTime();
    room.update(ms);
    if (electricalSelected()) room.electrical.update(ms);
    scene.render();
    if (active) {
      currentSession().tick(ms);
      const targets = electricalSelected() ? room.electrical.targets : room.targets;
      const target = targets.aimedAt(scene, player.camera);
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

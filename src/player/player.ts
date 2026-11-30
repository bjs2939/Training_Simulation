import '@babylonjs/core/Cameras/Inputs/freeCameraMouseInput';
import { UniversalCamera } from '@babylonjs/core/Cameras/universalCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';

export function createPlayer(scene: Scene) {
  const start = new Vector3(0.1, 1.68, -4.6);
  const camera = new UniversalCamera('technician', start.clone(), scene);
  camera.setTarget(new Vector3(0.3, 1.47, 3.5));
  const heading = camera.rotation.clone();
  camera.minZ = 0.04;
  camera.maxZ = 45;
  camera.inputs.removeByType('FreeCameraKeyboardMoveInput');
  camera.speed = 2.4;
  camera.angularSensibility = 2400;
  camera.inertia = 0;
  camera.ellipsoid = new Vector3(0.31, 0.84, 0.31);
  camera.ellipsoidOffset = new Vector3(0, 0, 0);
  camera.checkCollisions = true;
  const keys = new Set<string>();
  let enabled = false;
  window.addEventListener('keydown', event => {
    if (!enabled || !['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) return;
    event.preventDefault();
    keys.add(event.code);
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());
  function axis(positive: string, positiveArrow: string, negative: string, negativeArrow: string) {
    return Number(keys.has(positive) || keys.has(positiveArrow)) - Number(keys.has(negative) || keys.has(negativeArrow));
  }

  scene.onBeforeRenderObservable.add(() => {
    if (!enabled) return;
    const forward = axis('KeyW', 'ArrowUp', 'KeyS', 'ArrowDown');
    const right = axis('KeyD', 'ArrowRight', 'KeyA', 'ArrowLeft');
    const yaw = camera.rotation.y;
    const seconds = Math.min(scene.getEngine().getDeltaTime(), 50) / 1000;
    const distance = camera.speed * seconds / (Math.hypot(forward, right) || 1);
    camera.cameraDirection.set(
      (Math.sin(yaw) * forward + Math.cos(yaw) * right) * distance,
      0,
      (Math.cos(yaw) * forward - Math.sin(yaw) * right) * distance,
    );
  });
  return {
    camera,
    enable() {
      enabled = true;
      camera.applyGravity = true;
      camera.needMoveForGravity = true;
      camera.attachControl(false);
    },
    disable() {
      enabled = false;
      keys.clear();
      camera.applyGravity = false;
      camera.needMoveForGravity = false;
      camera.detachControl();
      camera.cameraDirection.setAll(0);
      camera.cameraRotation.set(0, 0);
    },
    reset() {
      camera.position.copyFrom(start);
      camera.rotation.copyFrom(heading);
    },
  };
}

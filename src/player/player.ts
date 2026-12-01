import { FreeCameraMouseInput } from '@babylonjs/core/Cameras/Inputs/freeCameraMouseInput';
import { UniversalCamera } from '@babylonjs/core/Cameras/universalCamera';
import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera';
import { Ray } from '@babylonjs/core/Culling/ray';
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
  camera.inputs.removeByType('FreeCameraTouchInput');
  const mouse = camera.inputs.attached.mouse;
  if (mouse instanceof FreeCameraMouseInput) mouse.touchEnabled = true;
  camera.speed = 4.8;
  camera.angularSensibility = 2400;
  camera.inertia = 0;
  camera.ellipsoid = new Vector3(0.31, 0.84, 0.31);
  camera.ellipsoidOffset = new Vector3(0, 0, 0);
  camera.checkCollisions = true;
  const chase = new TargetCamera('third-person camera', start.clone(), scene);
  chase.minZ = camera.minZ;
  chase.maxZ = camera.maxZ;
  chase.fov = 1.04;
  let thirdPerson = false;
  const previousPosition = start.clone();
  let avatar: Awaited<ReturnType<typeof import('./technician.ts').loadTechnician>>;
  let loadingAvatar: Promise<void> | undefined;
  const keys = new Set<string>();
  const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);
  let enabled = false;
  let touchRight = 0;
  let touchForward = 0;
  window.addEventListener('keydown', event => {
    if (!enabled || !movementKeys.has(event.code)) return;
    event.preventDefault();
    keys.add(event.code);
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());
  function axis(positive: string, positiveArrow: string, negative: string, negativeArrow: string) {
    return Number(keys.has(positive) || keys.has(positiveArrow)) - Number(keys.has(negative) || keys.has(negativeArrow));
  }

  scene.onBeforeRenderObservable.add(() => {
    const forward = enabled ? axis('KeyW', 'ArrowUp', 'KeyS', 'ArrowDown') + touchForward : 0;
    const right = enabled ? axis('KeyD', 'ArrowRight', 'KeyA', 'ArrowLeft') + touchRight : 0;
    const yaw = camera.rotation.y;
    const seconds = Math.min(scene.getEngine().getDeltaTime(), 50) / 1000;
    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const distance = camera.speed * (sprint ? 1.5 : 1) * seconds / Math.max(1, Math.hypot(forward, right));
    camera.cameraDirection.set(
      (Math.sin(yaw) * forward + Math.cos(yaw) * right) * distance,
      0,
      (Math.cos(yaw) * forward - Math.sin(yaw) * right) * distance,
    );
    if (thirdPerson) {
      // The controller still owns collisions and input while the chase camera renders.
      camera.update();
      const eye = camera.position;
      const facing = camera.rotation.y;
      const pitch = camera.rotation.x;
      const viewForward = new Vector3(Math.sin(facing) * Math.cos(pitch), -Math.sin(pitch), Math.cos(facing) * Math.cos(pitch));
      const shoulder = new Vector3(Math.cos(facing) * 0.65, 0.27, -Math.sin(facing) * 0.65);
      const offset = viewForward.scale(-3.15).addInPlace(shoulder);
      const distance = offset.length();
      const obstruction = scene.pickWithRay(new Ray(eye, offset.scale(1 / distance), distance),
        mesh => mesh.checkCollisions && mesh.isEnabled());
      const clearance = obstruction?.hit ? Math.max(0, obstruction.distance - 0.20) : distance;
      chase.position.copyFrom(eye).addInPlace(offset.scale(clearance / distance));
      chase.setTarget(eye.add(viewForward.scale(5)));
      if (avatar) {
        avatar.root.setEnabled(clearance > 0.65);
        avatar.root.position.copyFrom(eye);
        avatar.root.position.y -= 1.68;
        const dx = eye.x - previousPosition.x;
        const dz = eye.z - previousPosition.z;
        const moving = enabled && (forward !== 0 || right !== 0) && Math.hypot(dx, dz) > seconds * 0.12;
        avatar.root.rotation.y = moving ? Math.atan2(dx, dz) : facing;
        avatar.animate(moving ? (sprint ? 'run' : 'walk') : 'idle');
      }
    }
    previousPosition.copyFrom(camera.position);
  });
  return {
    camera,
    get view() { return thirdPerson ? chase : camera; },
    get thirdPerson() { return thirdPerson; },
    toggleView() {
      thirdPerson = !thirdPerson;
      scene.activeCamera = thirdPerson ? chase : camera;
      if (!thirdPerson) {
        avatar?.root.setEnabled(false);
        avatar?.animate('idle');
        return;
      }
      loadingAvatar ??= import('./technician.ts').then(async ({ loadTechnician }) => {
        avatar = await loadTechnician(scene);
      }).catch(error => {
        loadingAvatar = undefined;
        console.error('Could not load the technician model.', error);
      });
    },
    steer(right: number, forward: number) {
      touchRight = right;
      touchForward = forward;
    },
    enable(attachLookControls = true) {
      enabled = true;
      camera.applyGravity = true;
      camera.needMoveForGravity = true;
      if (attachLookControls) camera.attachControl(false);
    },
    disable() {
      enabled = false;
      keys.clear();
      touchRight = touchForward = 0;
      camera.applyGravity = false;
      camera.needMoveForGravity = false;
      camera.detachControl();
      camera.cameraDirection.setAll(0);
      camera.cameraRotation.set(0, 0);
    },
    reset() {
      if (thirdPerson) this.toggleView();
      camera.position.copyFrom(start);
      previousPosition.copyFrom(start);
      camera.rotation.copyFrom(heading);
    },
  };
}

import '@babylonjs/core/Collisions/collisionCoordinator';
import '@babylonjs/core/Culling/ray';
import { Engine } from '@babylonjs/core/Engines/engine';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';

export function createWorld(canvas: HTMLCanvasElement) {
  if (!Engine.isSupported()) throw new Error('This browser could not start WebGL.');
  const engine = new Engine(canvas, true, { stencil: true }, true);
  engine.setHardwareScalingLevel(Math.max(1, window.devicePixelRatio / 1.5));
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.10, 0.13, 0.14, 1);
  scene.ambientColor = new Color3(0.28, 0.31, 0.34);
  scene.collisionsEnabled = true;
  scene.gravity = new Vector3(0, -0.09, 0);
  const fill = new HemisphericLight('overhead bounce', new Vector3(0.1, 1, -0.4), scene);
  fill.intensity = 0.83;
  fill.groundColor = new Color3(0.25, 0.29, 0.32);
  for (const z of [-3, 3]) {
    const lamp = new PointLight('shop light', new Vector3(-1, 3.65, z), scene);
    lamp.diffuse = new Color3(0.86, 0.93, 1);
    lamp.intensity = 0.52;
    lamp.range = 12;
  }
  window.addEventListener('resize', () => engine.resize());
  return { engine, scene };
}

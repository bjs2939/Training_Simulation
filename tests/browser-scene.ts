import { EngineStore } from '@babylonjs/core/Engines/engineStore';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { UniversalCamera } from '@babylonjs/core/Cameras/universalCamera';

function camera() {
  return EngineStore.LastCreatedScene!.activeCamera as UniversalCamera;
}

export function position() { return camera().position.asArray(); }
export function rotation() { return camera().rotation.asArray(); }

export function pose(position: number[], target: number[]) {
  camera().position.copyFrom(Vector3.FromArray(position));
  aim(target);
}

export function aim(target: number[]) { camera().setTarget(Vector3.FromArray(target)); }

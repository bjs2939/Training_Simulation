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

export function technician() {
  const scene = EngineStore.LastCreatedScene!;
  return {
    view: scene.activeCamera?.name,
    visible: scene.getTransformNodeByName('technician avatar')?.isEnabled() ?? false,
    clip: scene.animationGroups.find(group => group.isPlaying)?.name,
  };
}

export async function technicianReady() {
  const scene = EngineStore.LastCreatedScene!;
  await scene.whenReadyAsync();
  const mesh = scene.getTransformNodeByName('technician avatar')?.getChildMeshes().find(child => child.getTotalVertices() > 0);
  if (!mesh) throw new Error('Technician mesh is unavailable.');
  mesh.refreshBoundingInfo(true, false);
  const { minimumWorld, maximumWorld } = mesh.getBoundingInfo().boundingBox;
  return maximumWorld.y - minimumWorld.y;
}

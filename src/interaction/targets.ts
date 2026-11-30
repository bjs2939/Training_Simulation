import type { AbstractMesh, Camera, Scene } from '@babylonjs/core';
import type { EquipmentAction } from '../training/session.ts';

export interface Target<Action extends string = EquipmentAction> {
  action: Action;
  name: string;
  verb: () => string;
  use: () => string;
  available?: () => boolean;
}

export class Targets<Action extends string = EquipmentAction> {
  private entries = new Map<AbstractMesh, Target<Action>>();

  add(target: Target<Action>, ...meshes: AbstractMesh[]) {
    for (const mesh of meshes) this.entries.set(mesh, target);
  }

  aimedAt(scene: Scene, camera: Camera): Target<Action> | undefined {
    const hit = scene.pickWithRay(camera.getForwardRay(3), mesh => mesh.isPickable && mesh.isEnabled());
    if (!hit?.pickedMesh) return;
    const target = this.entries.get(hit.pickedMesh);
    return target?.available?.() === false ? undefined : target;
  }
}

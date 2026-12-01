import type { AbstractMesh, Camera, Scene } from '@babylonjs/core';
import { Ray } from '@babylonjs/core/Culling/ray';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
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

  aimedAt(scene: Scene, camera: Camera, eye = camera.position): Target<Action> | undefined {
    const pickable = (mesh: AbstractMesh) => mesh.isPickable && mesh.isEnabled();
    const chaseDistance = Vector3.Distance(camera.position, eye);
    const hit = scene.pickWithRay(camera.getForwardRay(3 + chaseDistance), pickable);
    if (!hit?.pickedMesh) return;
    const target = this.entries.get(hit.pickedMesh);
    if (target && chaseDistance > 0 && hit.pickedPoint) {
      if (Vector3.Distance(eye, hit.pickedPoint) > 3) return;
      const bodyRay = Ray.CreateNewFromTo(eye, hit.pickedPoint);
      bodyRay.length += 0.015;
      const bodyHit = scene.pickWithRay(bodyRay, pickable)?.pickedMesh;
      if (bodyHit && this.entries.get(bodyHit) !== target) return;
    }
    return target?.available?.() === false ? undefined : target;
  }
}

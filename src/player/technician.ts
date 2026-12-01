/// <reference types="vite/client" />

import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import { ImportMeshAsync } from '@babylonjs/core/Loading/sceneLoader';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';

type Gait = 'idle' | 'walk' | 'run';

export async function loadTechnician(scene: Scene) {
  const { GLTFLoaderAnimationStartMode } = await import('@babylonjs/loaders/glTF');
  const asset = await ImportMeshAsync(import.meta.env.BASE_URL + 'models/technician.glb', scene, {
    pluginOptions: { gltf: { animationStartMode: GLTFLoaderAnimationStartMode.NONE } },
  });
  const walk = asset.animationGroups.find(clip => clip.name === 'Walking');
  const run = asset.animationGroups.find(clip => clip.name === 'Running');
  if (!walk || !run) {
    for (const mesh of asset.meshes) mesh.dispose();
    for (const clip of asset.animationGroups) clip.dispose();
    throw new Error('Technician GLB is missing its Walking or Running clip.');
  }

  const root = new TransformNode('technician avatar', scene);
  root.setEnabled(false);
  for (const mesh of asset.meshes) {
    if (!mesh.parent) mesh.parent = root;
    mesh.isPickable = false;
    mesh.checkCollisions = false;
  }

  let current: AnimationGroup | undefined;
  let previousGait: Gait | undefined;
  return {
    root,
    animate(gait: Gait) {
      if (gait === previousGait) return;
      previousGait = gait;
      current?.stop();
      current = gait === 'run' ? run : walk;
      current.start(gait !== 'idle');
      if (gait === 'idle') {
        // The supplied model has no idle clip. Hold a walking pose while stopped.
        current.goToFrame(walk.from);
        current.pause();
      }
    },
  };
}

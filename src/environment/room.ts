import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { Targets } from '../interaction/targets.ts';
import { pressure, type EquipmentState } from '../training/session.ts';

import { buildElectricalBay } from './electrical-bay.ts';
import type { ElectricalSession } from '../training/electrical.ts';

export function buildRoom(scene: Scene, state: EquipmentState, electricalSession: () => ElectricalSession) {
  const targets = new Targets();
  function material(name: string, color: string, shine = 0.13) {
    const result = new StandardMaterial(name, scene);
    result.diffuseColor = Color3.FromHexString(color);
    result.specularColor.setAll(shine);
    return result;
  }

  const concrete = material('concrete', '#82888A', 0.03);
  const floor = material('sealed aggregate', '#5D6668');
  const steel = material('galvanized steel', '#829998', 0.26);
  const dark = material('graphite steel', '#303C42');
  const black = material('rubber', '#151F24');
  const orange = material('safety orange', '#F38943');
  const blue = material('pump enamel', '#26738C', 0.32);
  const green = material('cabinet enamel', '#526761');
  const cream = material('dial backing', '#E4DCC8');
  const red = material('off', '#B84137');
  const lit = material('on', '#82E69A');
  lit.emissiveColor = Color3.FromHexString('#38794D');
  const tubeLight = material('diffuser', '#E9F7FF');
  tubeLight.emissiveColor.set(0.8, 0.89, 1);

  const noise = new DynamicTexture('concrete grain', 256, scene, true);
  const ctx = noise.getContext();
  let seed = 817;
  ctx.fillStyle = '#c4c4c4';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    ctx.fillStyle = seed & 16 ? '#b2b2b2' : '#d4d4d4';
    ctx.fillRect(seed >>> 24, (seed >>> 10) & 255, 2, 1);
  }
  noise.update();
  noise.uScale = 4;
  noise.vScale = 4;
  floor.diffuseTexture = concrete.diffuseTexture = noise;

  function box(name: string, x: number, y: number, z: number, w: number, h: number, d: number, mat: StandardMaterial, solid = false, parent?: TransformNode) {
    const mesh = CreateBox(name, { width: w, height: h, depth: d }, scene);
    mesh.parent = parent ?? null;
    mesh.position.set(x, y, z);
    mesh.material = mat;
    mesh.checkCollisions = solid;
    return mesh;
  }

  function pipe(name: string, from: Vector3, to: Vector3, diameter: number, mat = steel, solid = false) {
    const direction = to.subtract(from);
    const mesh = CreateCylinder(name, { diameter, height: direction.length(), tessellation: 24 }, scene);
    mesh.position.copyFrom(from.add(to).scale(0.5));
    mesh.rotationQuaternion = Quaternion.FromUnitVectorsToRef(Vector3.Up(), direction.normalize(), new Quaternion());
    mesh.material = mat;
    mesh.checkCollisions = solid;
    return mesh;
  }

  const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
  function plate(name: string, subtitle: string, x: number, y: number, z: number, width: number, height: number) {
    const tex = new DynamicTexture(name, { width: 512, height: 160 }, scene, true);
    const context = tex.getContext();
    context.fillStyle = '#17242a';
    context.fillRect(0, 0, 512, 160);
    context.fillStyle = '#f5a66b';
    context.fillRect(0, 0, 13, 160);
    context.fillStyle = '#f1f4ef';
    context.font = 'bold 54px monospace';
    context.fillText(name, 30, 70);
    context.fillStyle = '#a7bdc1';
    context.font = '25px monospace';
    context.fillText(subtitle, 32, 120);
    tex.update();
    const mat = material(name, '#FFFFFF', 0);
    mat.diffuseTexture = tex;
    mat.emissiveColor.setAll(0.44);
    const mesh = CreatePlane(name, { width, height }, scene);
    mesh.position.set(x, y, z);
    mesh.material = mat;
    return mesh;
  }

  box('floor', 0, -0.13, 0, 13, 0.26, 13, floor, true);
  box('ceiling', 0, 4.24, 0, 13, 0.22, 13, concrete, true);
  for (const side of [-1, 1]) {
    box('side wall', side * 6.5, 2.05, 0, 0.25, 4.1, 13, concrete, true);
    box('end wall', 0, 2.05, side * 6.5, 13, 4.1, 0.25, concrete, true);
    box('skirting', side * 6.33, 0.2, 0, 0.08, 0.4, 13, dark);
  }
  for (const x of [-6, -3, 0, 3, 6]) {
    box('expansion joint', x, 0.002, 0, 0.02, 0.004, 12.7, dark);
  }
  for (const z of [-6, -3, 0, 3, 6]) {
    box('expansion joint', 0, 0.004, z, 12.7, 0.004, 0.02, dark);
  }
  for (const z of [-3.4, 0.1, 3.7]) {
    box('ceiling beam', 0, 3.96, z, 13, 0.26, 0.23, dark);
    for (const x of [-3.6, 1.3]) {
      box('fixture', x, 3.78, z, 2.7, 0.14, 0.42, dark);
      box('light diffuser', x, 3.69, z, 2.53, 0.05, 0.29, tubeLight);
    }
  }
  box('service door frame', -4.9, 1.29, 6.27, 1.72, 2.58, 0.19, dark, true);
  box('service door', -4.9, 1.23, 6.13, 1.51, 2.44, 0.12, green, true);
  box('door push bar', -4.9, 1.12, 6.03, 1.17, 0.08, 0.11, steel);
  plate('SERVICE', 'MECHANICAL ACCESS', -4.9, 2.77, 6.32, 1.55, 0.37);
  plate('PUMP BAY', 'MECHANICAL SYSTEMS LAB', 0, 3.1, 6.33, 3.35, 0.73);
  for (let i = 0; i < 31; i++) {
    const mark = box('bay boundary', -4.4 + i * 0.30, 0.013, 1.2, 0.18, 0.011, 0.11, orange);
    mark.rotation.y = -0.55;
  }

  // Cabinet shell and hinged door leave the switch physically occluded when closed.
  const cx = -2.9;
  const cz = 3.33;
  box('cabinet backing', cx, 1.56, cz + 0.24, 1.55, 2.03, 0.13, green, true);
  for (const offset of [-0.74, 0.74]) box('cabinet side', cx + offset, 1.56, cz, 0.08, 2.03, 0.55, green, true);
  for (const y of [0.55, 2.57]) box('cabinet cap', cx, y, cz, 1.56, 0.09, 0.58, dark, true);
  box('cabinet pedestal', cx, 0.27, cz + 0.05, 1.36, 0.54, 0.45, dark, true);
  const hinge = new TransformNode('cabinet hinge', scene);
  hinge.position.set(cx - 0.75, 0, cz - 0.31);
  const door = box('cabinet door', 0.75, 1.56, 0, 1.50, 1.99, 0.09, green, true, hinge);
  const handle = box('handle', 1.30, 1.51, -0.084, 0.11, 0.33, 0.09, orange, false, hinge);
  const cabinetTag = plate('CP-101', 'DEMO CONTROL', 0.74, 2.17, -0.05, 0.82, 0.26);
  cabinetTag.parent = hinge;
  const switchBase = box('switch face', cx + 0.23, 1.55, cz + 0.13, 0.52, 0.52, 0.12, dark);
  const toggle = box('toggle', cx + 0.23, 1.54, cz + 0.015, 0.16, 0.24, 0.10, orange);
  const lamp = box('status indicator', cx + 0.23, 1.72, cz + 0.049, 0.11, 0.07, 0.05, red);
  plate('DEMO', 'LOCAL CONTROL', cx - 0.37, 1.88, cz + 0.16, 0.54, 0.17);
  for (const x of [cx - 0.46, cx - 0.23, cx]) pipe('cabinet conduit', v(x, 2.56, cz + 0.12), v(x, 3.91, cz + 0.12), 0.075);

  // Pump skid, motor fins, flange bolts and piping.
  box('pump skid', 0, 0.18, 3.17, 2.73, 0.36, 1.35, dark);
  const skidCollider = box('pump skid collider', 0, 0.80, 3.17, 2.73, 1.60, 1.35, dark, true);
  skidCollider.isVisible = false;
  skidCollider.isPickable = false;
  box('skid lip', 0, 0.39, 3.17, 2.66, 0.08, 1.29, steel);
  box('pump foot', 0.61, 0.52, 3.24, 0.9, 0.28, 0.78, blue, true);
  pipe('pump casing', v(0.61, 0.98, 2.87), v(0.61, 0.98, 3.64), 1.10, blue, true);
  pipe('pump cover', v(0.61, 0.98, 2.80), v(0.61, 0.98, 2.88), 0.91, steel);
  pipe('pump inlet', v(0.61, 0.98, 2.56), v(0.61, 0.98, 2.81), 0.31, blue);
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    box('cover bolt', 0.61 + Math.cos(angle) * 0.39, 0.98 + Math.sin(angle) * 0.39, 2.78, 0.07, 0.07, 0.06, dark);
  }
  pipe('motor', v(-1.15, 0.87, 3.25), v(-0.17, 0.87, 3.25), 0.72, blue, true);
  for (let i = 0; i < 8; i++) pipe('motor cooling fin', v(-1.13 + i * 0.11, 0.87, 3.25), v(-1.08 + i * 0.11, 0.87, 3.25), 0.79, blue);
  pipe('coupling guard', v(-0.25, 0.87, 3.25), v(0.33, 0.87, 3.25), 0.41, orange, true);
  const pumpPlate = plate('P-101', 'DEMO PUMP SKID', 0.24, 0.22, 2.48, 0.94, 0.29);
  pipe('riser', v(0.61, 1.32, 3.25), v(0.61, 2.57, 3.25), 0.25, steel, true);
  pipe('supply header', v(0.61, 2.57, 3.25), v(4.65, 2.57, 3.25), 0.25, steel, true);
  for (const x of [0.62, 1.85, 2.60, 4.63]) {
    pipe('header flange', v(x - 0.05, 2.57, 3.25), v(x + 0.05, 2.57, 3.25), 0.37, dark);
  }

  pipe('tank', v(4.65, 0.30, 4.25), v(4.65, 2.74, 4.25), 1.83, green, true);
  for (const y of [0.41, 2.63]) pipe('tank weld band', v(4.65, y - 0.05, 4.25), v(4.65, y + 0.05, 4.25), 1.87, steel);
  for (const x of [4.08, 5.22]) box('tank foot', x, 0.18, 4.25, 0.29, 0.36, 0.97, dark, true);
  pipe('tank feed', v(4.65, 2.57, 3.25), v(4.65, 2.57, 4.11), 0.25, steel, true);
  plate('TK-101', 'DEMO VESSEL', 4.65, 1.63, 3.317, 0.91, 0.30);

  // Handwheel and gauge have independent 3D pivots.
  const vx = 2.20;
  pipe('valve body', v(vx - 0.22, 2.57, 3.25), v(vx + 0.22, 2.57, 3.25), 0.44, blue);
  pipe('valve stem', v(vx, 2.57, 3.25), v(vx, 1.56, 2.98), 0.12, steel, true);
  const wheelPivot = new TransformNode('valve wheel pivot', scene);
  wheelPivot.position.set(vx, 1.56, 2.86);
  const wheel = CreateTorus('V-101 handwheel', { diameter: 0.62, thickness: 0.078, tessellation: 28 }, scene);
  wheel.parent = wheelPivot;
  wheel.rotation.x = Math.PI / 2;
  wheel.material = orange;
  const spokes = [0, Math.PI / 3, Math.PI * 2 / 3].map(angle => {
    const spoke = box('wheel spoke', 0, 0, 0, 0.55, 0.048, 0.05, orange, false, wheelPivot);
    spoke.rotation.z = angle;
    return spoke;
  });
  plate('V-101', 'HANDWHEEL', vx, 1.03, 3.08, 0.59, 0.19);
  const gy = 2.59;
  const gz = 2.89;
  const gauge = pipe('PG-101 housing', v(vx, gy, gz), v(vx, gy, 3.17), 0.55, dark);
  const dial = pipe('gauge face', v(vx, gy, gz - 0.015), v(vx, gy, gz + 0.01), 0.46, cream);
  const needlePivot = new TransformNode('needle pivot', scene);
  needlePivot.position.set(vx, gy, gz - 0.033);
  const needle = box('needle', 0, 0.089, 0, 0.018, 0.18, 0.011, red, false, needlePivot);
  const ticks = [];
  for (let i = 0; i < 9; i++) {
    const angle = (i / 8 - 0.5) * Math.PI * 1.5;
    const tick = box('dial tick', vx + Math.sin(angle) * 0.192, gy + Math.cos(angle) * 0.192, gz - 0.026, 0.012, 0.038, 0.01, dark);
    tick.rotation.z = -angle;
    ticks.push(tick);
  }

  box('workbench top', 4.55, 0.99, -2.05, 2.28, 0.17, 0.87, dark, true);
  box('bench drawers', 5.18, 0.62, -2.05, 0.75, 0.62, 0.72, green, true);
  for (const x of [3.52, 5.57]) {
    for (const z of [-2.39, -1.71]) box('bench leg', x, 0.47, z, 0.12, 0.94, 0.12, steel, true);
  }
  for (const y of [0.49, 0.72, 0.86]) box('drawer pull', 5.18, y, -2.44, 0.32, 0.04, 0.07, steel);
  box('parts tray', 4.31, 1.11, -2.00, 0.60, 0.11, 0.38, orange);
  box('bench backboard', 4.55, 1.47, -1.69, 2.28, 0.83, 0.12, green, true);
  plate('WORKBENCH', 'MAINTENANCE STATION', 4.53, 1.62, -1.758, 1.23, 0.32);

  targets.add({ action: 'label', name: 'P-101 · Equipment plate', verb: () => 'Read plate', use: () => 'P-101 · Demonstration pump skid.' }, pumpPlate);
  targets.add({ action: 'cabinet', name: 'CP-101 · Control cabinet', verb: () => state.cabinetOpen ? 'Close cabinet' : 'Open cabinet', use: () => {
    state.cabinetOpen = !state.cabinetOpen;
    return state.cabinetOpen ? 'Cabinet opened.' : 'Cabinet closed.';
  } }, door, handle, cabinetTag);
  targets.add({ action: 'switch', name: 'CP-101 · Demo switch', available: () => state.cabinetOpen, verb: () => state.switchOn ? 'Switch OFF' : 'Switch ON', use: () => {
    state.switchOn = !state.switchOn;
    return state.switchOn ? 'Demo circuit ON.' : 'Demo circuit OFF.';
  } }, switchBase, toggle, lamp);
  targets.add({ action: 'valve', name: 'V-101 · Handwheel', verb: () => state.valveOpen ? 'Close valve' : 'Open valve', use: () => {
    state.valveOpen = !state.valveOpen;
    return state.valveOpen ? 'Demo valve OPEN.' : 'Demo valve CLOSED.';
  } }, wheel, ...spokes);
  targets.add({ action: 'gauge', name: 'PG-101 · Pressure gauge', verb: () => 'Read pressure', use: () => 'Simulated pressure · ' + pressure(state) + ' psi.' }, gauge, dial, needle, ...ticks);

  const electrical = buildElectricalBay(scene, { box, material, pipe, plate }, electricalSession);
  return {
    targets,
    electrical,
    update(ms: number) {
      const blend = Math.min(1, ms / 115);
      hinge.rotation.y += ((state.cabinetOpen ? 1.85 : 0) - hinge.rotation.y) * blend;
      wheelPivot.rotation.z += ((state.valveOpen ? -Math.PI * 1.14 : 0) - wheelPivot.rotation.z) * blend;
      needlePivot.rotation.z += ((Math.PI * 0.75 - pressure(state) / 48 * Math.PI * 1.5) - needlePivot.rotation.z) * blend;
      toggle.rotation.x = state.switchOn ? -0.35 : 0.35;
      lamp.material = state.switchOn ? lit : red;
    },
  };
}

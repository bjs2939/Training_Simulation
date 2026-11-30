import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import { Targets } from '../interaction/targets.ts';
import type { ElectricalAction, ElectricalSession } from '../training/electrical.ts';

interface RoomGeometry {
  material(name: string, color: string, shine?: number): StandardMaterial;
  box(name: string, x: number, y: number, z: number, width: number, height: number, depth: number,
    material: StandardMaterial, solid?: boolean, parent?: TransformNode): Mesh;
  pipe(name: string, from: Vector3, to: Vector3, diameter: number, material: StandardMaterial): Mesh;
  plate(name: string, subtitle: string, x: number, y: number, z: number, width: number, height: number): Mesh;
}

export function buildElectricalBay(scene: Scene, geometry: RoomGeometry, session: () => ElectricalSession) {
  const { material, box, pipe, plate } = geometry;
  const root = new TransformNode('Electrical training bay', scene);
  const targets = new Targets<ElectricalAction>();
  const gray = material('cabinet enamel', '#62737c');
  const dark = material('panel hardware', '#233238');
  const metal = material('electrical steel', '#acb8ba');
  const amber = material('disconnect and meter', '#f7b44e');
  const blue = material('proving unit', '#267694');
  const red = material('fault and lock', '#d34e47');
  const green = material('running indicator', '#57e385');
  const lcd = material('meter screen', '#9aad78');
  red.emissiveColor.set(0.48, 0.025, 0.015);
  green.emissiveColor.set(0.08, 0.55, 0.22);
  const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
  const part = (name: string, x: number, y: number, z: number, w: number, h: number, d: number,
    mat: StandardMaterial, solid = false, parent = root) => box(name, x, y, z, w, h, d, mat, solid, parent);
  function tube(name: string, from: Vector3, to: Vector3, diameter: number, mat: StandardMaterial, parent = root) {
    const mesh = pipe(name, from, to, diameter, mat);
    mesh.parent = parent;
    return mesh;
  }
  function sign(name: string, text: string, x: number, y: number, z: number, width: number, height: number) {
    const mesh = plate(name, text, x, y, z, width, height);
    mesh.parent = root;
    return mesh;
  }
  function bind(action: ElectricalAction, name: string, verb: string | (() => string), ...meshes: AbstractMesh[]) {
    targets.add({ action, name, verb: typeof verb === 'string' ? () => verb : verb, use: () => session().interact(action) }, ...meshes);
  }

  part('MCP-202 feet', -4.26, 0.22, -0.1, 2.42, 0.44, 0.7, dark, true);
  part('MCP-202 backing', -4.26, 1.57, 0.24, 2.5, 2.25, 0.15, gray, true);
  for (const x of [-5.48, -3.04]) part('cabinet side', x, 1.57, -0.08, 0.09, 2.25, 0.65, gray, true);
  for (const y of [0.48, 2.69]) part('cabinet edge', -4.26, y, -0.08, 2.5, 0.09, 0.65, gray, true);
  const header = sign('MCP-202', 'ELECTRICAL TRAINING BAY', -4.26, 2.92, -0.28, 2.48, 0.45);
  const statusPanel = part('status panel', -4.26, 2.38, -0.37, 2.33, 0.45, 0.13, dark);
  const fault = part('red fault indicator', -4.82, 2.39, -0.47, 0.18, 0.18, 0.12, red);
  const faultSign = sign('FAULT', 'WO-202', -5.19, 2.39, -0.45, 0.48, 0.17);
  const run = part('green run indicator', -3.82, 2.39, -0.47, 0.18, 0.18, 0.12, dark);
  sign('RUN', 'MOTOR STATUS', -3.4, 2.39, -0.45, 0.55, 0.17);
  bind('fault', 'MCP-202 · Fault indicator', 'Read work order', header, statusPanel, fault, faultSign);

  const hinge = new TransformNode('MCP-202 hinge', scene);
  hinge.parent = root;
  hinge.position.set(-5.43, 0, -0.43);
  const door = part('MCP-202 door', 0.83, 1.38, 0, 1.66, 1.64, 0.095, gray, true, hinge);
  const handle = part('MCP-202 door handle', 1.48, 1.48, -0.085, 0.16, 0.35, 0.11, amber, false, hinge);
  bind('door', 'MCP-202 · Cabinet door', () => session().state.doorOpen ? 'Close cabinet' : 'Open cabinet', door, handle);

  const disconnect = part('disconnect lever', -3.36, 1.83, -0.46, 0.16, 0.38, 0.14, amber);
  const disconnectSign = sign('DISCONNECT', 'DEMO POWER', -3.36, 2.07, -0.46, 0.54, 0.15);
  bind('disconnect', 'Power disconnect', () => session().state.energized ? 'Switch OFF' : 'Switch ON', disconnect, disconnectSign);
  const lockStation = sign('LOCK / TAG', 'ISOLATION DEVICE', -3.36, 1.38, -0.46, 0.54, 0.20);
  const lock = part('lockout padlock', -3.37, 1.68, -0.59, 0.19, 0.21, 0.11, red);
  const shackle = part('lockout shackle', -3.37, 1.82, -0.58, 0.11, 0.09, 0.08, metal);
  const tag = part('lockout tag', -3.29, 1.56, -0.6, 0.11, 0.24, 0.045, amber);
  tag.rotation.z = 0.21;
  bind('lock', 'Lock and tag station', () => session().state.locked ? 'Remove lock and tag' : 'Apply lock and tag', lockStation, lock, shackle, tag);
  bind('checklist', 'Restoration checklist', 'Complete simulation checklist',
    sign('CHECKLIST', 'RESTORATION REVIEW', -3.36, 0.96, -0.46, 0.58, 0.22));

  part('DIN rail', -4.63, 1.62, 0.02, 1.42, 0.1, 0.11, metal);
  const voltage = part('voltage test sockets', -4.99, 1.73, -0.10, 0.47, 0.31, 0.17, blue);
  const socketRed = part('red test socket', -5.09, 1.75, -0.198, 0.1, 0.1, 0.05, red);
  const socketBlack = part('black test socket', -4.89, 1.75, -0.198, 0.1, 0.1, 0.05, dark);
  bind('voltage', 'MCP-202 · Voltage test point', 'Measure simulated voltage', voltage, socketRed, socketBlack,
    sign('V TEST', 'SIMULATION POINT', -4.99, 1.44, -0.18, 0.5, 0.17));
  const holder = part('F-202 fuse holder', -4.31, 1.65, -0.09, 0.42, 0.53, 0.18, dark);
  const cartridge = tube('removable fuse cartridge', v(-4.31, 1.46, -0.22), v(-4.31, 1.84, -0.22), 0.14, amber);
  bind('fuse', 'F-202 · Fuse holder', () => !session().state.diagnosed ? 'Test fuse' :
    session().state.fuse === 'defective' ? 'Remove fuse' : 'Install selected fuse', holder, cartridge,
    sign('F-202', 'SIM-F2 HOLDER', -4.31, 1.24, -0.19, 0.55, 0.18));
  for (const x of [-5.10, -4.98, -4.31, -4.18]) {
    tube('insulated cabinet wiring', v(x, 0.72, 0.06), v(x, 1.40, 0.06), 0.052, x < -4.7 ? blue : amber);
  }

  part('electrical bench base', -1.38, 0.52, 0.02, 2.9, 1.04, 0.82, gray, true);
  part('electrical bench worktop', -1.38, 1.05, 0.02, 2.98, 0.13, 0.9, dark, true);
  const meter = part('yellow digital multimeter', -2.39, 1.38, -0.13, 0.52, 0.56, 0.23, amber);
  const screen = part('multimeter LCD', -2.39, 1.52, -0.255, 0.39, 0.16, 0.045, lcd);
  const dial = part('meter mode dial', -2.39, 1.31, -0.255, 0.15, 0.15, 0.05, dark);
  const redProbe = tube('red probe', v(-2.59, 1.14, -0.36), v(-2.23, 1.14, -0.33), 0.046, red);
  const blackProbe = tube('black probe', v(-2.58, 1.13, -0.25), v(-2.24, 1.13, -0.21), 0.046, dark);
  bind('meter', 'Digital multimeter', 'Collect meter', meter, screen, dial, redProbe, blackProbe,
    sign('METER', 'V / OHMS / CONTINUITY', -2.39, 0.90, -0.455, 0.66, 0.19));
  const proving = part('blue proving unit', -1.55, 1.30, -0.12, 0.57, 0.40, 0.35, blue);
  const proveSign = sign('PROVE', 'SIMULATED 12.0 V', -1.55, 1.31, -0.305, 0.52, 0.17);
  bind('prove', 'Blue proving unit', 'Check meter', proving, proveSign);
  const reference = part('resistance reference block', -1.97, 1.21, -0.22, 0.23, 0.18, 0.30, metal);
  bind('reference', 'Resistance reference block', 'Measure resistance', reference,
    sign('OHMS', 'REFERENCE', -1.97, 1.22, -0.38, 0.22, 0.11));
  for (const [index, id] of ['SIM-F1', 'SIM-F2', 'SIM-F3'].entries()) {
    const x = -0.89 + index * 0.31;
    const spare = part(id + ' bin', x, 1.22, -0.15, 0.29, 0.24, 0.37, index === 1 ? blue : gray);
    const spareFuse = tube(id + ' spare', v(x - 0.09, 1.35, -0.17), v(x + 0.09, 1.35, -0.17), 0.068, amber);
    bind(index === 1 ? 'spare' : 'wrong-spare', id + ' cartridge', 'Select replacement', spare, spareFuse,
      sign(id, 'SPARE', x, 1.23, -0.35, 0.28, 0.115));
  }

  part('verification motor skid', 0.93, 0.27, 0.22, 1.38, 0.54, 1.04, dark, true);
  const motor = tube('M-202 electric motor', v(0.93, 0.92, -0.2), v(0.93, 0.92, 0.64), 0.79, blue);
  motor.checkCollisions = true;
  for (const z of [-0.11, 0.00, 0.11, 0.22, 0.33, 0.44, 0.55]) {
    tube('M-202 cooling fins', v(0.93, 0.92, z), v(0.93, 0.92, z + 0.035), 0.87, blue);
  }
  const rotor = new TransformNode('M-202 rotating fan', scene);
  rotor.parent = root;
  rotor.position.set(0.93, 0.92, -0.24);
  for (let angle = 0; angle < Math.PI; angle += Math.PI / 3) {
    const blade = part('fan blade', 0, 0, 0, 0.57, 0.066, 0.065, metal, false, rotor);
    blade.rotation.z = angle;
    bind('motor', 'M-202 · Motor', 'Verify motor operation', blade);
  }
  bind('motor', 'M-202 · Motor', 'Verify motor operation', motor, run,
    sign('M-202', 'MOTOR VERIFICATION', 0.93, 0.34, -0.32, 0.93, 0.20));

  root.setEnabled(false);
  return {
    targets,
    show(visible: boolean) { root.setEnabled(visible); },
    update(ms: number) {
      const { state, motorRunning } = session();
      const blend = Math.min(1, ms / 135);
      hinge.rotation.y += ((state.doorOpen ? 1.84 : 0) - hinge.rotation.y) * blend;
      disconnect.rotation.z += ((state.energized ? 0 : Math.PI / 2) - disconnect.rotation.z) * blend;
      lock.setEnabled(state.locked);
      shackle.setEnabled(state.locked);
      tag.setEnabled(state.locked);
      cartridge.setEnabled(state.fuse !== 'removed');
      cartridge.material = state.fuse === 'replaced' ? metal : amber;
      for (const component of [meter, screen, dial, redProbe, blackProbe]) component.setEnabled(!state.hasMeter);
      fault.material = state.energized && !motorRunning ? red : dark;
      run.material = motorRunning ? green : dark;
      if (motorRunning) rotor.rotation.z = (rotor.rotation.z + ms * 0.009) % (2 * Math.PI);
    },
  };
}

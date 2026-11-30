import { Multimeter, type MeterMode } from './multimeter.ts';
import { Progress } from './progress.ts';

const objectives = [
  { title: 'Identify the fault', steps: [['fault', 'Inspect the red MCP-202 fault indicator.']] },
  { title: 'Isolate the equipment', steps: [['disconnect', 'Set the orange disconnect to OFF.'], ['lock', 'Apply the red lock and tag beside the disconnect.']] },
  { title: 'Prove the multimeter', steps: [['meter', 'Collect the yellow multimeter from the tool bench.'], ['prove', 'Select V on the meter and test the blue proving unit.']] },
  { title: 'Verify absence of voltage', steps: [['door', 'Open the cabinet by its handle.'], ['voltage', 'With the meter in V mode, inspect the simulated test point inside.'], ['prove', 'Return to the proving unit and recheck the meter in V mode.']] },
  { title: 'Diagnose the fuse', steps: [['fuse', 'Select continuity mode and test the F-202 holder inside the cabinet.']] },
  { title: 'Replace the defective fuse', steps: [['fuse', 'Remove the defective fuse from F-202.'], ['spare', 'Select a matching SIM-F2 cartridge from the labeled spare bins.'], ['fuse', 'Install the selected cartridge in F-202.']] },
  { title: 'Restore the equipment', steps: [['door', 'Close the cabinet by its handle.'], ['checklist', 'Use the restoration checklist beside the cabinet.'], ['lock', 'Remove the simulated lock and tag.'], ['disconnect', 'Set the disconnect to ON.']] },
  { title: 'Verify operation', steps: [['motor', 'Inspect the motor and the green running indicator.']] },
] as const;

export type ElectricalAction = typeof objectives[number]['steps'][number][0] | 'wrong-spare' | 'reference';

export class ElectricalSession {
  private readonly tracker = new Progress(objectives.length);
  private step = 0;
  readonly meter = new Multimeter();
  fuseVoltageWarning = false;
  private equipment = {
    energized: true, locked: false, doorOpen: false, hasMeter: false,
    meterProved: false, voltageTested: false, voltageVerified: false,
    diagnosed: false, fuse: 'defective' as 'defective' | 'removed' | 'replaced',
    spareSelected: false, checklistDone: false,
  };

  get state(): Readonly<typeof this.equipment> { return this.equipment; }
  get motorRunning() { return this.state.energized && this.state.fuse === 'replaced'; }
  get progress() { return this.tracker.completed; }
  get total() { return this.tracker.total; }
  get current() {
    const objective = objectives.at(this.progress);
    if (objective) return { title: objective.title, hint: objective.steps[this.step][1] };
  }

  tick(ms: number) { this.tracker.tick(ms); }
  result() { return this.tracker.result(); }

  selectMode(mode: MeterMode) {
    if (this.state.hasMeter && this.current) this.meter.select(mode);
  }

  interact(action: ElectricalAction): string {
    this.fuseVoltageWarning = false;
    const objective = objectives.at(this.progress);
    if (!objective) return '';
    const s = this.equipment;
    const block = (message: string) => this.tracker.reject(message);
    if (action === 'reference') {
      if (!s.hasMeter || this.meter.mode !== 'resistance') return block('Collect the meter and select resistance mode (Ω) for the reference block.');
      this.meter.measure({ kind: 'circuit', ohms: 4.7 });
      return 'Reference block · 4.7 Ω. This optional measurement does not change the work order.';
    }
    const internal = action === 'voltage' || action === 'fuse';
    if ((internal || action === 'door') && (s.energized || !s.locked)) {
      return block('Access blocked. Isolate the panel and apply its lock and tag first.');
    }
    if (internal && !s.doorOpen) return block('Open the isolated cabinet to access its training test points.');
    if (action === 'fuse' && !s.voltageVerified) return block('Fuse access blocked. Finish the meter check and absence-of-voltage verification.');
    if (action === 'disconnect' && !s.energized && (s.locked || s.doorOpen || !s.checklistDone)) {
      return block('Power restoration blocked. Close the cabinet, complete the checklist and remove the lock and tag first.');
    }
    if (action === 'lock' && (s.energized || (s.locked && !s.checklistDone))) {
      return block(s.energized ? 'Set the disconnect to OFF before applying the lock and tag.'
        : 'Keep the lock and tag in place until the restoration checklist is complete.');
    }
    if (action === 'wrong-spare') return block('Replacement rejected. The F-202 holder requires the fictional SIM-F2 cartridge.');
    if (action !== objective.steps[this.step][0]) return block('Objective still active. ' + this.current!.hint);

    let detail: string;
    switch (action) {
      case 'fault':
        detail = 'Work order WO-202 · Motor failed to start. Red fault lamp active.';
        break;
      case 'disconnect':
        s.energized = !s.energized;
        detail = s.energized ? 'Power restored. Green indicator active and motor running.' : 'Disconnect OFF. Apply the lock and tag.';
        break;
      case 'lock':
        s.locked = !s.locked;
        detail = s.locked ? 'Simulated lock and tag applied.' : 'Simulated lock and tag removed.';
        break;
      case 'meter':
        s.hasMeter = true;
        detail = 'Multimeter collected. Choose V, Ω or continuity on its display.';
        break;
      case 'prove':
        if (!this.meter.measure({ kind: 'voltage', volts: 12 })) return block('The proving unit requires voltage mode (V).');
        s.meterProved = true;
        s.voltageVerified = s.voltageTested;
        detail = s.voltageVerified ? 'Proving unit reads 12.0 V again. The simulated safety verification is complete.'
          : 'Proving unit reads 12.0 V. The meter responds to the known training signal.';
        break;
      case 'door':
        s.doorOpen = !s.doorOpen;
        detail = s.doorOpen ? 'Cabinet opened. Use the labeled voltage test point.' : 'Cabinet closed.';
        break;
      case 'voltage':
        if (!s.meterProved) return block('Prove the meter before using the simulated test point.');
        if (!this.meter.measure({ kind: 'voltage', volts: 0 })) return block('The cabinet test point requires voltage mode (V).');
        s.voltageTested = true;
        detail = 'Training test point reads 0.0 V. Recheck the meter at the proving unit.';
        break;
      case 'fuse':
        if (!s.diagnosed) {
          if (this.meter.mode === 'voltage') {
            this.fuseVoltageWarning = true;
            return block('Fuse test blocked. Never use continuity mode on a potentially live circuit. In this simulation, confirm isolation and select continuity mode to test the fuse.');
          }
          if (this.meter.mode !== 'continuity') return block('Select continuity mode to test the isolated fuse.');
          this.meter.measure({ kind: 'circuit', ohms: null });
          s.diagnosed = true;
          detail = 'OL · OPEN. The simulated fuse has an open circuit.';
        } else if (s.fuse === 'defective') {
          s.fuse = 'removed';
          detail = 'Defective cartridge removed. Find the SIM-F2 spare.';
        } else {
          if (!s.spareSelected) return block('Select a matching SIM-F2 cartridge before installation.');
          s.fuse = 'replaced';
          s.spareSelected = false;
          detail = 'SIM-F2 cartridge installed.';
        }
        break;
      case 'spare':
        if (s.fuse !== 'removed') return block('Remove the defective cartridge before selecting its replacement.');
        s.spareSelected = true;
        detail = 'SIM-F2 selected and ready to install.';
        break;
      case 'checklist':
        if (s.doorOpen || s.fuse !== 'replaced' || !s.locked) return block('Restoration check failed. Verify cartridge, cabinet and lock status.');
        s.checklistDone = true;
        detail = 'Simulation checklist complete. Cartridge seated, cabinet closed and equipment clear.';
        break;
      case 'motor':
        if (!this.motorRunning) return block('Motor stopped. Finish the restoration objective first.');
        detail = 'Motor running · Green indicator ON · Red fault cleared.';
        break;
    }
    this.step++;
    if (this.step === objective.steps.length) {
      this.step = 0;
      this.tracker.completed++;
      return detail + (this.current ? ' Completed · ' + objective.title + '.' : '');
    }
    return detail;
  }
}

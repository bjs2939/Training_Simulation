import type { SessionResult } from '../integration/results.ts';

export type EquipmentAction = 'label' | 'cabinet' | 'switch' | 'valve' | 'gauge';

export interface EquipmentState {
  cabinetOpen: boolean;
  switchOn: boolean;
  valveOpen: boolean;
}

export const initialEquipment = (): EquipmentState => ({
  cabinetOpen: false, switchOn: false, valveOpen: false,
});

export function pressure(state: EquipmentState): number {
  return state.switchOn ? (state.valveOpen ? 36 : 18) : 0;
}

const objectives = [
  { action: 'label', title: 'Identify the pump', hint: 'Read the P-101 plate below the blue pump.', valid: () => true },
  { action: 'cabinet', title: 'Open the control cabinet', hint: 'Find the orange-handled door to the left of the pump.', valid: (s: EquipmentState) => s.cabinetOpen },
  { action: 'switch', title: 'Enable the demo switch', hint: 'Set the switch inside the cabinet to ON.', valid: (s: EquipmentState) => s.cabinetOpen && s.switchOn },
  { action: 'valve', title: 'Open the demo valve', hint: 'Turn the orange handwheel beneath the pipework.', valid: (s: EquipmentState) => s.switchOn && s.valveOpen },
  { action: 'gauge', title: 'Read the pressure gauge', hint: 'Inspect the round dial above the valve.', valid: (s: EquipmentState) => pressure(s) === 36 },
] as const;

export class TrainingSession {
  private index = 0;
  private mistakes = 0;
  private elapsedMs = 0;

  get current() { return objectives.at(this.index); }
  get progress() { return this.index; }
  get total() { return objectives.length; }

  tick(ms: number) {
    if (this.current) this.elapsedMs += ms;
  }

  interact(action: EquipmentAction, state: EquipmentState) {
    const objective = this.current;
    if (!objective) return '';
    if (action !== objective.action || !objective.valid(state)) {
      this.mistakes++;
      return 'Objective still active. ' + objective.hint;
    }
    this.index++;
    return 'Completed · ' + objective.title;
  }

  result(): SessionResult {
    const completed = !this.current;
    const score = Math.max(0, this.index * 20 - this.mistakes * 5);
    return { completed, passed: completed && score >= 70, score,
      durationSeconds: Math.floor(this.elapsedMs / 1000),
      objectivesCompleted: this.index, incorrectActions: this.mistakes };
  }
}

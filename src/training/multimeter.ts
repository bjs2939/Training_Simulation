export type MeterMode = 'voltage' | 'resistance' | 'continuity';
export type Measurement = { kind: 'voltage'; volts: number } | { kind: 'circuit'; ohms: number | null };

export class Multimeter {
  mode: MeterMode = 'voltage';
  reading = '—';

  select(mode: MeterMode) {
    this.mode = mode;
    this.reading = '—';
  }

  measure(point: Measurement): boolean {
    if (point.kind === 'voltage' && this.mode === 'voltage') {
      this.reading = point.volts.toFixed(1) + ' V';
      return true;
    }
    if (point.kind === 'circuit' && this.mode !== 'voltage') {
      this.reading = point.ohms === null ? 'OL · OPEN'
        : this.mode === 'continuity' ? 'CLOSED · BEEP' : point.ohms.toFixed(1) + ' Ω';
      return true;
    }
    this.reading = 'MODE ERROR';
    return false;
  }
}

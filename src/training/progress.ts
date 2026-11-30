import type { SessionResult } from '../integration/results.ts';

export interface Objective {
  title: string;
  hint: string;
}

export interface SessionProgress {
  current: Objective | undefined;
  progress: number;
  total: number;
  tick(ms: number): void;
  result(): SessionResult;
}

export class Progress {
  readonly total: number;
  completed = 0;
  private mistakes = 0;
  private elapsedMs = 0;

  constructor(total: number) {
    this.total = total;
  }

  tick(ms: number) {
    if (this.completed < this.total) this.elapsedMs += ms;
  }

  reject(message: string) {
    this.mistakes++;
    return message;
  }

  result(): SessionResult {
    const completed = this.completed === this.total;
    const score = Math.max(0, Math.round(this.completed * 100 / this.total) - this.mistakes * 5);
    return { completed, passed: completed && score >= 70, score,
      durationSeconds: Math.floor(this.elapsedMs / 1000),
      objectivesCompleted: this.completed, incorrectActions: this.mistakes };
  }
}

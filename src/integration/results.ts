export interface SessionResult {
  completed: boolean;
  passed: boolean;
  score: number;
  durationSeconds: number;
  objectivesCompleted: number;
  incorrectActions: number;
}

export interface ResultReporter {
  report(result: SessionResult): void | Promise<void>;
}

export const standaloneReporter: ResultReporter = { report() {} };

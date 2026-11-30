import assert from 'node:assert/strict';
import test from 'node:test';
import { initialEquipment, pressure, TrainingSession } from '../src/training/session.ts';

test('ordered interactions validate equipment and yield a passing result', () => {
  const state = initialEquipment();
  const session = new TrainingSession();
  session.tick(15_500);
  session.interact('label', state);
  session.interact('cabinet', state);
  assert.equal(session.progress, 1);
  state.cabinetOpen = true;
  session.interact('cabinet', state);
  state.switchOn = true;
  session.interact('switch', state);
  assert.equal(pressure(state), 18);
  state.valveOpen = true;
  session.interact('valve', state);
  assert.equal(pressure(state), 36);
  state.switchOn = false;
  session.interact('gauge', state);
  assert.equal(session.progress, 4);
  state.switchOn = true;
  session.interact('gauge', state);
  session.tick(5000);
  assert.deepEqual(session.result(), { completed: true, passed: true, score: 90,
    durationSeconds: 15, objectivesCompleted: 5, incorrectActions: 2 });
});

test('incorrect actions cannot advance the sequence and the score floors at zero', () => {
  const session = new TrainingSession();
  const state = initialEquipment();
  for (let i = 0; i < 25; i++) session.interact('valve', state);
  assert.equal(session.current?.action, 'label');
  session.interact('label', state);
  assert.equal(session.result().score, 0);
  assert.equal(session.result().passed, false);
  assert.equal(session.result().incorrectActions, 25);
  assert.equal(new TrainingSession().result().incorrectActions, 0);
});

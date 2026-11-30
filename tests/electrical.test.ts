import assert from 'node:assert/strict';
import test from 'node:test';
import { ElectricalSession } from '../src/training/electrical.ts';
import { Multimeter, nextMeterMode } from '../src/training/multimeter.ts';

test('the reusable meter derives readings from its mode and test point', () => {
  const meter = new Multimeter();
  assert.equal(nextMeterMode('voltage'), 'resistance');
  assert.equal(nextMeterMode('resistance'), 'continuity');
  assert.equal(nextMeterMode('continuity'), 'voltage');
  assert.equal(meter.measure({ kind: 'voltage', volts: 12 }), true);
  assert.equal(meter.reading, '12.0 V');
  assert.equal(meter.measure({ kind: 'circuit', ohms: 2.3 }), false);
  assert.equal(meter.reading, 'MODE ERROR');
  meter.select('resistance');
  meter.measure({ kind: 'circuit', ohms: 2.3 });
  assert.equal(meter.reading, '2.3 Ω');
  meter.select('continuity');
  meter.measure({ kind: 'circuit', ohms: null });
  assert.equal(meter.reading, 'OL · OPEN');
  meter.measure({ kind: 'circuit', ohms: 0 });
  assert.equal(meter.reading, 'CLOSED · BEEP');
});

test('all eight objectives require their state transitions and report results', () => {
  const run = new ElectricalSession();
  run.tick(17_000);
  assert.match(run.interact('door'), /Access blocked/);
  assert.equal(run.state.doorOpen, false);
  run.interact('fault');
  run.interact('disconnect');
  assert.equal(run.state.energized, false);
  assert.match(run.interact('disconnect'), /Power restoration blocked/);
  run.interact('lock');
  assert.equal(run.state.locked, true);
  run.interact('meter');
  run.selectMode('resistance');
  assert.match(run.interact('prove'), /requires voltage mode/);
  assert.equal(run.progress, 2);
  run.selectMode('voltage');
  run.interact('prove');
  run.interact('door');
  run.interact('voltage');
  assert.equal(run.meter.reading, '0.0 V');
  assert.match(run.interact('fuse'), /Fuse access blocked/);
  assert.equal(run.state.voltageVerified, false);
  run.interact('prove');
  assert.equal(run.state.voltageVerified, true);
  assert.match(run.interact('fuse'), /Fuse test blocked/);
  assert.equal(run.fuseVoltageWarning, true);
  assert.equal(run.state.diagnosed, false);
  run.selectMode('continuity');
  assert.match(run.interact('fuse'), /OL · OPEN/);
  run.interact('fuse');
  assert.equal(run.state.fuse, 'removed');
  assert.match(run.interact('wrong-spare'), /Replacement rejected/);
  assert.equal(run.state.spareSelected, false);
  run.interact('spare');
  run.interact('fuse');
  assert.equal(run.state.fuse, 'replaced');
  assert.equal(run.motorRunning, false);
  run.interact('door');
  run.interact('checklist');
  run.interact('lock');
  assert.equal(run.state.doorOpen || run.state.locked, false);
  run.interact('disconnect');
  assert.equal(run.motorRunning, true);
  assert.match(run.interact('motor'), /Green indicator ON/);
  assert.deepEqual(run.result(), {
    completed: true, passed: true, score: 70, durationSeconds: 17,
    objectivesCompleted: 8, incorrectActions: 6,
  });
});

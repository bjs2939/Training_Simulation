import type { SessionResult } from '../integration/results.ts';
import type { SessionProgress } from '../training/progress.ts';
import type { MeterMode, Multimeter } from '../training/multimeter.ts';

export function createInterface(root: HTMLElement) {
  root.innerHTML = `
    <header class="masthead"><span class="mark" aria-hidden="true">▦</span><strong>Plant Room</strong><span class="version">PROTOTYPE 0.1</span></header>
    <section id="hud" hidden aria-label="Training status">
      <aside class="objective"><div class="kicker" id="progress"></div><progress id="meter"></progress>
      <h2 id="objective-title"></h2><p id="hint"></p></aside>
      <span class="crosshair" aria-hidden="true"></span>
      <div id="prompt" class="prompt" hidden></div>
      <aside id="multimeter" class="multimeter" aria-label="Digital multimeter" hidden>
        <div class="kicker">DIGITAL MULTIMETER</div>
        <output id="meter-reading" aria-label="Meter reading">—</output>
        <div class="meter-key"><kbd>V</kbd> Cycle mode</div>
        <div class="meter-modes">
          <button type="button" data-meter-mode="voltage" aria-label="Voltage mode">1 V</button>
          <button type="button" data-meter-mode="resistance" aria-label="Resistance mode">2 Ω</button>
          <button type="button" data-meter-mode="continuity" aria-label="Continuity mode">3 ▷</button>
        </div>
      </aside>
      <p id="feedback" role="status" class="feedback" hidden></p>
      <p id="safety-warning" role="alert" class="feedback safety-warning" hidden></p>
      <footer><span><kbd>WASD</kbd> or <kbd>Arrows</kbd> Walk</span><span><kbd>Shift</kbd> Sprint</span><span id="mouse-guide" hidden>Move mouse over the room to look. Open in a full browser for mouse capture.</span><span><kbd>E</kbd> Interact</span><span><kbd>F</kbd> Switch view</span><span><kbd>Esc</kbd> Pause</span></footer>
      <div id="touch-controls" hidden>
        <div id="joystick" role="img" aria-label="Drag the joystick to walk and strafe"><span></span></div>
        <button id="touch-interact" disabled>Interact</button>
        <button id="touch-pause" class="secondary">Pause</button>
        <button id="touch-view" class="secondary" aria-label="Third-person view" aria-pressed="false">View</button>
      </div>
    </section>
    <div class="veil" id="veil">
      <section class="panel" id="menu" aria-labelledby="menu-title">
        <div class="kicker">MECHANICAL SYSTEMS LAB</div>
        <h1 id="menu-title">Pump bay<br>familiarization</h1>
        <p id="menu-copy">Explore a virtual mechanical room and complete five interactions on a fictional pump skid.</p>
        <label class="demo-select">Training demo
          <select id="demo">
            <option value="pump">Demo 1 · Pump Inspection</option>
            <option value="electrical">Demo 2 · Electrical Troubleshooting</option>
          </select>
        </label>
        <div class="controls desktop-guide"><span><kbd>WASD</kbd> or <kbd>Arrows</kbd> Walk</span><span><kbd>Shift</kbd> Sprint</span><span><kbd>Mouse</kbd> Look</span><span><kbd>E</kbd> Interact</span><span><kbd>F</kbd> Switch view</span><span><kbd>Esc</kbd> Pause</span></div>
        <p class="touch-guide">Drag the joystick to move and swipe the room to look. Aim at equipment, then tap Interact.</p>
        <details><summary>Movement settings</summary><label>Walk speed <input id="speed" type="range" min="2" max="8" step="0.1" value="4.8"></label>
        <label>Look sensitivity <input id="sensitivity" type="range" min="1" max="5" step="1" value="3"></label></details>
        <div class="buttons"><button id="launch">Start simulation</button><button id="restart" class="secondary" hidden>Restart session</button></div>
        <p id="notice" role="alert" hidden></p>
        <small>Fictional training exercise</small>
      </section>
      <section class="panel" id="results" aria-labelledby="result-title" hidden>
        <div class="kicker">SESSION RESULTS</div><h1 id="result-title" tabindex="-1">Exercise complete</h1><p id="result-status"></p>
        <dl id="metrics"></dl><div class="buttons"><button id="retry">Start a new session</button><button id="choose-demo" class="secondary">Choose demo</button></div><p id="report-status" role="status" hidden></p>
      </section>
    </div>`;

  const find = <T extends HTMLElement = HTMLElement>(id: string) => root.querySelector<T>('#' + id)!;
  const veil = find('veil');
  const hud = find('hud');
  const menu = find('menu');
  const results = find('results');
  const launch = find<HTMLButtonElement>('launch');
  const restart = find<HTMLButtonElement>('restart');
  const prompt = find('prompt');
  const feedback = find('feedback');
  const safetyWarning = find('safety-warning');
  const notice = find('notice');
  const reportStatus = find('report-status');
  const interactButton = find<HTMLButtonElement>('touch-interact');
  const demo = find<HTMLSelectElement>('demo');
  const meterPanel = find('multimeter');
  const meterReading = find('meter-reading');
  const meterModes = Array.from(meterPanel.querySelectorAll<HTMLButtonElement>('button'));
  let hideFeedback: number | undefined;

  function clearFeedback() {
    window.clearTimeout(hideFeedback);
    feedback.hidden = true;
    safetyWarning.hidden = true;
  }

  return {
    launch, restart, retry: find<HTMLButtonElement>('retry'),
    demo, chooseDemo: find<HTMLButtonElement>('choose-demo'),
    joystick: find('joystick'), interactButton, pauseButton: find<HTMLButtonElement>('touch-pause'),
    viewButton: find<HTMLButtonElement>('touch-view'),
    viewMode(thirdPerson: boolean) {
      find('touch-view').setAttribute('aria-pressed', String(thirdPerson));
    },
    speed: find<HTMLInputElement>('speed'), sensitivity: find<HTMLInputElement>('sensitivity'),
    notice(message: string) {
      notice.textContent = message;
      notice.hidden = !message;
    },
    reportError() {
      reportStatus.textContent = 'The session report could not be delivered.';
      reportStatus.hidden = false;
    },
    objective(session: SessionProgress) {
      find('progress').textContent = `OBJECTIVE ${Math.min(session.progress + 1, session.total)} / ${session.total}`;
      const meter = find<HTMLProgressElement>('meter');
      meter.max = session.total;
      meter.value = session.progress;
      meter.setAttribute('aria-label', 'Objectives completed');
      find('objective-title').textContent = session.current?.title ?? '';
      find('hint').textContent = session.current?.hint ?? '';
    },
    bindMeterModes(select: (mode: MeterMode) => void) {
      for (const button of meterModes) {
        button.addEventListener('click', () => select(button.dataset.meterMode as MeterMode));
      }
    },
    meter(value?: Multimeter) {
      meterPanel.hidden = !value;
      if (!value) return;
      if (meterReading.textContent !== value.reading) meterReading.textContent = value.reading;
      for (const button of meterModes) {
        button.setAttribute('aria-pressed', String(button.dataset.meterMode === value.mode));
      }
    },
    showPrompt(name?: string, verb?: string) {
      const content = name ? `${hud.hasAttribute('data-touch') ? '' : '[ E ]  '}${verb}  ·  ${name}` : '';
      if (prompt.textContent !== content) prompt.textContent = content;
      prompt.hidden = !content;
      interactButton.disabled = !name;
    },
    feedback(message: string, warning = false) {
      clearFeedback();
      const banner = warning ? safetyWarning : feedback;
      banner.hidden = false;
      banner.textContent = message;
      hideFeedback = window.setTimeout(clearFeedback, warning ? 8500 : 4300);
    },
    play(uncapturedMouse: boolean, touch: boolean) {
      hud.toggleAttribute('data-touch', touch);
      find('touch-controls').hidden = !touch;
      find('mouse-guide').hidden = !uncapturedMouse;
      veil.hidden = true;
      hud.hidden = false;
    },
    pause(started: boolean) {
      clearFeedback();
      hud.hidden = true;
      results.hidden = true;
      menu.hidden = false;
      reportStatus.hidden = true;
      veil.hidden = false;
      find('menu-title').innerHTML = started ? 'Session paused' : 'Pump bay<br>familiarization';
      find('menu-copy').textContent = started
        ? 'Resume where you left off or reset the room and objectives.'
        : 'Explore a virtual mechanical room and complete five interactions on a fictional pump skid.';
      if (!started && demo.value === 'electrical') {
        find('menu-title').textContent = 'Electrical troubleshooting';
        find('menu-copy').textContent = 'Respond to work order WO-202, diagnose a faulty fuse, and verify the motor in eight objectives. This fictional exercise uses simulated readings.';
      }
      demo.disabled = started;
      launch.textContent = started ? 'Resume simulation' : 'Start simulation';
      restart.hidden = !started;
      if (started) launch.focus();
    },
    complete(result: SessionResult, total: number, message: string) {
      hud.hidden = true;
      menu.hidden = true;
      results.hidden = false;
      veil.hidden = false;
      find('result-title').focus();
      find('result-status').textContent = (result.passed ? 'Passed' : 'Below passing score') + ' · ' + message;
      find('metrics').innerHTML = `
        <div><dt>Score</dt><dd>${result.score}%</dd></div>
        <div><dt>Objectives</dt><dd>${result.objectivesCompleted}/${total}</dd></div>
        <div><dt>Incorrect actions</dt><dd>${result.incorrectActions}</dd></div>
        <div><dt>Active time</dt><dd>${Math.floor(result.durationSeconds / 60)}m ${result.durationSeconds % 60}s</dd></div>`;
    },
  };
}

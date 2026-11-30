export function bindJoystick(pad: HTMLElement, steer: (right: number, forward: number) => void) {
  let pointer: number | undefined;

  function move(event: PointerEvent) {
    if (event.pointerId !== pointer) return;
    const bounds = pad.getBoundingClientRect();
    const radius = bounds.width * 0.31;
    const x = event.clientX - bounds.left - bounds.width / 2;
    const y = event.clientY - bounds.top - bounds.height / 2;
    const length = Math.hypot(x, y);
    const scale = 1 / Math.max(radius, length);
    const right = x * scale;
    const down = y * scale;
    pad.style.setProperty('--stick-x', `${right * radius}px`);
    pad.style.setProperty('--stick-y', `${down * radius}px`);
    steer(right, -down);
  }

  function reset() {
    const captured = pointer;
    pointer = undefined;
    if (captured !== undefined && pad.hasPointerCapture(captured)) pad.releasePointerCapture(captured);
    pad.style.removeProperty('--stick-x');
    pad.style.removeProperty('--stick-y');
    steer(0, 0);
  }

  pad.addEventListener('pointerdown', event => {
    if (pointer !== undefined || event.button !== 0) return;
    event.preventDefault();
    pointer = event.pointerId;
    pad.setPointerCapture(pointer);
    move(event);
  });
  pad.addEventListener('pointermove', move);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    pad.addEventListener(type, event => {
      if (event.pointerId === pointer) reset();
    });
  }
  return reset;
}

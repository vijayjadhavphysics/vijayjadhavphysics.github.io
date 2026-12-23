(() => {
  const canvas = document.querySelector('#cradle');
  const context = canvas.getContext('2d');
  if (!context) return;

  const controls = document.querySelector('.cradle-controls');
  const count = document.querySelector('#cradle-count');
  const selection = document.querySelector('#cradle-ball');
  const grip = document.querySelector('#cradle-grip');
  const pause = document.querySelector('#cradle-pause');
  const status = document.querySelector('#cradle-status');
  const momentum = document.querySelector('#cradle-momentum');
  const kinetic = document.querySelector('#cradle-kinetic');
  const potential = document.querySelector('#cradle-potential');
  const impact = document.querySelector('#cradle-impact');

  const length = 0.24;
  const radius = 0.020;
  const mass = 0.055;
  const gravity = 9.81;

  const airDrag = 0.12;
  const stepSize = 1 / 1500;
  const maxLift = 0.57;
  const balls = Array.from({ length: 5 }, (_, index) => ({
    pivot: (index - 2) * 2 * radius, angle: 0, omega: 0, held: false,

  }));
  const keyboardHolds = new Set();
  let geometry;
  let palette;
  let frame = null;
  let lastTime = 0;
  let remaining = 0;
  let lastReading = 0;
  let drag = null;
  let paused = false;

  function stopFrame() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    lastTime = 0;
    remaining = 0;
  }

  function solveStep() {
    let strongest = 0;
    for (const ball of balls) {
      if (ball.held) continue;
      ball.omega -= (gravity / length * Math.sin(ball.angle) + airDrag * ball.omega) * stepSize;
      ball.angle += ball.omega * stepSize;
    }
    // Equal masses exchange tangential speeds on contact. A held ball is a fixed stop.
    for (let pass = 0; pass < balls.length; pass++) {
      for (let i = 1; i < balls.length; i++) {
        const left = balls[i - 1];
        const right = balls[i];
        const overlap = left.angle - right.angle;
        if (overlap < 0 || (left.held && right.held)) continue;
        const share = left.held || right.held ? 1 : .5;
        if (!left.held) left.angle -= share * overlap;
        if (!right.held) right.angle += share * overlap;
        const closing = left.omega - right.omega;
        if (closing <= 0) continue;
        if (closing * length > .025) strongest = Math.max(strongest, closing * length * Math.cos(left.angle));
        const impulse = 1.99 * share * closing;
        if (!left.held) left.omega -= impulse;
        if (!right.held) right.omega += impulse;
      }
    }
    return strongest;
  }

  function readings() {
    let px = 0;
    let ke = 0;
    let pe = 0;
    for (const ball of balls) {
      const speed = length * ball.omega;
      px += mass * speed * Math.cos(ball.angle);
      ke += mass * speed ** 2 / 2;
      pe += mass * gravity * length * (1 - Math.cos(ball.angle));
    }
    momentum.value = (Math.abs(px) < .0005 ? '0.000' : px.toFixed(3)) + ' kg·m/s';
    kinetic.value = (ke * 1000).toFixed(1) + ' mJ';
    potential.value = (pe * 1000).toFixed(1) + ' mJ';
    document.querySelector('#cradle-total').value = ((pe + ke) * 1000).toFixed(1) + ' mJ';
  }


  function animate(time) {
    if (lastTime) remaining += Math.min((time - lastTime) / 1000, .04);
    lastTime = time;
    let strongestImpact = 0;
    while (remaining >= stepSize) {
      strongestImpact = Math.max(strongestImpact, solveStep());
      remaining -= stepSize;
    }
    if (strongestImpact > 0) {
      impact.value = strongestImpact.toFixed(2) + ' m/s';
      window.dispatchEvent(new CustomEvent('cradleimpact', { detail: { speed: strongestImpact } }));
    }
    if (time - lastReading > 90) {
      readings();
      lastReading = time;
    }
    draw();
    const moving = balls.some(ball => !ball.held && (Math.abs(ball.angle) > .002 || Math.abs(ball.omega) > .014));
    if (moving) frame = requestAnimationFrame(animate);
    else {
      stopFrame();
      for (const ball of balls) {
        if (!ball.held) {
          ball.angle = 0;
          ball.omega = 0;
        }
      }
      readings();
      draw();
    }
  }

  function wake() {
    if (!paused && frame === null) frame = requestAnimationFrame(animate);
  }

  function ballPoint(index) {
    const ball = balls[index];
    return {
      pivot: geometry.center + ball.pivot * geometry.scale,
      x: geometry.center + (ball.pivot + length * Math.sin(ball.angle)) * geometry.scale,
      y: geometry.rail + length * (Math.cos(ball.angle)) * geometry.scale
    };
  }

  function line(x1, y1, x2, y2, color, weight = 1) {
    context.strokeStyle = color;
    context.lineWidth = weight;
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
  }

  function draw() {
    const { width, height, center, rail, scale } = geometry;
    const r = radius * scale;
    context.clearRect(0, 0, width, height);
    const floor = rail + (length + radius * 2.1) * scale;
    line(Math.max(12, center - 9 * r), floor, Math.min(width - 12, center + 9 * r), floor, palette.line);
    const edge = Math.min(width * .46, r * 11);
    line(center - edge, rail - 6, center + edge, rail - 6, palette.middle);
    line(center - edge, rail - 2, center + edge, rail - 2, palette.ink, 2);
    const highlights = group(-1).concat(group(1));
    for (const [index, ball] of balls.entries()) {
      const { x, y, pivot } = ballPoint(index);
      line(pivot, rail, x, y, palette.ink, 1.1);
      const metal = context.createRadialGradient(x - r * .27, y - r * .38, r * .07, x + r * .06, y + r * .03, r * 1.04);
      metal.addColorStop(0, '#ffffff');
      metal.addColorStop(.48, palette.middle);
      metal.addColorStop(.8, '#343434');
      metal.addColorStop(1, palette.edge);
      context.beginPath();
      context.arc(x, y, r - .25, 0, 2 * Math.PI);
      context.fillStyle = metal;
      context.fill();
      context.strokeStyle = ball.held ? '#b77336' : palette.edge;
      context.lineWidth = ball.held ? 3 : 1;
      context.stroke();
      if (highlights.includes(index) && Number(count.value) > 1) {
        line(pivot - 2, floor + 5, pivot + 2, floor + 5, palette.ink, 2);
      }
    }
  }

  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const scale = Math.min(devicePixelRatio || 1, 3);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    const center = width * (matchMedia('(min-width: 801px)').matches ? .42 : .50);
    geometry = { width, height, center, rail: height * .14,
      scale: Math.min(width * 1.65, height * 2.65) };
    const tokens = getComputedStyle(canvas);
    palette = {
      ink: tokens.getPropertyValue('--ink').trim(),
      line: tokens.getPropertyValue('--field-line').trim(),
      middle: tokens.getPropertyValue('--steel-middle').trim(),
      edge: tokens.getPropertyValue('--steel-edge').trim()
    };
    draw();
  }

  function group(side) {
    const number = Number(count.value);
    const first = side < 0 ? 0 : balls.length - number;
    return Array.from({ length: number }, (_, index) => first + index);
  }

  function syncHolds() {
    for (const [index, ball] of balls.entries()) {
      ball.held = keyboardHolds.has(index) || Boolean(drag?.indices.includes(index));
      if (ball.held) {
        ball.omega = 0;
      }
    }
    const held = keyboardHolds.has(Number(selection.value));
    grip.textContent = held ? 'Release held ball' : 'Hold ball';
    grip.setAttribute('aria-pressed', String(held));
  }

  function setPaused(value) {
    paused = value;
    pause.textContent = value ? 'Resume' : 'Pause';
    pause.setAttribute('aria-pressed', String(value));
    if (value) stopFrame();
    else wake();
  }

  function reset() {
    stopFrame();
    if (drag && canvas.hasPointerCapture(drag.pointer)) canvas.releasePointerCapture(drag.pointer);
    drag = null;
    canvas.classList.remove('is-dragging');
    keyboardHolds.clear();
    for (const ball of balls) Object.assign(ball, { angle: 0, omega: 0 });
    syncHolds();
    paused = false;
    pause.textContent = 'Pause';
    pause.setAttribute('aria-pressed', 'false');
    impact.value = '0.00 m/s';
    readings();
    draw();
    status.textContent = 'All five balls are at rest.';
  }

  function hit(event) {
    const bounds = canvas.getBoundingClientRect();
    let nearest = -1;
    let minimum = radius * geometry.scale + 7;
    for (let index = 0; index < balls.length; index += 1) {
      const point = ballPoint(index);
      const distance = Math.hypot(event.clientX - bounds.left - point.x, event.clientY - bounds.top - point.y);
      if (distance < minimum) {
        nearest = index;
        minimum = distance;
      }
    }
    return nearest;
  }

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    const index = hit(event);
    if (index < 0) return;
    keyboardHolds.delete(index);
    const indices = [index];
    drag = { pointer: event.pointerId, index, indices, x: event.clientX,
      initial: balls[index].angle, start: balls.map(ball => ball.angle) };
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add('is-dragging');
    syncHolds();
    readings();
    draw();
    status.textContent = indices.length === 1 ? 'Ball ' + (index + 1) + ' held.' : indices.length + ' balls held.';
  });

  canvas.addEventListener('pointermove', event => {
    if (!drag) {
      canvas.classList.toggle('is-grabbable', hit(event) >= 0);
      return;
    }
    if (drag.pointer !== event.pointerId) return;
    const delta = (event.clientX - drag.x) / (length * geometry.scale);
    // A sideways pull carries adjacent balls only when their surfaces meet.
    let target = Math.max(-maxLift, Math.min(maxLift, drag.initial + delta));
    for (const held of keyboardHolds) {
      if (held < drag.index) target = Math.max(target, balls[held].angle);
      if (held > drag.index) target = Math.min(target, balls[held].angle);
    }
    const side = Math.sign(target);
    const edge = side < 0 ? 0 : balls.length - 1;
    const chosen = drag.index === edge ? group(side).filter(i => !keyboardHolds.has(i)) : [drag.index];
    const moved = new Set(chosen);
    for (let i = drag.index + side; side && balls[i]; i += side) {
      if (side * balls[i].angle < side * target) moved.add(i);
    }
    for (const i of drag.indices) {
      if (!moved.has(i)) balls[i].angle = side * drag.start[i] > 0 ? drag.start[i] : 0;
    }
    drag.indices = [...moved];
    for (const i of moved) {
      balls[i].angle = target;
    }
    syncHolds();
    readings();
    draw();
  });

  function releasePointer(event) {
    if (!drag || drag.pointer !== event.pointerId) return;
    drag = null;
    canvas.classList.remove('is-dragging');
    syncHolds();
    wake();
  }
  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);
  canvas.addEventListener('lostpointercapture', releasePointer);

  for (const button of controls.querySelectorAll('[data-cradle-side]')) {
    button.addEventListener('click', () => {
      const side = Number(button.dataset.cradleSide);
      const lifted = group(side);
      for (const index of lifted) {
        keyboardHolds.delete(index);
        Object.assign(balls[index], { angle: .42 * side, omega: 0 });
      }
      syncHolds();
      setPaused(false);
      readings();
      draw();
      status.textContent = lifted.length + (lifted.length === 1 ? ' ball released.' : ' balls released.');
    });
  }
  count.addEventListener('change', draw);
  selection.addEventListener('change', syncHolds);
  grip.addEventListener('click', () => {
    const index = Number(selection.value);
    const wasHeld = keyboardHolds.delete(index);
    if (!wasHeld) keyboardHolds.add(index);
    syncHolds();
    readings();
    draw();
    wake();
    status.textContent = 'Ball ' + (index + 1) + (wasHeld ? ' released.' : ' held.');
  });
  document.querySelector('#cradle-reset').addEventListener('click', reset);
  pause.addEventListener('click', () => setPaused(!paused));
  window.addEventListener('physicsthemechange', resize);
  new ResizeObserver(resize).observe(canvas);
  controls.hidden = false;
  resize();
})();

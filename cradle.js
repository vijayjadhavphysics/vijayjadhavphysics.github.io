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
  const contactStiffness = 6e6;
  const contactLoss = 0.10;
  const airDrag = 0.12;
  const stepSize = 1 / 14000;
  const maxLift = 0.57;
  const balls = Array.from({ length: 5 }, (_, index) => ({
    pivot: (index - 2) * 2 * radius, angle: 0, omega: 0, depth: 0, depthRate: 0, held: false,
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    sin: 0, cos: 1, sinDepth: 0, cosDepth: 1, acceleration: 0, depthAcceleration: 0
  }));
  const keyboardHolds = new Set();
  const touching = new Set();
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
    let strongestImpact = 0;
    for (const ball of balls) {
      ball.sin = Math.sin(ball.angle);
      ball.cos = Math.cos(ball.angle);
      ball.sinDepth = Math.sin(ball.depth);
      ball.cosDepth = Math.cos(ball.depth);
      ball.x = ball.pivot + length * ball.sin * ball.cosDepth;
      ball.y = length * ball.cos * ball.cosDepth;
      ball.z = length * ball.sinDepth;
      ball.vx = length * (ball.cos * ball.cosDepth * ball.omega - ball.sin * ball.sinDepth * ball.depthRate);
      ball.vy = -length * (ball.sin * ball.cosDepth * ball.omega + ball.cos * ball.sinDepth * ball.depthRate);
      ball.vz = length * ball.cosDepth * ball.depthRate;
      ball.acceleration = (-gravity / length * ball.sin + 2 * ball.sinDepth * ball.omega * ball.depthRate) / ball.cosDepth - airDrag * ball.omega;
      ball.depthAcceleration = -gravity / length * ball.cos * ball.sinDepth
        - ball.sinDepth * ball.cosDepth * ball.omega ** 2 - airDrag * ball.depthRate;
    }
    for (let first = 0; first < balls.length - 1; first += 1) {
      for (let second = first + 1; second < balls.length; second += 1) {
        const left = balls[first];
        const right = balls[second];
        const pair = first * balls.length + second;
        const dx = right.x - left.x;
        const dy = right.y - left.y;
        const dz = right.z - left.z;
        const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const overlap = 2 * radius - distance;
        if (overlap <= 0 || distance < 1e-6) {
          if (overlap < -1e-6) touching.delete(pair);
          continue;
        }
        const nx = dx / distance;
        const ny = dy / distance;
        const nz = dz / distance;
        const closing = (left.vx - right.vx) * nx + (left.vy - right.vy) * ny + (left.vz - right.vz) * nz;
        if (!touching.has(pair) && closing > 0.025) {
          strongestImpact = Math.max(strongestImpact, closing);
          touching.add(pair);
        }
        const force = contactStiffness * overlap * Math.sqrt(overlap) * Math.max(0, 1 + contactLoss * closing);
        const forcePerMassLength = force / (mass * length);
        applyContact(left, -forcePerMassLength, nx, ny, nz);
        applyContact(right, forcePerMassLength, nx, ny, nz);
      }
    }
    for (const ball of balls) {
      if (ball.held) continue;
      ball.omega += ball.acceleration * stepSize;
      ball.angle += ball.omega * stepSize;
      ball.depthRate += ball.depthAcceleration * stepSize;
      ball.depth += ball.depthRate * stepSize;
      // The suspension has finite clearance before a ball reaches the frame.
      if (Math.abs(ball.depth) > 1.1) {
        ball.depth = Math.sign(ball.depth) * 1.1;
        ball.depthRate *= -.35;
      }
    }
    return strongestImpact;
  }

  function applyContact(ball, force, nx, ny, nz) {
    ball.acceleration += force * (ball.cos * nx - ball.sin * ny) / ball.cosDepth;
    ball.depthAcceleration += force * (-ball.sinDepth * (ball.sin * nx + ball.cos * ny) + ball.cosDepth * nz);
  }

  function readings() {
    let px = 0;
    let ke = 0;
    let pe = 0;
    for (const ball of balls) {
      const inPlaneSpeed = length * Math.cos(ball.depth) * ball.omega;
      const depthSpeed = length * ball.depthRate;
      px += mass * (inPlaneSpeed * Math.cos(ball.angle) - depthSpeed * Math.sin(ball.angle) * Math.sin(ball.depth));
      ke += mass * (inPlaneSpeed ** 2 + depthSpeed ** 2) / 2;
      pe += mass * gravity * length * (1 - Math.cos(ball.angle) * Math.cos(ball.depth));
    }
    momentum.value = (Math.abs(px) < .0005 ? '0.000' : px.toFixed(3)) + ' kg·m/s';
    kinetic.value = (ke * 1000).toFixed(1) + ' mJ';
    potential.value = (pe * 1000).toFixed(1) + ' mJ';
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
    const moving = balls.some(ball => !ball.held && (Math.hypot(ball.angle, ball.depth) > .002 || Math.hypot(ball.omega, ball.depthRate) > .014));
    if (moving) frame = requestAnimationFrame(animate);
    else {
      stopFrame();
      for (const ball of balls) {
        if (!ball.held) {
          ball.angle = 0;
          ball.omega = 0;
          ball.depth = 0;
          ball.depthRate = 0;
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
      x: geometry.center + (ball.pivot + length * Math.sin(ball.angle) * Math.cos(ball.depth)) * geometry.scale,
      y: geometry.rail + length * (Math.cos(ball.angle) * Math.cos(ball.depth) - .55 * Math.sin(ball.depth)) * geometry.scale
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
    const points = balls.map((_, index) => ballPoint(index));
    for (const { x, y, pivot } of points) {
      // Two taut strings meet at the top of each ball.
      line(pivot - r * .58, rail - 2, x, y - r, palette.line);
      line(pivot + r * .58, rail - 2, x, y - r, palette.line);
    }
    for (const [index, ball] of balls.entries()) {
      const { x, y, pivot } = points[index];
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
        ball.depthRate = 0;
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
    touching.clear();
    for (const ball of balls) Object.assign(ball, { angle: 0, omega: 0, depth: 0, depthRate: 0 });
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
    const side = index === 0 ? -1 : index === balls.length - 1 ? 1 : 0;
    const alreadyMoving = balls.some(ball => Math.hypot(ball.omega, ball.depthRate) > .06);
    const indices = side && !alreadyMoving ? group(side) : [index];
    drag = { pointer: event.pointerId, indices, side, x: event.clientX, y: event.clientY,
      initial: indices.map(id => balls[id].angle), depth: balls[index].depth };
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
    if (!drag.side) {
      const up = (drag.y - event.clientY) / (length * geometry.scale);
      const ball = balls[drag.indices[0]];
      ball.depth = Math.max(-maxLift, Math.min(maxLift, drag.depth + up + delta * .72));
      readings();
      draw();
      return;
    }
    for (const [offset, id] of drag.indices.entries()) {
      const initial = drag.initial[offset];
      const towardOutside = drag.side * (initial + delta);
      balls[id].angle = drag.side * Math.max(Math.min(0, drag.side * initial), Math.min(maxLift, towardOutside));
    }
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
        Object.assign(balls[index], { angle: .42 * side, omega: 0, depth: 0, depthRate: 0 });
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

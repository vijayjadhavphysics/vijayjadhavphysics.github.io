(() => {
  const canvas = document.querySelector('#cradle');
  const context = canvas.getContext('2d');
  if (!context) return;

  const controls = document.querySelector('.cradle-controls');
  const status = document.querySelector('#cradle-status');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const desktop = matchMedia('(min-width: 801px)');
  const atContact = Math.PI / 2;
  const maxAngle = 0.53;
  const angularFrequency = 3.9;
  const energyRetention = 0.76;

  let geometry;
  let palette;
  let frame = null;
  let previousTime = 0;
  let angle = 0;
  let phase = 0;
  let amplitude = 0;
  let movingSide = -1;
  let drag = null;
  let transferred = false;

  function pivotX(index) {
    return geometry.center + (index - 2) * geometry.radius * 2;
  }

  function pointFor(index, swing) {
    return {
      x: pivotX(index) + geometry.length * Math.sin(swing),
      y: geometry.rail + geometry.length * Math.cos(swing)
    };
  }

  function line(x1, y1, x2, y2, color, weight) {
    context.strokeStyle = color;
    context.lineWidth = weight;
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
  }

  function draw() {
    const { width, height, center, radius, rail, length } = geometry;
    const restingY = rail + length;
    context.clearRect(0, 0, width, height);

    const floor = restingY + radius * 2.12;
    const shadow = context.createRadialGradient(center, 0, 1, center, 0, radius * 7.3);
    shadow.addColorStop(0, palette.shadow);
    shadow.addColorStop(1, 'transparent');
    context.save();
    context.translate(0, floor);
    context.scale(1, 0.13);
    context.fillStyle = shadow;
    context.fillRect(0, -radius * 8, width, radius * 16);
    context.restore();
    line(Math.max(0, center - radius * 10), floor, Math.min(width, center + radius * 8), floor, palette.grid, 1);

    if (desktop.matches) {
      const guide = context.createLinearGradient(0, 0, width * .58, 0);
      guide.addColorStop(0, 'transparent');
      guide.addColorStop(.55, palette.grid);
      guide.addColorStop(1, 'transparent');
      context.setLineDash([2, 8]);
      line(0, height * .45, width * .58, height * .45, guide, 1);
      context.setLineDash([]);
    }
    const left = Math.max(13, center - radius * (desktop.matches ? 11.2 : 8.2));
    const right = Math.min(width - 13, center + radius * 7);
    line(left, rail - 6, right, rail - 6, palette.steel, 1);
    line(left, rail - 2, right, rail - 2, palette.ink, 2);
    line(left + 7, rail - 10, right - 7, rail - 10, palette.line, 1);
    line(left, rail - 2, left + 7, rail - 10, palette.line, 1);
    line(right, rail - 2, right - 7, rail - 10, palette.line, 1);

    for (const side of [-1, 1]) {
      const pivot = pivotX(side < 0 ? 0 : 4);
      context.beginPath();
      context.strokeStyle = palette.line;
      context.lineWidth = 1;
      context.setLineDash([2, 7]);
      context.arc(pivot, rail, length, atContact + Math.min(0, -side * maxAngle),
                  atContact + Math.max(0, -side * maxAngle));
      context.stroke();
      context.setLineDash([]);
    }

    for (let index = 0; index < 5; index += 1) {
      const isMoving = index === (movingSide < 0 ? 0 : 4);
      const point = pointFor(index, isMoving ? angle : 0);
      const x = pivotX(index);
      const spread = radius * .25;
      line(x - spread, rail, point.x - spread * .65, point.y - radius * .86, palette.line, 1);
      line(x + spread, rail, point.x + spread * .65, point.y - radius * .86, palette.steel, 1);
      line(point.x - 3, point.y - radius - 2, point.x + 3, point.y - radius - 2, palette.ink, 2);
      const metal = context.createRadialGradient(
        point.x - radius * .31, point.y - radius * .43, radius * .08,
        point.x + radius * .02, point.y + radius * .04, radius * 1.06
      );
      metal.addColorStop(0, '#ffffff');
      metal.addColorStop(.17, palette.highlight);
      metal.addColorStop(.56, palette.steel);
      metal.addColorStop(.81, '#2b2b2b');
      metal.addColorStop(.94, palette.edge);
      metal.addColorStop(1, '#1d1d1d');
      context.beginPath();
      context.arc(point.x, point.y, radius - .25, 0, 2 * Math.PI);
      context.fillStyle = metal;
      context.fill();
      context.strokeStyle = palette.edge;
      context.lineWidth = .7;
      context.stroke();
    }
  }

  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const scale = Math.min(window.devicePixelRatio || 1, 3);
    if (canvas.width !== Math.round(width * scale)) canvas.width = Math.round(width * scale);
    if (canvas.height !== Math.round(height * scale)) canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    const radius = Math.min(34, width / 22, height / 11);
    geometry = {
      width, height, radius,
      center: width * (desktop.matches ? .62 : .50),
      rail: height * .17,
      length: Math.min(width * .31, height * .62)
    };
    const tokens = getComputedStyle(canvas);
    palette = {
      ink: tokens.getPropertyValue('--ink').trim(),
      line: tokens.getPropertyValue('--field-line').trim(),
      grid: tokens.getPropertyValue('--line').trim(),
      steel: tokens.getPropertyValue('--steel-middle').trim(),
      edge: tokens.getPropertyValue('--steel-edge').trim(),
      highlight: tokens.getPropertyValue('--steel-light').trim(),
      shadow: tokens.getPropertyValue('--shadow').trim()
    };
    draw();
  }

  function stop() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    previousTime = 0;
  }

  function reset() {
    stop();
    if (drag && canvas.hasPointerCapture(drag.pointer)) canvas.releasePointerCapture(drag.pointer);
    drag = null;
    canvas.classList.remove('is-dragging');
    angle = 0;
    draw();
    status.textContent = 'Cradle reset. All five balls are at rest.';
  }

  function step(time) {
    if (previousTime) phase += Math.min((time - previousTime) / 1000, .05) * angularFrequency;
    previousTime = time;
    if (phase >= atContact) {
      phase -= Math.PI;
      movingSide *= -1;
      amplitude *= Math.sqrt(energyRetention);
      if (!transferred) {
        status.textContent = (movingSide < 0 ? 'Left' : 'Right') + ' ball swings outward after the impact.';
        transferred = true;
      }
      if (amplitude < .048) {
        stop();
        angle = 0;
        draw();
        status.textContent = 'Cradle has come to rest.';
        return;
      }
    }
    angle = movingSide * amplitude * Math.cos(phase);
    draw();
    frame = requestAnimationFrame(step);
  }

  function release(side, lift) {
    stop();
    if (reducedMotion.matches) {
      movingSide = -side;
      angle = movingSide * lift * Math.sqrt(energyRetention);
      draw();
      status.textContent = (movingSide < 0 ? 'Left' : 'Right') + ' ball is raised to show the transfer after impact.';
      return;
    }
    movingSide = side;
    amplitude = lift;
    angle = side * lift;
    phase = 0;
    transferred = false;
    draw();
    status.textContent = (side < 0 ? 'Left' : 'Right') + ' ball released.';
    frame = requestAnimationFrame(step);
  }

  function hitSide(event) {
    const bounds = canvas.getBoundingClientRect();
    for (const side of [-1, 1]) {
      const point = pointFor(side < 0 ? 0 : 4, side === movingSide ? angle : 0);
      if (Math.hypot(event.clientX - bounds.left - point.x, event.clientY - bounds.top - point.y)
        <= geometry.radius + 8) return side;
    }
    return 0;
  }

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    const side = hitSide(event);
    if (!side) return;
    stop();
    if (movingSide !== side) angle = 0;
    movingSide = side;
    drag = { pointer: event.pointerId, startX: event.clientX, lift: Math.abs(angle) };
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add('is-dragging');
    draw();
  });

  canvas.addEventListener('pointermove', event => {
    if (!drag) {
      canvas.classList.toggle('is-grabbable', Boolean(hitSide(event)));
      return;
    }
    if (drag.pointer !== event.pointerId) return;
    const pull = movingSide * (event.clientX - drag.startX);
    const distance = Math.sin(drag.lift) + pull / geometry.length;
    const lift = Math.asin(Math.max(0, Math.min(Math.sin(maxAngle), distance)));
    angle = movingSide * lift;
    draw();
  });

  canvas.addEventListener('pointerup', event => {
    if (!drag || drag.pointer !== event.pointerId) return;
    drag = null;
    canvas.classList.remove('is-dragging');
    release(movingSide, Math.abs(angle) > .05 ? Math.abs(angle) : .32);
  });
  canvas.addEventListener('pointercancel', reset);

  for (const button of controls.querySelectorAll('[data-cradle-side]')) {
    button.addEventListener('click', () => {
      reset();
      release(Number(button.dataset.cradleSide), .45);
    });
  }
  document.querySelector('#cradle-reset').addEventListener('click', reset);
  reducedMotion.addEventListener('change', reset);
  window.addEventListener('physicsthemechange', resize);
  new ResizeObserver(resize).observe(canvas);
  controls.hidden = false;
  resize();
})();

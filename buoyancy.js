(() => {
  const get = PhysicsLab.element;
  const g = 9.81;
  const blockDensity = 2400;
  const floatVolume = .001;
  const immersed = {
    fluid: get('immersion-fluid'), volume: get('immersion-volume'), depth: get('immersion-depth'),
    canvas: get('immersion-canvas')
  };
  const floating = {
    fluid: get('floating-fluid'), density: get('floating-density'), canvas: get('floating-canvas')
  };
  let grip = null;
  const liquidName = menu => menu.selectedOptions[0].textContent.split(' · ')[0];
  const n = force => force.toFixed(2) + ' N';

  function measureImmersion() {
    const fraction = Number(immersed.depth.value) / 100;
    const volume = Number(immersed.volume.value);
    const displaced = fraction * volume;
    const weight = blockDensity * volume / 1e6 * g;
    const force = Number(immersed.fluid.value) * displaced / 1e6 * g;
    return { fraction, volume, displaced, weight, force, apparent: weight - force };
  }

  function measureFloating() {
    const liquid = Number(floating.fluid.value);
    const density = Number(floating.density.value);
    const fraction = Math.min(1, density / liquid);
    const weight = density * floatVolume * g;
    const force = liquid * floatVolume * fraction * g;
    const state = density < liquid ? 'Floating' : density === liquid ? 'Neutrally buoyant' : 'Sunk';
    return { density, fraction, weight, force, floor: Math.max(0, weight - force), state };
  }

  function tank(canvas, model, suspended) {
    const { context: ctx, width, height, ink, muted, line, font } = PhysicsLab.canvas(canvas);
    const left = width * .16;
    const right = width * .84;
    const top = height * .27;
    const bottom = height * .88;
    const size = Math.min(width * .19, height * .27) * (suspended ? Math.cbrt(model.volume / 450) : 1.06);
    const waterline = height * .51 - model.fraction * size * .13;
    const x = width * .5 - size / 2;
    let y = waterline - size * (1 - model.fraction);
    if (!suspended) {
      if (model.state === 'Sunk') y = bottom - size - 1;
      if (model.state === 'Neutrally buoyant') y = (waterline + bottom - size) / 2;
    }

    ctx.fillStyle = '#5885a442';
    ctx.fillRect(left + 1, waterline, right - left - 2, bottom - waterline);
    ctx.lineWidth = 2;
    ctx.strokeStyle = muted;
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(left, bottom);
    ctx.lineTo(right, bottom);
    ctx.lineTo(right, top);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = line;
    for (let tick = 1; tick <= 7; tick += 1) {
      const tickY = top + (bottom - top) * tick / 8;
      ctx.beginPath();
      ctx.moveTo(right - (tick % 2 === 0 ? 24 : 14), tickY);
      ctx.lineTo(right - 3, tickY);
      ctx.stroke();
    }
    if (suspended) {
      const scaleTop = height * .07;
      const scaleWidth = Math.min(114, width * .33);
      const springTop = scaleTop + 28;
      ctx.strokeStyle = ink;
      ctx.strokeRect(width * .5 - scaleWidth / 2, scaleTop, scaleWidth, 28);
      ctx.fillStyle = ink;
      ctx.font = '13px ' + font;
      ctx.textAlign = 'center';
      ctx.fillText(n(model.apparent), width * .5, scaleTop + 18);
      ctx.beginPath();
      ctx.moveTo(width * .5, springTop);
      for (let segment = 1; segment <= 6; segment += 1) {
        ctx.lineTo(width * .5 + (segment === 6 ? 0 : (segment % 2 ? -5 : 5)),
          springTop + Math.min(24, y - springTop) * segment / 6);
      }
      ctx.lineTo(width * .5, y);
      ctx.stroke();
    }
    ctx.fillStyle = suspended ? '#a9a19a' : '#aa9b78';
    ctx.fillRect(x, y, size, size);
    ctx.strokeStyle = ink;
    ctx.strokeRect(x, y, size, size);
    const submergedTop = Math.max(y, waterline);
    if (y + size > submergedTop) {
      ctx.fillStyle = '#5885a45a';
      ctx.fillRect(x + 1, submergedTop, size - 2, y + size - submergedTop - 1);
    }
    ctx.strokeStyle = '#698fac';
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(left, waterline);
    ctx.lineTo(right, waterline);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = muted;
    ctx.font = '12px ' + font;
    ctx.textAlign = 'center';
    ctx.fillText(suspended ? 'Lower the block to displace more liquid' : model.state, width * .5, height * .96);
    return { x, y, size };
  }

  let block;
  function updateImmersion() {
    const reading = measureImmersion();
    get('immersion-volume-label').value = reading.volume + ' mL';
    get('immersion-depth-label').value = Math.round(reading.fraction * 100) + '%';
    get('immersion-weight').value = n(reading.weight);
    get('immersion-scale').value = n(reading.apparent);
    get('immersion-force').value = n(reading.force);
    get('immersion-displaced').value = reading.displaced.toFixed(1) + ' mL';
    block = tank(immersed.canvas, reading, true);
  }

  function updateFloating() {
    const reading = measureFloating();
    get('floating-density-label').value = reading.density + ' kg/m³';
    get('floating-state').value = reading.state;
    get('floating-fraction').value = (reading.fraction * 100).toFixed(1) + '%';
    get('floating-weight').value = n(reading.weight);
    get('floating-force').value = n(reading.force);
    get('floating-floor').value = n(reading.floor);
    tank(floating.canvas, reading, false);
  }

  function withinBlock(event) {
    const bounds = immersed.canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    return x >= block.x - 8 && x <= block.x + block.size + 8 && y >= block.y - 8 && y <= block.y + block.size + 8;
  }

  immersed.canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || grip || !withinBlock(event)) return;
    grip = { pointer: event.pointerId, y: event.clientY, depth: Number(immersed.depth.value) };
    immersed.canvas.setPointerCapture(event.pointerId);
    immersed.canvas.classList.add('is-dragging');
  });
  immersed.canvas.addEventListener('pointermove', event => {
    if (!grip) {
      immersed.canvas.classList.toggle('is-grabbable', withinBlock(event));
      return;
    }
    if (event.pointerId !== grip.pointer) return;
    immersed.depth.value = String(Math.round(grip.depth + 100 * (event.clientY - grip.y) / (block.size * .87)));
    updateImmersion();
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    immersed.canvas.addEventListener(name, event => {
      if (grip?.pointer !== event.pointerId) return;
      grip = null;
      immersed.canvas.classList.remove('is-dragging');
    });
  }

  PhysicsLab.table('immersion', () => {
    const row = measureImmersion();
    return { cells: [liquidName(immersed.fluid), get('immersion-depth-label').value,
      row.displaced.toFixed(1), row.weight.toFixed(2), row.apparent.toFixed(2), row.force.toFixed(2)] };
  });
  PhysicsLab.table('floating', () => {
    const row = measureFloating();
    return { cells: [liquidName(floating.fluid), row.density, row.state,
      get('floating-fraction').value, row.weight.toFixed(2), row.force.toFixed(2)] };
  });

  for (const input of [immersed.fluid, immersed.volume, immersed.depth]) input.addEventListener('input', updateImmersion);
  for (const input of [floating.fluid, floating.density]) input.addEventListener('input', updateFloating);
  const update = () => { updateImmersion(); updateFloating(); };
  const observer = new ResizeObserver(update);
  observer.observe(immersed.canvas);
  observer.observe(floating.canvas);
  window.addEventListener('physicsthemechange', update);
  document.fonts.ready.then(update);
  update();
})();

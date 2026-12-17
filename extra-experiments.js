(() => {
  const get = PhysicsLab.element;
  const spring = { stiffness: get('hooke-stiffness'), mass: get('hooke-mass'), setup: get('hooke-setup'), chart: get('hooke-chart') };
  const circuit = { resistance: get('ohm-resistance'), voltage: get('ohm-voltage'), setup: get('ohm-setup'), chart: get('ohm-chart'), closed: false };

  function line(ctx, points, color, weight = 2) {
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.beginPath();
    for (const [index, [x, y]] of points.entries()) {
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  function plot(canvas, rows, xName, yName, scales) {
    const { context: ctx, width, height, ink, line: grid, muted, font } = PhysicsLab.canvas(canvas);
    const right = width - 22;
    const bottom = height - 38;
    const left = 52;
    const top = 24;
    const maxX = Math.max(scales[0], ...rows.map(row => row.x * 1.08));
    const maxY = Math.max(scales[1], ...rows.map(row => row.y * 1.08));
    const viewX = value => left + (right - left) * value / maxX;
    const viewY = value => bottom - (bottom - top) * value / maxY;
    ctx.font = '12px ' + font;
    ctx.fillStyle = muted;
    for (let tick = 0; tick <= 4; tick += 1) {
      const x = maxX * tick / 4;
      const y = maxY * tick / 4;
      line(ctx, [[viewX(x), top], [viewX(x), bottom]], grid, 1);
      line(ctx, [[left, viewY(y)], [right, viewY(y)]], grid, 1);
      ctx.textAlign = 'right';
      ctx.fillText(y.toFixed(1), left - 5, viewY(y) + 4);
      ctx.textAlign = 'center';
      ctx.fillText(x.toFixed(1), viewX(x), bottom + 15);
    }
    ctx.textAlign = 'left';
    ctx.fillText(yName, left, 13);
    ctx.textAlign = 'center';
    ctx.fillText(xName, (left + right) / 2, height - 4);
    ctx.fillStyle = ink;
    for (const reading of rows) {
      ctx.beginPath();
      ctx.arc(viewX(reading.x), viewY(reading.y), 4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!rows.length) ctx.fillText('Record a reading to plot it here.', (left + right) / 2, (top + bottom) / 2);
  }

  function measureSpring() {
    const stiffness = Number(spring.stiffness.value);
    const grams = Number(spring.mass.value);
    const force = 9.81 * grams / 1000;
    const extension = force / stiffness;
    const energy = .5 * stiffness * extension ** 2;
    return { key: stiffness, grams, energy, x: extension * 100, y: force };
  }

  function drawSpring(extension) {
    const { context: ctx, width, height, ink, muted, line: grid, font } = PhysicsLab.canvas(spring.setup);
    const center = width * .44;
    const ruler = width * .68;
    const top = 28;
    const baseline = height * .46;
    const limit = height * .86;
    const bottom = baseline + (limit - baseline) * extension / 20;
    line(ctx, [[center - 70, top], [center + 70, top]], ink, 4);
    const coils = [[center, top], [center, top + 12]];
    for (let turn = 1; turn < 20; turn += 1) {
      coils.push([center + (turn % 2 === 0 ? 11 : -11), top + 12 + (bottom - top - 12) * turn / 20]);
    }
    coils.push([center, bottom]);
    line(ctx, coils, ink);
    ctx.fillStyle = '#a2754a';
    ctx.fillRect(center - 20, bottom, 40, 24);
    line(ctx, [[ruler, baseline - 10], [ruler, limit + 6]], muted, 1);
    ctx.font = '12px ' + font;
    ctx.fillStyle = muted;
    ctx.setLineDash([4, 4]);
    line(ctx, [[center + 23, baseline], [ruler, baseline]], grid, 1);
    line(ctx, [[center + 23, bottom], [ruler, bottom]], muted, 1);
    ctx.setLineDash([]);
    for (let tick = 0; tick <= 20; tick += 2) {
      const y = baseline + (limit - baseline) * tick / 20;
      line(ctx, [[ruler, y], [ruler + (tick % 10 === 0 ? 11 : 5), y]], muted, 1);
      if (tick % 10 === 0) ctx.fillText(tick + ' cm', ruler + 15, y + 4);
    }
  }

  function measureCircuit() {
    const resistance = Number(circuit.resistance.value);
    const voltage = circuit.closed ? Number(circuit.voltage.value) : 0;
    const current = voltage / resistance * 1000;
    return { key: resistance, power: voltage * current, x: voltage, y: current };
  }

  function drawCircuit() {
    const { context: ctx, width, height, ink, muted, panel, font } = PhysicsLab.canvas(circuit.setup);
    ctx.save();
    ctx.scale(width / 420, height / 250);
    const wire = circuit.closed ? ink : muted;
    line(ctx, [[70, 95], [70, 55], [111, 55]], wire);
    line(ctx, [[111, 55], [151, circuit.closed ? 55 : 30]], wire);
    line(ctx, [[151, 55], [180, 55], [187, 46], [195, 64], [203, 46], [211, 64], [219, 46], [227, 55], [265, 55]], wire);
    line(ctx, [[305, 55], [350, 55], [350, 191], [70, 191], [70, 151]], wire);
    ctx.strokeStyle = wire;
    ctx.fillStyle = panel;
    ctx.strokeRect(44, 95, 52, 56);
    ctx.beginPath();
    ctx.arc(285, 55, 20, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
    ctx.font = '15px ' + font;
    ctx.textAlign = 'center';
    ctx.fillStyle = ink;
    ctx.fillText('DC', 70, 127);
    ctx.fillText('A', 285, 60);
    ctx.fillText(circuit.resistance.value + ' Ω', 202, 36);
    ctx.fillStyle = muted;
    ctx.fillText(circuit.closed ? 'Switch closed' : 'Switch open', 210, 224);
    ctx.restore();
  }

  function updateSpring() {
    const reading = measureSpring();
    get('hooke-mass-label').value = reading.grams + ' g';
    get('hooke-force').value = reading.y.toFixed(2) + ' N';
    get('hooke-extension').value = reading.x.toFixed(2) + ' cm';
    get('hooke-energy').value = (1000 * reading.energy).toFixed(1) + ' mJ';
    drawSpring(reading.x);
    plot(spring.chart, springReadings.filter(item => item.key === reading.key), 'Extension (cm)', 'Force (N)', [4, 1]);
  }

  function updateCircuit() {
    const reading = measureCircuit();
    get('ohm-voltage-label').value = Number(circuit.voltage.value).toFixed(1) + ' V';
    get('ohm-drop').value = reading.x.toFixed(2) + ' V';
    get('ohm-current').value = reading.y.toFixed(2) + ' mA';
    get('ohm-power').value = reading.power.toFixed(1) + ' mW';
    get('ohm-record').disabled = !circuit.closed;
    drawCircuit();
    plot(circuit.chart, circuitReadings.filter(item => item.key === reading.key), 'Voltage (V)', 'Current (mA)', [4, 10]);
  }

  const springReadings = PhysicsLab.table('hooke', () => {
    const row = measureSpring();
    return { ...row, cells: [row.key, row.grams, row.x.toFixed(2), row.y.toFixed(2)] };
  }, updateSpring);
  const circuitReadings = PhysicsLab.table('ohm', () => {
    if (!circuit.closed) return null;
    const row = measureCircuit();
    return { ...row, cells: [row.key, row.x.toFixed(2), row.y.toFixed(2), row.power.toFixed(1)] };
  }, updateCircuit);
  get('ohm-switch').addEventListener('click', event => {
    circuit.closed = !circuit.closed;
    event.currentTarget.textContent = circuit.closed ? 'Open switch' : 'Close switch';
    event.currentTarget.setAttribute('aria-pressed', String(circuit.closed));
    updateCircuit();
  });
  for (const input of [spring.stiffness, spring.mass]) input.addEventListener('input', updateSpring);
  for (const input of [circuit.resistance, circuit.voltage]) input.addEventListener('input', updateCircuit);
  const redraw = () => { updateSpring(); updateCircuit(); };
  const observer = new ResizeObserver(redraw);
  for (const target of [spring.setup, spring.chart, circuit.setup, circuit.chart]) observer.observe(target);
  window.addEventListener('physicsthemechange', redraw);
  document.fonts.ready.then(redraw);
  redraw();
})();

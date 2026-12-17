(() => {
  const get = PhysicsLab.element;
  const type = get('diode-type');
  const resistance = get('diode-resistance');
  const supply = get('diode-voltage');
  const circuit = get('diode-circuit');
  const chart = get('diode-chart');
  const status = get('diode-status');
  const record = get('diode-record');
  const switches = {
    ammeter: get('diode-connect-a'),
    voltmeter: get('diode-connect-v'),
    power: get('diode-power')
  };
  const connected = { ammeter: false, voltmeter: false, power: false };

  const diodes = {
    silicon: { forwardAtTen: 0.70, thermal: 0.045 },
    schottky: { forwardAtTen: 0.32, thermal: 0.038 },
    led: { forwardAtTen: 1.85, thermal: 0.063, breakdown: 5.5 },
    zener: { forwardAtTen: 0.72, thermal: 0.049, breakdown: 5.1 }
  };

  function diodeCurrent(voltage, model) {
    const saturation = .01 / Math.expm1(model.forwardAtTen / model.thermal);
    let current = saturation * Math.expm1(voltage / model.thermal);
    if (model.breakdown && voltage < -model.breakdown) current += .03 * (voltage + model.breakdown);
    return current;
  }

  function measure() {
    const source = Number(supply.value);
    const resistor = Number(resistance.value);
    const model = diodes[type.value];
    let lower = Math.min(0, source);
    let upper = Math.max(0, source);
    for (let i = 0; i < 46; i += 1) {
      const trial = (lower + upper) / 2;
      if (trial + resistor * diodeCurrent(trial, model) > source) upper = trial;
      else lower = trial;
    }
    const voltage = (lower + upper) / 2;
    const current = 1000 * (source - voltage) / resistor;
    return { source, resistor, voltage, current, type: type.value };
  }

  function meterCurrent(current) {
    return Math.abs(current) < .1
      ? (current * 1000).toFixed(2) + ' µA'
      : current.toFixed(3) + ' mA';
  }

  function drawCircuit() {
    const { context: ctx, width, height, ink, muted, line, panel, font } = PhysicsLab.canvas(circuit);
    const ready = connected.power && connected.ammeter;
    ctx.save();
    ctx.scale(width / 420, height / 250);
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.font = '14px ' + font;
    ctx.textAlign = 'center';
    ctx.fillStyle = ink;
    const path = (points, color = ready ? ink : muted) => {
      ctx.beginPath();
      ctx.strokeStyle = color;
      for (const [index, [x, y]] of points.entries()) {
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
    const circle = (x, y, label, active) => {
      ctx.beginPath();
      ctx.arc(x, y, 20, 0, 2 * Math.PI);
      ctx.fillStyle = panel;
      ctx.fill();
      ctx.strokeStyle = active ? ink : muted;
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.fillText(label, x, y + 5);
    };
    path([[63, 96], [63, 51], [105, 51]]);
    path([[140, 51], [187, 51]]);
    path([[105, 51], [140, connected.power ? 51 : 31]]);
    path([[187, 51], [193, 43], [201, 59], [209, 43], [217, 59], [225, 43], [233, 51], [262, 51]]);
    path([[302, 51], [334, 51], [334, 116]]);
    path([[334, 146], [334, 202], [63, 202], [63, 164]]);
    ctx.strokeStyle = ink;
    ctx.strokeRect(40, 96, 46, 68);
    ctx.fillText(Number(supply.value) < 0 ? '−' : '+', 63, 115);
    ctx.fillText('DC', 63, 135);
    ctx.fillText(Number(supply.value) < 0 ? '+' : '−', 63, 153);
    ctx.fillText('Power', 123, 20);
    ctx.fillText(resistance.selectedOptions[0].textContent, 209, 29);
    circle(282, 51, 'A', connected.ammeter);
    if (!connected.ammeter) {
      ctx.fillStyle = muted;
      ctx.fillText('open', 282, 88);
    }
    path([[321, 116], [347, 116], [334, 139], [321, 116]]);
    path(type.value === 'zener' ? [[319, 146], [323, 141], [345, 141], [349, 136]] : [[320, 141], [348, 141]]);
    path([[334, 141], [334, 146]]);
    if (type.value === 'led') {
      path([[349, 119], [359, 112], [355, 112]]);
      path([[354, 127], [364, 120], [360, 120]]);
      if (ready && Number(supply.value) > 0 && measure().current > .2) {
        ctx.fillStyle = '#c94c38';
        ctx.beginPath();
        ctx.arc(364, 103, 5, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
    ctx.setLineDash(connected.voltmeter ? [] : [4, 5]);
    path([[334, 98], [241, 98], [241, 111]], connected.voltmeter ? ink : line);
    path([[241, 151], [241, 169], [334, 169]], connected.voltmeter ? ink : line);
    ctx.setLineDash([]);
    circle(241, 131, 'V', connected.voltmeter);
    ctx.fillStyle = muted;
    ctx.fillText(connected.voltmeter ? 'parallel' : 'disconnected', 241, 194);
    ctx.fillText('Series circuit with current limiting resistor', 210, 230);
    ctx.restore();
  }

  function drawChart() {
    const { context: ctx, width, height, ink, muted, line, font } = PhysicsLab.canvas(chart);
    const points = rows.filter(row => row.type === type.value);
    const left = 54;
    const right = width - 17;
    const top = 24;
    const bottom = height - 39;
    const minV = Math.min(0, ...points.map(row => row.voltage)) * 1.13;
    const maxV = (Math.max(0, ...points.map(row => row.voltage)) || (minV === 0 ? 1 : 0)) * 1.13;
    const minI = Math.min(0, ...points.map(row => row.current)) * 1.15;
    const maxI = (Math.max(0, ...points.map(row => row.current)) || (minI === 0 ? .1 : 0)) * 1.15;
    const useMicroamps = Math.max(Math.abs(minI), Math.abs(maxI)) < .1;
    const x = v => left + (right - left) * (v - minV) / (maxV - minV);
    const y = i => bottom - (bottom - top) * (i - minI) / (maxI - minI);

    ctx.font = '12px ' + font;
    ctx.fillStyle = muted;
    ctx.strokeStyle = line;
    for (let tick = 0; tick <= 4; tick += 1) {
      const sampleV = minV + (maxV - minV) * tick / 4;
      const sampleI = minI + (maxI - minI) * tick / 4;
      ctx.beginPath();
      ctx.moveTo(x(sampleV), top);
      ctx.lineTo(x(sampleV), bottom);
      ctx.moveTo(left, y(sampleI));
      ctx.lineTo(right, y(sampleI));
      ctx.stroke();
      ctx.textAlign = 'right';
      ctx.fillText((useMicroamps ? sampleI * 1000 : sampleI).toFixed(2), left - 5, y(sampleI) + 4);
      ctx.textAlign = 'center';
      ctx.fillText(sampleV.toFixed(2), x(sampleV), bottom + 16);
    }
    ctx.fillText('Diode voltage (V)', width / 2, height - 4);
    ctx.textAlign = 'left';
    ctx.fillText(useMicroamps ? 'Current (µA)' : 'Current (mA)', left, 14);
    ctx.strokeStyle = muted;
    ctx.beginPath();
    ctx.moveTo(x(0), top);
    ctx.lineTo(x(0), bottom);
    ctx.moveTo(left, y(0));
    ctx.lineTo(right, y(0));
    ctx.stroke();
    ctx.fillStyle = ink;
    for (const point of points) {
      ctx.beginPath();
      ctx.arc(x(point.voltage), y(point.current), 4, 0, 2 * Math.PI);
      ctx.fill();
    }
    get('diode-plot-note').textContent = points.length
      ? points.length + ' recorded ' + (points.length === 1 ? 'point' : 'points') + ' for ' + type.selectedOptions[0].textContent + '.'
      : 'Record readings to build a plot for the selected diode.';
  }

  function update() {
    const live = connected.power && connected.ammeter;
    const reading = measure();
    get('diode-v-supply').value = reading.source.toFixed(2) + ' V';
    get('diode-bias-state').textContent = reading.source > 0 ? 'Forward bias'
      : reading.source < 0 ? 'Reverse bias' : 'Zero bias';
    get('diode-v-read').value = live && connected.voltmeter ? reading.voltage.toFixed(3) + ' V' : '—';
    get('diode-i-read').value = live ? meterCurrent(reading.current) : '—';
    record.disabled = !(live && connected.voltmeter);
    drawCircuit();
    drawChart();
  }

  const rows = PhysicsLab.table('diode', () => {
    if (record.disabled) return null;
    const reading = measure();
    return { ...reading, cells: [type.selectedOptions[0].textContent, reading.resistor,
      reading.source.toFixed(2), reading.voltage.toFixed(4), reading.current.toFixed(6)] };
  }, drawChart);

  const meterNames = { ammeter: 'Ammeter', voltmeter: 'Voltmeter' };
  for (const [key, button] of Object.entries(switches)) {
    button.addEventListener('click', () => {
      const active = connected[key] = !connected[key];
      button.setAttribute('aria-pressed', String(active));
      button.textContent = key === 'power' ? (active ? 'Power on' : 'Power off')
        : meterNames[key] + (active ? ' · connected' : ' · disconnected');
      status.textContent = connected.power
        ? (connected.ammeter && connected.voltmeter ? 'Circuit live. Adjust supply voltage and record both readings.' : 'Circuit on. Connect both meters to record a reading.')
        : 'Power off. Connect the meters, then switch on the power.';
      update();
    });
  }
  get('diode-zero').addEventListener('click', () => {
    supply.value = '0';
    update();
  });
  for (const input of [type, resistance, supply]) input.addEventListener('input', update);
  window.addEventListener('physicsthemechange', update);
  const observer = new ResizeObserver(update);
  observer.observe(circuit);
  observer.observe(chart);
  document.fonts.ready.then(update);
  update();
})();

const chart = document.querySelector('#diode-chart');
const ctxDiode = chart.getContext('2d');
const diodeType = document.querySelector('#diode-type');
const voltageSlider = document.querySelector('#diode-voltage');
const voltageValue = document.querySelector('#diode-voltage-value');
const currentValue = document.querySelector('#diode-current');
const diodeNote = document.querySelector('#diode-note');

const diodeModels = {
  silicon: {
    atTen: 0.70, slope: 0.045, min: -1, max: 0.74, initial: 0.55,
    note: 'Forward current increases rapidly near 0.7 V in this example.'
  },
  schottky: {
    atTen: 0.32, slope: 0.038, min: -1, max: 0.35, initial: 0.25,
    note: 'Compare with silicon at the same current. The Schottky needs a smaller forward voltage.'
  },
  led: {
    atTen: 1.85, slope: 0.054, min: -1, max: 1.90, initial: 1.75,
    note: 'A red LED needs a larger forward voltage and emits light as current flows.'
  },
  zener: {
    atTen: 0.72, slope: 0.049, min: -5.7, max: 0.76, initial: -5.10,
    breakdown: 5.10,
    note: 'Sweep through −5.1 V to see the increase in reverse current near Zener breakdown.'
  }
};

function diodeCurrent(voltage, model) {
  const saturation = 10 / Math.expm1(model.atTen / model.slope);
  const forward = saturation * Math.expm1(voltage / model.slope);
  if (model.breakdown && voltage < -model.breakdown) {
    return forward + 30 * (voltage + model.breakdown);
  }
  return forward;
}

function fixedSigned(value, unit) {
  if (Math.abs(value) < 0.005) return '0.00 ' + unit;
  return (value < 0 ? '−' : '+') + Math.abs(value).toFixed(2) + ' ' + unit;
}

function drawDiode() {
  const model = diodeModels[diodeType.value];
  const voltage = Number(voltageSlider.value);
  const current = diodeCurrent(voltage, model);
  voltageValue.value = fixedSigned(voltage, 'V');
  currentValue.value = fixedSigned(current, 'mA');
  voltageSlider.setAttribute('aria-valuetext', voltageValue.value);
  chart.setAttribute('aria-label', 'Current versus voltage. Cursor at ' + voltageValue.value + ' and ' + currentValue.value + '.');

  const width = chart.clientWidth;
  const height = chart.clientHeight;
  const scale = window.devicePixelRatio || 1;
  chart.width = Math.round(width * scale);
  chart.height = Math.round(height * scale);
  ctxDiode.setTransform(scale, 0, 0, scale, 0, 0);

  const left = 38;
  const right = width - 23;
  const top = 26;
  const bottom = height - 35;
  const minCurrent = model.breakdown ? -20 : -4;
  const maxCurrent = 24;
  const xAt = value => left + (value - model.min) / (model.max - model.min) * (right - left);
  const yAt = value => top + (maxCurrent - value) / (maxCurrent - minCurrent) * (bottom - top);

  const tokens = getComputedStyle(chart);
  const ink = tokens.getPropertyValue('--ink').trim();
  const muted = tokens.getPropertyValue('--muted').trim();
  ctxDiode.font = '12px ' + tokens.getPropertyValue('--display');
  ctxDiode.fillStyle = muted;
  ctxDiode.strokeStyle = tokens.getPropertyValue('--line').trim();
  ctxDiode.textAlign = 'right';
  ctxDiode.textBaseline = 'middle';
  for (const tick of [-20, -10, 0, 10, 20]) {
    if (tick < minCurrent) continue;
    const y = yAt(tick);
    ctxDiode.beginPath();
    ctxDiode.moveTo(left, y);
    ctxDiode.lineTo(right, y);
    ctxDiode.stroke();
    ctxDiode.fillText(String(tick), left - 6, y);
  }
  ctxDiode.textAlign = 'center';
  for (const tick of model.breakdown ? [-5, -4, -3, -2, -1, 0] : [-1, -0.5, 0, 0.5, 1, 1.5]) {
    if (tick > model.max) continue;
    const x = xAt(tick);
    ctxDiode.beginPath();
    ctxDiode.moveTo(x, top);
    ctxDiode.lineTo(x, bottom);
    ctxDiode.stroke();
    ctxDiode.fillText(String(tick), x, bottom + 14);
  }
  ctxDiode.textAlign = 'left';
  ctxDiode.fillText('I (mA)', left, 12);
  ctxDiode.textAlign = 'right';
  ctxDiode.fillText('V (V)', width - 10, height - 9);

  ctxDiode.strokeStyle = ink;
  ctxDiode.lineWidth = 2;
  ctxDiode.beginPath();
  for (let step = 0; step <= 300; step += 1) {
    const nextVoltage = model.min + (model.max - model.min) * step / 300;
    const x = xAt(nextVoltage);
    const y = yAt(diodeCurrent(nextVoltage, model));
    if (step === 0) ctxDiode.moveTo(x, y);
    else ctxDiode.lineTo(x, y);
  }
  ctxDiode.stroke();

  ctxDiode.fillStyle = muted;
  ctxDiode.beginPath();
  ctxDiode.arc(xAt(voltage), yAt(current), 5, 0, 2 * Math.PI);
  ctxDiode.fill();
}

function setDiode() {
  const model = diodeModels[diodeType.value];
  voltageSlider.min = model.min;
  voltageSlider.max = model.max;
  voltageSlider.value = model.initial;
  diodeNote.textContent = model.note;
  drawDiode();
}

diodeType.addEventListener('change', setDiode);
voltageSlider.addEventListener('input', drawDiode);
new ResizeObserver(drawDiode).observe(chart);
window.addEventListener('physicsthemechange', drawDiode);
document.fonts.ready.then(drawDiode);
setDiode();

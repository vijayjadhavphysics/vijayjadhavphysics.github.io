// Values are the measured endpoints and reported intervals in each caption.
const comparisons = [
  ['Pristine', 'Irradiated', 82, 43, '°', 'The contact angle falls by 39°. The flatter drop indicates greater wetting.'],
  ['Neem-derived catalyst', 'Pt/C', .93, .96, ' V', 'The difference is 30 mV at zero current. Compare power under load separately.'],
  ['8–12 GHz', '9.4–10.4 GHz', 80, 95, '%', 'The lower end of the reported range rises by 15 percentage points in the narrower band.']
];
document.querySelectorAll('.paper-plot').forEach((figure, index) => {
  const [first, second, a, b, unit, explanation] = comparisons[index];
  const control = document.createElement('div');
  control.className = 'comparison';
  control.innerHTML = '<label>Explore the data <select><option>' + first + '</option><option>' + second +
    '</option></select></label><canvas role="img"></canvas><output></output><p>' + explanation + '</p>';
  figure.querySelector('figcaption').before(control);
  const select = control.querySelector('select');
  const canvas = control.querySelector('canvas');
  const output = control.querySelector('output');
  function draw() {
    const value = select.selectedIndex ? b : a;
    const ink = getComputedStyle(control).color;
    canvas.width = 640;
    canvas.height = 240;
    const ctx = canvas.getContext('2d');
    ctx.scale(2, 2);
    ctx.fillStyle = '#388fc7';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    if (index === 0) {
      const angle = value * Math.PI / 180;
      const radius = 110 / Math.sin(angle);
      ctx.beginPath();
      ctx.arc(160, 105 + radius * Math.cos(angle), radius, -Math.PI / 2 - angle, -Math.PI / 2 + angle);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(15, 105);
      ctx.lineTo(305, 105);
      ctx.moveTo(50, 105);
      ctx.lineTo(50 + 78 * Math.cos(angle), 105 - 78 * Math.sin(angle));
      ctx.stroke();
    } else {
      const start = index === 1 ? .9 : 75;
      const end = index === 1 ? 1 : 100;
      const position = v => 20 + 280 * (v - start) / (end - start);
      ctx.fillRect(position(value), 35, index === 1 ? 3 : position(99) - position(value), 30);
      ctx.fillStyle = ink;
      ctx.font = '13px Georgia';
      ctx.textAlign = 'center';
      for (let i = 0; i <= 5; i++) {
        const x = 20 + i * 56;
        ctx.fillRect(x, 70, 1, 8);
        ctx.fillText((start + i * (end - start) / 5).toFixed(index === 1 ? 2 : 0), x, 97);
      }
      ctx.fillRect(20, 70, 280, 1);
    }
    output.value = select.value + ' · ' + value + (index === 2 ? '–99' : '') + unit;
    canvas.setAttribute('aria-label', output.value);
  }
  select.onchange = draw;
  window.addEventListener('physicsthemechange', draw);
  draw();
});

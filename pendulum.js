const canvas = document.querySelector('#pendulum');
const ctx = canvas.getContext('2d');
const length = document.querySelector('#length');
const gravity = document.querySelector('#gravity');
const period = document.querySelector('#period');
const lengthValue = document.querySelector('#length-value');
const play = document.querySelector('#play');

const amplitude = Math.PI / 18;
let phase = 0;
let omega = 0;
let frame = null;
let previousTime = 0;

function draw() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const scale = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const pivotX = width * 0.47;
  const pivotY = 42;
  const radius = 36 + (height - 110) * Number(length.value) / Number(length.max);
  const angle = amplitude * Math.cos(phase);
  const bobX = pivotX + radius * Math.sin(angle);
  const bobY = pivotY + radius * Math.cos(angle);

  ctx.strokeStyle = '#66837f';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(pivotX, pivotY);
  ctx.lineTo(pivotX, pivotY + radius + 20);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = '#3c615b';
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, radius, Math.PI / 2 - amplitude * 1.7, Math.PI / 2 + amplitude * 1.7);
  ctx.stroke();

  ctx.strokeStyle = '#a6e3d1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pivotX - 27, pivotY);
  ctx.lineTo(pivotX + 27, pivotY);
  ctx.moveTo(pivotX, pivotY);
  ctx.lineTo(bobX, bobY);
  ctx.stroke();

  ctx.fillStyle = '#a6e3d1';
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, 4, 0, 2 * Math.PI);
  ctx.fill();

  const surface = ctx.createRadialGradient(bobX - 3, bobY - 4, 1, bobX, bobY, 12);
  surface.addColorStop(0, '#fff3cb');
  surface.addColorStop(0.47, '#edc477');
  surface.addColorStop(1, '#986846');
  ctx.fillStyle = surface;
  ctx.beginPath();
  ctx.arc(bobX, bobY, 12, 0, 2 * Math.PI);
  ctx.fill();
}

function updateModel() {
  const metres = Number(length.value);
  omega = Math.sqrt(Number(gravity.value) / metres);
  lengthValue.value = metres.toFixed(2) + ' m';
  period.value = (2 * Math.PI / omega).toFixed(2) + ' s';
  draw();
}

function advance(time) {
  if (previousTime) {
    phase = (phase + (time - previousTime) / 1000 * omega) % (2 * Math.PI);
  }
  previousTime = time;
  draw();
  frame = requestAnimationFrame(advance);
}

play.addEventListener('click', () => {
  if (frame === null) {
    previousTime = 0;
    frame = requestAnimationFrame(advance);
    play.textContent = 'Pause';
  } else {
    cancelAnimationFrame(frame);
    frame = null;
    play.textContent = 'Resume';
  }
});

length.addEventListener('input', updateModel);
gravity.addEventListener('change', updateModel);
window.addEventListener('resize', draw);
updateModel();

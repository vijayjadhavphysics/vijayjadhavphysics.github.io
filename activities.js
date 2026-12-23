(() => {
  const settings = {
    'pendulum-lab': [['Length (m)', .25, 1.5, .05, .75], ['Release angle (°)', 5, 85, 1, 35], ['Mass (kg)', .1, 2, .1, .5], ['Gravity (m/s²)', 1, 15, .01, 9.81]],
    geogebra: [['Mass (kg)', .2, 5, .1, 1], ['Stiffness (N/m)', 2, 80, 1, 20], ['Amplitude (m)', .05, .5, .01, .25]],
    lens: [['Object distance (cm)', 5, 60, 1, 30], ['Focal length (cm)', 5, 25, 1, 10]],
    refraction: [['Incidence (°)', 0, 89, 1, 30], ['Incident index', 1, 2, .01, 1.5], ['Transmitted index', 1, 2, .01, 1]]
  };
  const panels = [...document.querySelectorAll('.demo')];
  const catalogue = document.querySelector('#catalogue');
  let stop = () => {};

  function openLab() {
    stop();
    stop = () => {};
    const id = location.hash.slice(1);
    const active = panels.find(panel => panel.dataset.lab === id);
    catalogue.hidden = Boolean(active);
    for (const panel of panels) panel.hidden = panel !== active;
    if (active && Object.hasOwn(settings, id)) mount(active.querySelector('.apparatus'), id);
    window.scrollTo(0, 0);
  }

  function mount(root, id) {
    const mechanics = id === 'geogebra' || id === 'pendulum-lab';
    root.innerHTML = '<canvas class="lab-canvas" role="img"></canvas><div class="knobs"></div><div class="results"></div>';
    const canvas = root.querySelector('canvas');
    canvas.setAttribute('aria-label', root.parentElement.querySelector('h2').textContent + ' diagram');
    const results = root.querySelector('.results');
    const sliders = settings[id].map(([name, min, max, step, value]) => {
      const label = document.createElement('label');
      label.innerHTML = name + ' <output>' + value + '</output><input type="range">';
      const input = label.querySelector('input');
      Object.assign(input, { min, max, step, value });
      input.oninput = () => {
        label.querySelector('output').value = input.value;
        reset();
      };
      root.querySelector('.knobs').append(label);
      return input;
    });
    let frame, previous, time, angle, speed, period;
    const play = document.createElement('button');
    if (mechanics) {
      const restart = document.createElement('button');
      restart.textContent = 'Reset';
      restart.onclick = reset;
      play.className = restart.className = 'button secondary';
      play.onclick = () => {
        if (frame) pause();
        else {
          previous = performance.now();
          play.textContent = 'Pause';
          frame = requestAnimationFrame(tick);
        }
      };
      root.append(play, restart);
    }
    function pause() {
      cancelAnimationFrame(frame);
      frame = null;
      play.textContent = time ? 'Resume' : 'Start';
    }
    function reset() {
      time = speed = 0;
      pause();
      if (id === 'pendulum-lab') {
        const [length, degrees, , g] = sliders.map(input => +input.value);
        angle = degrees * Math.PI / 180;
        // Complete elliptic integral by the arithmetic-geometric mean.
        let a = 1, b = Math.cos(angle / 2);
        for (let i = 0; i < 8; i++) [a, b] = [(a + b) / 2, Math.sqrt(a * b)];
        period = 2 * Math.PI * Math.sqrt(length / g) / a;
      }
      draw();
    }
    function tick(now) {
      const elapsed = Math.min(.08, (now - previous) / 1000);
      previous = now;
      time += elapsed;
      if (id === 'pendulum-lab') {
        const ratio = +sliders[3].value / +sliders[0].value;
        const steps = Math.ceil(elapsed * 600);
        const dt = elapsed / steps;
        for (let i = 0; i < steps; i++) {
          speed -= ratio * Math.sin(angle) * dt / 2;
          angle += speed * dt;
          speed -= ratio * Math.sin(angle) * dt / 2;
        }
      }
      draw();
      frame = requestAnimationFrame(tick);
    }
    function energies(ke, pe) {
      const total = ke + pe;
      results.innerHTML = '<p>Time ' + time.toFixed(2) + ' s · Period ' + period.toFixed(3) + ' s</p>' +
        [['TE', total], ['KE', ke], ['PE', pe]].map(([key, value]) =>
          '<div>' + key + ' <progress max="' + total + '" value="' + value + '"></progress> ' + value.toFixed(4) + ' J</div>').join('');
    }
    function draw() {
      const {context: ctx, width, height, ink, muted, line} = PhysicsLab.canvas(canvas);
      if (!width) return;
      const [a, b, c, g] = sliders.map(input => +input.value);
      const x = width / 2, y = height / 2;
      const blue = '#328dc6', red = '#dc673b';
      function segment(x1, y1, x2, y2, color = ink, dashed = false) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.7;
        ctx.setLineDash(dashed ? [5, 4] : []);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.fillStyle = ink;
      ctx.font = '14px Georgia';
      if (id === 'pendulum-lab') {
        const r = Math.min(x - 18, height - 45) * Math.sqrt(a / 1.5);
        const bx = x + r * Math.sin(angle), by = 20 + r * Math.cos(angle);
        segment(x - 45, 20, x + 45, 20);
        segment(x, 20, x, 20 + r, muted, true);
        segment(x, 20, bx, by);
        ctx.beginPath();
        ctx.arc(bx, by, 10 + c * 3, 0, 2 * Math.PI);
        ctx.fillStyle = blue;
        ctx.fill();
        energies(c * (a * speed) ** 2 / 2, c * g * a * (1 - Math.cos(angle)));
      } else if (id === 'geogebra') {
        const w = Math.sqrt(b / a);
        period = 2 * Math.PI / w;
        const dx = c * Math.cos(w * time);
        const pos = x + dx * width * .72;
        segment(10, 10, 10, 80);
        segment(10, 71, width - 5, 71, muted);
        for (let i = 0; i < 36; i++) {
          const spacing = (pos - 24) / 36;
          segment(10 + i * spacing, i % 2 ? 43 : 63, 10 + (i + 1) * spacing, i % 2 ? 63 : 43);
        }
        ctx.fillStyle = blue;
        ctx.fillRect(pos - 14, 35, 28, 36);
        ctx.fillText('x (m)', 8, 105);
        ctx.fillText('2T', width - 26, height - 8);
        const center = y + 43;
        segment(0, center, width, center, muted);
        const wave = i => center - c * 115 * Math.cos(4 * Math.PI * i / width);
        for (let i = 1; i <= width; i++) segment(i - 1, wave(i - 1), i, wave(i), blue);
        const cursor = (time / period % 2) * x;
        segment(cursor, center, cursor, wave(cursor), red);
        energies(.5 * a * (c * w * Math.sin(w * time)) ** 2, .5 * b * dx ** 2);
      } else if (id === 'lens') {
        const v = a === b ? Infinity : a * b / (a - b);
        const scale = (x - 10) / Math.max(a, b, Math.min(120, Math.abs(v)));
        const h = Math.min(52, (y - 18) / Math.max(1, Math.min(10, Math.abs(v / a))));
        const u = a * scale, f = b * scale;
        segment(0, y, width, y, muted);
        segment(x, 8, x, height - 8, blue);
        for (const focus of [x - f, x + f]) ctx.fillText('F', focus - 4, y + 17);
        segment(x - u, y, x - u, y - h);
        segment(x - u, y - h, x, y - h, red);
        segment(x, y - h, width, y - h + x * h / f, red);
        segment(x - u, y - h, width, y + x * h / u, blue);
        if (v < 0) {
          segment(x, y - h, 0, y - h - x * h / f, red, true);
          segment(x, y, 0, y - x * h / u, blue, true);
        }
        if (Number.isFinite(v)) segment(x + v * scale, y, x + v * scale, y + h * v / a, ink, v < 0);
        results.textContent = a === b ? 'Parallel rays · Image at infinity' :
          (v < 0 ? 'Virtual, upright' : 'Real, inverted') + ' · v = ' + v.toFixed(2) + ' cm · Magnification ' + (-v / a).toFixed(2) + (Math.abs(v) > 120 ? ' · Image outside view' : '');
      } else {
        const i = a * Math.PI / 180;
        const sine = b * Math.sin(i) / c;
        const r = Math.min(x, y) - 10;
        ctx.fillStyle = '#3498db25';
        ctx.fillRect(0, y, width, y);
        segment(0, y, width, y);
        segment(x, 0, x, height, muted, true);
        segment(x - r * Math.sin(i), y - r * Math.cos(i), x, y, red);
        if (sine > 1) segment(x, y, x + r * Math.sin(i), y - r * Math.cos(i), red);
        else segment(x, y, x + r * sine, y + r * Math.sqrt(1 - sine ** 2), blue);
        results.textContent = (sine > 1 ? 'Total internal reflection' : 'Refraction ' + (Math.asin(sine) * 180 / Math.PI).toFixed(2) + '°') +
          (b > c ? ' · Critical angle ' + (Math.asin(c / b) * 180 / Math.PI).toFixed(2) + '°' : '');
      }
    }
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    window.addEventListener('physicsthemechange', draw);
    reset();
    stop = () => {
      pause();
      observer.disconnect();
      window.removeEventListener('physicsthemechange', draw);
      root.replaceChildren();
    };
  }
  window.addEventListener('hashchange', openLab);
  openLab();
})();

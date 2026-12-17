const PhysicsLab = {
  element(id) { return document.getElementById(id); },

  canvas(canvas) {
    const context = canvas.getContext('2d');
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const scale = Math.min(window.devicePixelRatio || 1, 3);
    if (canvas.width !== Math.round(width * scale)) canvas.width = Math.round(width * scale);
    if (canvas.height !== Math.round(height * scale)) canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, width, height);
    const style = getComputedStyle(canvas);
    return { context, width, height, ink: style.getPropertyValue('--ink').trim(),
      muted: style.getPropertyValue('--muted').trim(), line: style.getPropertyValue('--line').trim(),
      panel: style.getPropertyValue('--panel').trim(), font: style.getPropertyValue('--display').trim() };
  },

  table(name, getReading, changed = () => {}) {
    const body = this.element(name + '-log');
    const status = this.element(name + '-log-status');
    const rows = [];
    const update = () => {
      status.textContent = rows.length === 0 ? 'No readings yet.'
        : rows.length + (rows.length === 1 ? ' reading recorded.' : ' readings recorded.');
      changed(rows);
    };
    this.element(name + '-record').addEventListener('click', () => {
      const reading = getReading();
      if (!reading) return;
      const row = body.insertRow();
      for (const value of reading.cells) row.insertCell().textContent = value;
      rows.push(reading);
      update();
    });
    this.element(name + '-clear').addEventListener('click', () => {
      rows.length = 0;
      body.replaceChildren();
      update();
    });
    return rows;
  }
};

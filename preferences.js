(() => {
  const themeKey = 'physics-theme';
  const soundKey = 'physics-sound';
  const root = document.documentElement;

  function getPreference(key) {
    try { return localStorage.getItem(key); }
    catch { return null; }
  }

  function savePreference(key, value) {
    try { localStorage.setItem(key, value); }
    catch { /* The controls still work if storage is blocked. */ }
  }

  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  let theme = getPreference(themeKey);
  let soundOn = getPreference(soundKey) !== 'off';

  function applyTheme() {
    const active = theme === 'day' || theme === 'night'
      ? theme
      : (systemTheme.matches ? 'night' : 'day');
    if (root.dataset.theme !== active) {
      root.dataset.theme = active;
      window.dispatchEvent(new Event('physicsthemechange'));
    }
  }

  applyTheme();

  document.addEventListener('DOMContentLoaded', () => {
    const toolbar = document.querySelector('.site-preferences');
    const themeControl = document.querySelector('#site-theme');
    const soundControl = document.querySelector('#site-sound');
    const soundState = document.querySelector('#sound-state');
    let context;
    let masterGain;
    let recording;
    let impactNoise;
    let lastImpact = -Infinity;

    function loadClickRecording() {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!context && AudioContext) {
        context = new AudioContext();
        masterGain = context.createGain();
        masterGain.connect(context.destination);
        fetch('audio/hi75-soft.mp3')
          .then(response => {
            if (!response.ok) throw new Error('Click recording unavailable');
            return response.arrayBuffer();
          })
          .then(bytes => context.decodeAudioData(bytes))
          .then(buffer => { recording = buffer; })
          .catch(() => { /* Use the short synthesized click if the recording is unavailable. */ });
      }
    }

    function playClick(isRelease) {
      if (!soundOn) return;
      loadClickRecording();
      if (!context) return;
      const play = () => {
        if (!soundOn) return;
        const start = context.currentTime;
        const volume = context.createGain();
        volume.connect(masterGain);
        if (recording) {
          const source = context.createBufferSource();
          source.buffer = recording;
          source.connect(volume);
          volume.gain.value = isRelease ? 0.20 : 0.24;
          const samples = Math.floor(recording.duration) - 1;
          const offset = 1 + Math.floor(Math.random() * Math.max(1, samples));
          source.start(start, offset + (isRelease ? 0.2 : 0), isRelease ? 0.8 : 0.2);
          source.onended = () => volume.disconnect();
        } else {
          const source = context.createOscillator();
          source.type = 'triangle';
          source.frequency.setValueAtTime(isRelease ? 850 : 620, start);
          source.frequency.exponentialRampToValueAtTime(140, start + 0.03);
          volume.gain.setValueAtTime(0.065, start);
          volume.gain.exponentialRampToValueAtTime(0.001, start + 0.045);
          source.connect(volume);
          source.start(start);
          source.stop(start + 0.05);
          source.onended = () => volume.disconnect();
        }
      };
      if (context.state === 'running') play();
      else context.resume().then(play).catch(() => {});
    }

    function renderSound() {
      soundState.textContent = soundOn ? 'Sound on' : 'Sound off';
      soundControl.setAttribute('aria-pressed', String(soundOn));
      soundControl.title = soundOn ? 'Mute sound' : 'Enable sound';
      if (masterGain) masterGain.gain.setValueAtTime(Number(soundOn), context.currentTime);
    }

    function renderTheme() {
      applyTheme();
      const next = root.dataset.theme === 'day' ? 'night' : 'day';
      const label = 'Switch to ' + next + ' mode';
      themeControl.setAttribute('aria-label', label);
      themeControl.title = label;
    }

    function playImpact(speed) {
      if (!soundOn || context?.state !== 'running') return;
      const start = context.currentTime;
      if (start - lastImpact < 0.045) return;
      lastImpact = start;
      const strength = Math.min(1, Math.sqrt(speed / 0.7));
      if (!impactNoise) {
        impactNoise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.022), context.sampleRate);
        const data = impactNoise.getChannelData(0);
        for (let i = 0; i < data.length; i += 1) {
          data[i] = (2 * Math.random() - 1) * Math.exp(-8 * i / data.length);
        }
      }
      const strike = context.createBufferSource();
      strike.buffer = impactNoise;
      const filter = context.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 1300;
      const transient = context.createGain();
      transient.gain.value = 0.19 * strength;
      strike.connect(filter).connect(transient).connect(masterGain);
      strike.start(start);
      strike.onended = () => transient.disconnect();

      for (const [frequency, level, decay] of [[2150, .06, .064], [4160, .048, .039], [6840, .026, .025]]) {
        const resonator = context.createOscillator();
        const envelope = context.createGain();
        resonator.frequency.value = frequency;
        envelope.gain.setValueAtTime(level * strength, start);
        envelope.gain.exponentialRampToValueAtTime(0.0001, start + decay);
        resonator.connect(envelope).connect(masterGain);
        resonator.start(start);
        resonator.stop(start + decay);
        resonator.onended = () => envelope.disconnect();
      }
    }

    renderTheme();
    renderSound();
    toolbar.hidden = false;

    themeControl.addEventListener('click', () => {
      theme = root.dataset.theme === 'day' ? 'night' : 'day';
      savePreference(themeKey, theme);
      renderTheme();
    });
    soundControl.addEventListener('click', () => {
      soundOn = !soundOn;
      savePreference(soundKey, soundOn ? 'on' : 'off');
      renderSound();
      if (soundOn) playClick(true);
    });
    document.addEventListener('pointerdown', event => {
      if (event.button === 0 && !soundControl.contains(event.target)) playClick(false);
    }, { capture: true, passive: true });
    document.addEventListener('click', event => {
      if (!soundControl.contains(event.target)) playClick(true);
    }, { capture: true, passive: true });

    window.addEventListener('cradleimpact', event => playImpact(event.detail.speed));
    window.addEventListener('storage', event => {
      if (event.key === themeKey) {
        theme = event.newValue;
        renderTheme();
      } else if (event.key === soundKey) {
        soundOn = event.newValue !== 'off';
        renderSound();
      }
    });
    systemTheme.addEventListener('change', renderTheme);
  });
})();

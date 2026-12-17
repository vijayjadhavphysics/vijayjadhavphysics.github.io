const launchGeoGebra = document.querySelector('#launch-geogebra');
const graphMount = document.querySelector('#geogebra-graph');
const graphStatus = document.querySelector('#geogebra-status');
launchGeoGebra.hidden = false;

launchGeoGebra.addEventListener('click', () => {
  launchGeoGebra.disabled = true;
  graphStatus.textContent = 'Loading GeoGebra…';

  const script = document.createElement('script');
  script.src = 'https://www.geogebra.org/apps/deployggb.js';

  function showFallback() {
    graphStatus.textContent = 'The embedded calculator could not load. Use the graphing calculator link above.';
  }

  script.addEventListener('error', showFallback, { once: true });
  script.addEventListener('load', () => {
    const timeout = window.setTimeout(showFallback, 25000);
    try {
      const applet = new window.GGBApplet({
        appName: 'graphing',
        width: Math.max(250, graphMount.clientWidth),
        height: 405,
        showAlgebraInput: true,
        showToolBar: true,
        showMenuBar: false,
        enableFileFeatures: false,
        appletOnLoad(api) {
          window.clearTimeout(timeout);
          api.evalCommand('a = Slider(0.5, 4, 0.1)');
          api.evalCommand('b = Slider(0.5, 3, 0.1)');
          api.evalCommand('c = Slider(-pi, pi, 0.1)');
          api.setValue('a', 2);
          api.setValue('b', 1);
          api.setValue('c', 0);
          api.evalCommand('f(x) = a cos(b x + c)');
          graphStatus.textContent = 'GeoGebra loaded. Move the sliders or edit the function.';
        }
      }, true);
      applet.inject(graphMount.id);
    } catch {
      window.clearTimeout(timeout);
      showFallback();
    }
  }, { once: true });

  document.head.append(script);
});

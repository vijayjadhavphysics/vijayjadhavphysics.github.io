(() => {
  const oldSections = {
    '#experiments': 'experiments.html',
    '#teaching': 'teaching.html',
    '#pendulum-lab': 'experiments.html#pendulum-lab',
    '#geogebra': 'experiments.html#geogebra',
    '#diode-lab': 'diode.html',
    '#research': 'research.html',
    '#contact': 'contact.html'
  };
  const destination = oldSections[location.hash];
  if (destination) location.replace(destination);
})();

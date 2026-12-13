const svg = document.querySelector('#wave');
const lines = document.querySelector('#wave-lines');
const control = document.querySelector('#motion-control');
const svgNs = 'http://www.w3.org/2000/svg';
const tau = 2 * Math.PI;
const gaussian = (x, center, width) => Math.exp(-(((x - center) / width) ** 2));
const paths = document.createDocumentFragment();

// Draw a ribbon of phase-shifted bass lines once; CSS moves it as a single layer.
for (let line = 0; line < 28; line += 1) {
  const phase = line / 27 - 0.5;
  const points = [];

  for (let step = 0; step <= 100; step += 1) {
    const x = step / 100;
    const crest = gaussian(x, 0.78, 0.23);
    const swell = gaussian(x, 0.54, 0.27);
    const y = 273
      - 43 * x
      + phase * (30 + 125 * crest)
      + (130 + phase * 54) * crest * Math.sin(tau * (1.33 * x - 0.2 + phase * 0.26))
      + (68 - phase * 18) * swell * Math.sin(tau * (1.8 * x - 0.76 - phase * 0.14));

    points.push(`${step === 0 ? 'M' : 'L'}${step * 14} ${y.toFixed(1)}`);
  }

  const path = document.createElementNS(svgNs, 'path');
  path.setAttribute('d', points.join(' '));
  path.setAttribute('opacity', (0.57 - 0.43 * Math.abs(phase)).toFixed(2));
  paths.append(path);
}

lines.append(paths);
control.hidden = false;
control.addEventListener('click', () => {
  const paused = svg.classList.toggle('is-paused');
  control.querySelector('span').textContent = paused ? 'Play motion' : 'Pause motion';
  control.querySelector('use').setAttribute('href', paused ? '#play' : '#pause');
});

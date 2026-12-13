'use strict';

// One-cell paths on a 48 × 48 grid. The moving scan is a separate CSS layer.
function drawPortrait(canvas) {
  const pen = canvas.getContext('2d');
  const [shade, collar, outline, light, glint] =
    ['#0c382e', '#267856', '#4daf79', '#72d995', '#a2f2b6'];
  pen.fillStyle = '#020e10';
  pen.fillRect(0, 0, 48, 48);

  function line(color, points) {
    pen.fillStyle = color;
    let [x,y] = points[0];
    pen.fillRect(x,y,1,1);
    for (const [u,v] of points.slice(1)) {
      const steps = Math.max(Math.abs(u-x), Math.abs(v-y));
      for (let i=1; i<=steps; i++) {
        pen.fillRect(Math.round(x+(u-x)*i/steps), Math.round(y+(v-y)*i/steps), 1, 1);
      }
      x=u; y=v;
    }
  }

  // Collar and shoulders.
  line(collar, [[5,47],[6,45],[9,43],[18,40],[18,36]]);
  line(collar, [[29,36],[29,40],[38,43],[41,45],[42,47]]);
  line(outline, [[17,41],[20,43],[27,43],[30,41]]);
  // Rounded jaw and ears.
  line(light, [[11,22],[11,27],[12,30],[15,34],[19,36],[22,37],
    [25,37],[28,36],[32,34],[35,30],[36,27],[36,22]]);
  line(outline, [[11,22],[9,21],[7,22],[7,25],[9,28],[11,28]]);
  line(outline, [[36,22],[38,21],[40,22],[40,25],[38,28],[36,28]]);
  // A single tousled silhouette and three bangs.
  line(outline, [[9,21],[8,16],[9,12],[12,9],[15,8],[14,5],[20,6],
    [26,4],[25,6],[31,7],[35,9],[38,13],[39,17],[38,21]]);
  line(light, [[11,22],[12,18],[17,14],[16,18],[20,16],[24,12],
    [23,17],[27,15],[30,12],[32,16],[35,18],[36,22]]);
  line(light, [[20,29],[22,30],[25,30],[27,29]]);
  line(shade, [[14,27],[16,27]]);
  line(shade, [[31,27],[33,27]]);

  // Match the original two 2 × 3 eyes. Move only this strip, never the head.
  const eyes = document.createElement('canvas');
  eyes.className = 'eyes';
  eyes.setAttribute('aria-hidden', 'true');
  eyes.width = 48;
  eyes.height = 3;
  const dots = eyes.getContext('2d');
  dots.fillStyle = glint;
  for (const x of [17, 28]) dots.fillRect(x, 0, 2, 3);
  canvas.after(eyes);
  followPointer(canvas, eyes);
}

// Language changes replace the portrait. Retire its timer and listeners first.
let releasePortrait;
function followPointer(face, eyes) {
  releasePortrait?.();
  const controller = new AbortController();
  const options = {passive: true, signal: controller.signal};
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false, timer, blink;
  const center = () => { eyes.style.translate = '0px 0px'; };

  function look(event) {
    if (!visible || reduced.matches || event.pointerType !== 'mouse') return;
    const rect = face.getBoundingClientRect();
    const unit = rect.width / 48;
    if (!unit) return;
    const dx = event.clientX - rect.left - 23.5 * unit;
    const dy = event.clientY - rect.top - 23.5 * unit;
    // Soft saturation: even at the opposite corner, travel stays below one cell.
    const distance = Math.hypot(dx, dy, rect.width * .88);
    eyes.style.translate = (dx / distance * unit) + 'px ' + (dy / distance * unit * .75) + 'px';
  }

  function scheduleBlink() {
    timer = setTimeout(() => {
      blink = eyes.animate([
        {transform: 'scaleY(1)'},
        {transform: 'scaleY(.33)', offset: .32},
        {transform: 'scaleY(.33)', offset: .53},
        {transform: 'scaleY(1)'}
      ], {duration: 168, easing: 'ease-in-out'});
      scheduleBlink();
    }, 3400 + Math.random() * 3300);
  }
  function sync() {
    clearTimeout(timer);
    if (visible && !document.hidden && !reduced.matches) scheduleBlink();
    else {
      blink?.cancel();
      center();
    }
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(face);
  window.addEventListener('pointermove', look, options);
  document.documentElement.addEventListener('pointerleave', center, options);
  window.addEventListener('blur', center, options);
  document.addEventListener('visibilitychange', sync, options);
  reduced.addEventListener('change', sync, options);
  releasePortrait = () => {
    observer.disconnect();
    controller.abort();
    clearTimeout(timer);
    blink?.cancel();
  };
}

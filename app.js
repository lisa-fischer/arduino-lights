// Lights control page
// Served by a tiny loader page on the R4; lives on GitHub Pages so it can be edited without re-uploading the sketch.
//
// API (must match the R4 sketch):
//   GET /settings  -> {"effect":1,"colours":["ff0000","ffffff"],"speed":5,"brightness":120}
//   GET /show?effect=1&colours=ff0000,ffffff&speed=5&brightness=120  -> same JSON back
 
// ---------------------------------------------------------------------------
// Effects: the id must match the effect number in the R4 sketch.
// To add an effect: add a line here, and a matching function + case in the sketch.
// ---------------------------------------------------------------------------
const EFFECTS = [
  { id: 0, name: 'Solid' },
  { id: 1, name: 'Race' },
  { id: 2, name: 'Flicker' },
  { id: 3, name: 'Twinkle' },
  { id: 4, name: 'Breathe' },
  { id: 5, name: 'Gradient' },
];
 
const MAX_COLOURS = 4;
 
// When the page is opened on GitHub Pages or as a local file, there is no board to talk to:
// the controls still work, but nothing is sent.
const DEMO = location.hostname.endsWith('github.io') || location.protocol === 'file:';
 
const state = {
  effect: 1,
  colours: ['#ff0000', '#ffffff'],
  speed: 5,
  brightness: 120,
};
 
// ---------------------------------------------------------------------------
// Talking to the board: one request at a time; if settings change while a
// request is on its way, the newest settings are sent as soon as it returns.
// ---------------------------------------------------------------------------
let busy = false;
let pending = false;
let debounceTimer = null;
 
function query() {
  const colours = state.colours.map(c => c.replace('#', '')).join(',');
  return `effect=${state.effect}&colours=${colours}&speed=${state.speed}&brightness=${state.brightness}`;
}
 
function send() {
  if (DEMO) { setStatus('Preview mode: open the page from the board to control the lights.'); return; }
  if (busy) { pending = true; return; }
  busy = true;
  fetch('/show?' + query(), { cache: 'no-store' })
    .then(r => { if (!r.ok) throw new Error(r.status); setStatus('Sent'); })
    .catch(() => setStatus('Could not reach the board.'))
    .finally(() => {
      busy = false;
      if (pending) { pending = false; send(); }
    });
}
 
// Wait until the user pauses for a moment before sending, so dragging a slider doesn't flood the board
function sendSoon() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(send, 150);
}
 
function loadFromBoard() {
  if (DEMO) { render(); setStatus('Preview mode: open the page from the board to control the lights.'); return; }
  fetch('/settings', { cache: 'no-store' })
    .then(r => r.json())
    .then(s => {
      state.effect = s.effect;
      state.colours = s.colours.map(c => '#' + c);
      state.speed = s.speed;
      state.brightness = s.brightness;
      render();
      setStatus('Connected');
    })
    .catch(() => { render(); setStatus('Could not load the current settings from the board.'); });
}
 
// ---------------------------------------------------------------------------
// Building the page
// ---------------------------------------------------------------------------
const app = document.getElementById('app');
 
function el(tag, attrs = {}, children = []) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'text') e.textContent = v;
    else e.setAttribute(k, v);
  }
  children.forEach(c => e.appendChild(c));
  return e;
}
 
function setStatus(text) {
  const s = document.getElementById('status');
  if (s) s.textContent = text;
}
 
function render() {
  app.innerHTML = '';
  app.appendChild(el('h1', { text: 'Lights' }));
 
  // Effect buttons
  app.appendChild(el('h2', { text: 'Effect' }));
  const effects = el('div', { class: 'effects' });
  EFFECTS.forEach(fx => {
    effects.appendChild(el('button', {
      class: fx.id === state.effect ? 'effect selected' : 'effect',
      text: fx.name,
      onclick: () => { state.effect = fx.id; render(); sendSoon(); },
    }));
  });
  app.appendChild(effects);
 
  // Colour pickers
  app.appendChild(el('h2', { text: 'Colours' }));
  const colours = el('div', { class: 'colours' });
  state.colours.forEach((c, i) => {
    const picker = el('input', {
      type: 'color',
      value: c,
      oninput: e => { state.colours[i] = e.target.value; updatePreview(); sendSoon(); },
    });
    const remove = el('button', {
      class: 'remove',
      'aria-label': 'Remove colour',
      text: '×',
      onclick: () => { state.colours.splice(i, 1); render(); sendSoon(); },
    });
    if (state.colours.length <= 1) remove.disabled = true;
    colours.appendChild(el('div', { class: 'colour' }, [picker, remove]));
  });
  if (state.colours.length < MAX_COLOURS) {
    colours.appendChild(el('button', {
      class: 'add',
      text: '+ Add colour',
      onclick: () => { state.colours.push('#00ff00'); render(); sendSoon(); },
    }));
  }
  app.appendChild(colours);
  app.appendChild(el('div', { id: 'preview', class: 'preview' }));
 
  // Sliders
  app.appendChild(slider('Speed', 'speed', 1, 10, 1));
  app.appendChild(slider('Brightness', 'brightness', 10, 255, 5));
 
  app.appendChild(el('div', { id: 'status', class: 'status' }));
  updatePreview();
}
 
function slider(label, key, min, max, step) {
  const value = el('span', { class: 'value', text: String(state[key]) });
  const input = el('input', {
    type: 'range', min, max, step, value: state[key],
    oninput: e => { state[key] = +e.target.value; value.textContent = e.target.value; sendSoon(); },
  });
  return el('label', { class: 'slider' }, [el('span', { text: label }), value, input]);
}
 
// A simple bar showing the chosen colours as a gradient
function updatePreview() {
  const p = document.getElementById('preview');
  if (!p) return;
  const c = state.colours;
  p.style.background = c.length === 1 ? c[0] : `linear-gradient(to right, ${c.join(', ')})`;
}
 
loadFromBoard();
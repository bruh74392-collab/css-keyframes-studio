// App State
let state = {
  stops: [
    { id: 1, percent: 0, scale: 1.0, rotate: 0, yOffset: 0 },
    { id: 2, percent: 50, scale: 1.5, rotate: 180, yOffset: -50 },
    { id: 3, percent: 100, scale: 1.0, rotate: 360, yOffset: 0 }
  ],
  selectedId: 2,
  isPlaying: true
};

// DOM Elements
const btnAddStop = document.getElementById('btn-add-stop');
const timelineTrackBar = document.getElementById('timeline-track-bar');

const inspectorFields = document.getElementById('inspector-fields');
const lblInspectorTitle = document.getElementById('lbl-inspector-title');

const inpScale = document.getElementById('inp-scale');
const valScale = document.getElementById('val-scale');
const inpRotate = document.getElementById('inp-rotate');
const valRotate = document.getElementById('val-rotate');
const inpYOffset = document.getElementById('inp-y-offset');
const valYOffset = document.getElementById('val-y-offset');
const btnDeleteStop = document.getElementById('btn-delete-stop');

const btnPlayPause = document.getElementById('btn-play-pause');
const animTarget = document.getElementById('anim-target');

const codeOutput = document.getElementById('code-output');
const btnCopy = document.getElementById('btn-copy');

const copyToast = document.getElementById('copy-toast');
const githubLink = document.getElementById('github-link');

// Set GitHub Link dynamically
if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
  const parts = window.location.pathname.split('/');
  if (parts.length >= 2) {
    const repoName = parts[1];
    githubLink.href = `https://github.com/${window.location.hostname.split('.')[0]}/${repoName}`;
  }
}

// Initialize
initListeners();
rebuildAll();

function initListeners() {
  // Add Stop button
  btnAddStop.addEventListener('click', () => {
    // Finds an empty percentage slot
    let nextPercent = 75;
    while (state.stops.some(s => s.percent === nextPercent) && nextPercent < 100) {
      nextPercent++;
    }
    addKeyframeStop(nextPercent);
  });

  // Track bar click inserts stop
  timelineTrackBar.addEventListener('click', (e) => {
    if (e.target !== timelineTrackBar) return; // Prevent pin clicks from trigger
    
    const rect = timelineTrackBar.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const pct = Math.round((clickX / rect.width) * 100);
    const clampedPct = Math.max(0, Math.min(100, pct));
    
    if (!state.stops.some(s => s.percent === clampedPct)) {
      addKeyframeStop(clampedPct);
    }
  });

  // Play Pause Toggle
  btnPlayPause.addEventListener('click', () => {
    state.isPlaying = !state.isPlaying;
    btnPlayPause.textContent = state.isPlaying ? 'Pause Loop' : 'Play Loop';
    
    if (state.isPlaying) {
      animTarget.style.animationPlayState = 'running';
    } else {
      animTarget.style.animationPlayState = 'paused';
    }
  });

  // Inspector bindings
  inpScale.addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    valScale.textContent = val.toFixed(1);
    updateActiveStopProp('scale', val);
  });

  inpRotate.addEventListener('input', (e) => {
    const val = parseInt(e.target.value);
    valRotate.textContent = `${val}deg`;
    updateActiveStopProp('rotate', val);
  });

  inpYOffset.addEventListener('input', (e) => {
    const val = parseInt(e.target.value);
    valYOffset.textContent = `${val}px`;
    updateActiveStopProp('yOffset', val);
  });

  btnDeleteStop.addEventListener('click', () => {
    if (state.selectedId !== null) {
      state.stops = state.stops.filter(s => s.id !== state.selectedId);
      state.selectedId = state.stops.length > 0 ? state.stops[0].id : null;
      rebuildAll();
    }
  });

  btnCopy.addEventListener('click', copySnippetCode);
}

function addKeyframeStop(pct) {
  const nextId = state.stops.length > 0 ? Math.max(...state.stops.map(s => s.id)) + 1 : 1;
  state.stops.push({
    id: nextId,
    percent: pct,
    scale: 1.0,
    rotate: 0,
    yOffset: 0
  });
  state.selectedId = nextId;
  rebuildAll();
}

function updateActiveStopProp(prop, val) {
  const stop = state.stops.find(s => s.id === state.selectedId);
  if (stop) {
    stop[prop] = val;
    injectAnimationCSS();
    compileSnippet();
  }
}

// Complete builder
function rebuildAll() {
  renderTimelinePins();
  updateInspector();
  injectAnimationCSS();
  compileSnippet();
}

function updateInspector() {
  const stop = state.stops.find(s => s.id === state.selectedId);
  if (stop) {
    lblInspectorTitle.textContent = `Editing Keyframe Stop at ${stop.percent}%`;
    inpScale.value = stop.scale;
    valScale.textContent = stop.scale.toFixed(1);
    inpRotate.value = stop.rotate;
    valRotate.textContent = `${stop.rotate}deg`;
    inpYOffset.value = stop.yOffset;
    valYOffset.textContent = `${stop.yOffset}px`;
    inspectorFields.classList.remove('hidden');
  } else {
    lblInspectorTitle.textContent = 'No stop selected';
    inspectorFields.classList.add('hidden');
  }
}

function renderTimelinePins() {
  // Remove existing pins
  const existingPins = timelineTrackBar.querySelectorAll('.keyframe-pin');
  existingPins.forEach(p => p.remove());
  
  state.stops.forEach(stop => {
    const pin = document.createElement('div');
    pin.className = `keyframe-pin ${state.selectedId === stop.id ? 'active' : ''}`;
    pin.style.left = `${stop.percent}%`;
    
    // Tiny label tag inside pin
    const label = document.createElement('span');
    label.className = 'pin-label';
    label.textContent = `${stop.percent}%`;
    pin.appendChild(label);
    
    // Drag & Drop timeline pin positioning
    pin.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      state.selectedId = stop.id;
      rebuildAll();
      
      const trackRect = timelineTrackBar.getBoundingClientRect();
      
      function handleMouseMove(ev) {
        const offsetLeft = ev.clientX - trackRect.left;
        const pct = Math.round((offsetLeft / trackRect.width) * 100);
        const clampedPct = Math.max(0, Math.min(100, pct));
        
        // Prevent duplication overlapping
        if (!state.stops.some(s => s.id !== stop.id && s.percent === clampedPct)) {
          stop.percent = clampedPct;
          pin.style.left = `${clampedPct}%`;
          label.textContent = `${clampedPct}%`;
          
          updateInspector();
          injectAnimationCSS();
          compileSnippet();
        }
      }
      
      function handleMouseUp() {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
        rebuildAll();
      }
      
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    });
    
    timelineTrackBar.appendChild(pin);
  });
}

function injectAnimationCSS() {
  // Sort stops by percentage for standard timeline declaration order
  const sortedStops = [...state.stops].sort((a, b) => a.percent - b.percent);
  
  let keyframesBody = '';
  sortedStops.forEach(s => {
    keyframesBody += `  ${s.percent}% {
    transform: translateY(${s.yOffset}px) rotate(${s.rotate}deg) scale(${s.scale.toFixed(2)});
  }\n`;
  });
  
  const fullCSS = `@keyframes dynamic-bounce {
${keyframesBody}}
.anim-target-sphere {
  animation: dynamic-bounce 3s infinite ease-in-out;
}`;

  let styleEl = document.getElementById('dynamic-animation-style');
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'dynamic-animation-style';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = fullCSS;
  
  // Sync play/pause state
  animTarget.style.animationPlayState = state.isPlaying ? 'running' : 'paused';
}

function compileSnippet() {
  const sortedStops = [...state.stops].sort((a, b) => a.percent - b.percent);
  
  let keyframesBody = '';
  sortedStops.forEach(s => {
    keyframesBody += `  ${s.percent}% {
    transform: translateY(${s.yOffset}px) rotate(${s.rotate}deg) scale(${s.scale.toFixed(2)});
  }\n`;
  });
  
  codeOutput.textContent = `@keyframes custom-animation {
${keyframesBody}}
.animated-element {
  animation: custom-animation 3s infinite ease-in-out;
}`;
}

// Copy Code
function copySnippetCode() {
  const code = codeOutput.textContent;
  if (code && !code.startsWith('Gen')) {
    navigator.clipboard.writeText(code).then(() => {
      copyToast.classList.add('show');
      setTimeout(() => {
        copyToast.classList.remove('show');
      }, 2500);
    });
  }
}

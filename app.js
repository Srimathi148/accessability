'use strict';
/* =========================================================
   AssistiveConnect — application logic
   All features below use real browser APIs:
   - SpeechSynthesis (text-to-speech)
   - SpeechRecognition / webkitSpeechRecognition (voice input)
   - MediaDevices.getUserMedia (camera + microphone)
   - MediaPipe Hands (in-browser hand landmark detection)
   No feature fakes a result: every status shown reflects real
   detection state or is explicitly labeled "Demo".
   ========================================================= */

/* ---------------------------------------------------------
   0. Shared state + helpers
   --------------------------------------------------------- */
const AC = {
  settings: {
    textSize: 'normal',
    contrast: 'normal',
    motion: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduced' : 'normal',
    voiceOn: true,
    rate: 1,
    lang: 'en-US'
  },
  lastSpoken: '',
  navHistory: ['#home'],
  bridge: { signText: '', voiceText: '' }
};

const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 3200);
}

function announce(msg) {
  const region = $('#live-region');
  region.textContent = '';
  // Force re-announcement even if text repeats
  requestAnimationFrame(() => { region.textContent = msg; });
}

function speechSupported() {
  return 'speechSynthesis' in window;
}
function recognitionSupported() {
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

function speak(text, opts = {}) {
  AC.lastSpoken = text;
  announce(text);
  if (!AC.settings.voiceOn || !speechSupported()) return;
  if (opts.interrupt !== false) window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = AC.settings.rate;
  u.lang = AC.settings.lang;
  const chosen = $('#voiceSelect') && $('#voiceSelect').value;
  if (chosen) {
    const v = window.speechSynthesis.getVoices().find(v => v.name === chosen);
    if (v) u.voice = v;
  }
  window.speechSynthesis.speak(u);
}

function scrollToSection(id, push = true) {
  const el = document.querySelector(id);
  if (!el) return;
  el.scrollIntoView({ behavior: AC.settings.motion === 'reduced' ? 'auto' : 'smooth', block: 'start' });
  el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
  if (push) {
    if (AC.navHistory[AC.navHistory.length - 1] !== id) AC.navHistory.push(id);
  }
}

/* ---------------------------------------------------------
   1. Navigation
   --------------------------------------------------------- */
function initNav() {
  $$('.nav-link').forEach(a => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      scrollToSection(a.getAttribute('href'));
      $('.nav-links').classList.remove('open');
    });
  });
  $('#navToggle').addEventListener('click', () => {
    const nl = $('.nav-links');
    const open = nl.classList.toggle('open');
    $('#navToggle').setAttribute('aria-expanded', String(open));
  });
  $('#tryBtn').addEventListener('click', () => scrollToSection('#mode-select'));
  $('#howBtn').addEventListener('click', () => scrollToSection('#how-it-works'));
  $$('.mode-card').forEach(card => {
    card.addEventListener('click', () => onModeChosen(card.dataset.mode));
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onModeChosen(card.dataset.mode); }
    });
  });
  $('#manualNavBtn').addEventListener('click', () => scrollToSection('#features'));
  $('#emergencyNavBtn').addEventListener('click', openEmergency);
  $('#emergencyNavBtn2') && $('#emergencyNavBtn2').addEventListener('click', openEmergency);
}

function onModeChosen(mode) {
  if (mode === 'voice') { scrollToSection('#voice-mode'); startVoiceModeIntro(); }
  else if (mode === 'sign') { scrollToSection('#sign-mode'); }
  else if (mode === 'visual') { scrollToSection('#captions-mode'); }
}

/* ---------------------------------------------------------
   2. Settings
   --------------------------------------------------------- */
function applySettings() {
  const html = document.documentElement;
  html.setAttribute('data-text-size', AC.settings.textSize);
  html.setAttribute('data-contrast', AC.settings.contrast);
  html.setAttribute('data-motion', AC.settings.motion);
}

function initSettings() {
  applySettings();

  segGroup('#textSizeSeg', (val) => { AC.settings.textSize = val; applySettings(); announce('Text size set to ' + val); });
  segGroup('#contrastSeg', (val) => { AC.settings.contrast = val; applySettings(); announce('Contrast set to ' + (val === 'high' ? 'high contrast' : 'normal')); });
  segGroup('#motionSeg', (val) => { AC.settings.motion = val; applySettings(); announce('Motion set to ' + val); });
  segGroup('#voiceSeg', (val) => {
    AC.settings.voiceOn = val === 'on';
    announce('Voice guidance ' + (AC.settings.voiceOn ? 'enabled' : 'disabled'));
  });

  const rate = $('#rateSlider');
  rate.addEventListener('input', () => {
    AC.settings.rate = parseFloat(rate.value);
    $('#rateVal').textContent = rate.value + 'x';
  });

  const langSel = $('#langSelect');
  langSel.addEventListener('change', () => {
    AC.settings.lang = langSel.value;
    const label = langSel.options[langSel.selectedIndex].text;
    const note = $('#langNote');
    note.textContent = `Speech features will attempt ${label}. Actual support depends on your browser and operating system — if recognition fails, switch back to English.`;
    speak(`Language set to ${label}.`);
  });

  $('#repeatBtn').addEventListener('click', () => {
    if (AC.lastSpoken) speak(AC.lastSpoken);
    else toast('Nothing to repeat yet.');
  });

  // Populate voice list when available
  function populateVoices() {
    if (!speechSupported()) return;
    const voices = window.speechSynthesis.getVoices();
    const sel = $('#voiceSelect');
    if (!voices.length) return;
    sel.innerHTML = '<option value="">Default voice</option>' +
      voices.map(v => `<option value="${v.name}">${v.name} (${v.lang})</option>`).join('');
  }
  if (speechSupported()) {
    populateVoices();
    window.speechSynthesis.onvoiceschanged = populateVoices;
  } else {
    $('#voiceSelect').innerHTML = '<option>Not supported in this browser</option>';
    $('#voiceSelect').disabled = true;
  }
}

function segGroup(sel, onChange) {
  const group = $(sel);
  $$('button', group).forEach(btn => {
    btn.addEventListener('click', () => {
      $$('button', group).forEach(b => b.setAttribute('aria-pressed', 'false'));
      btn.setAttribute('aria-pressed', 'true');
      onChange(btn.dataset.value);
    });
  });
}

/* ---------------------------------------------------------
   3. Voice Assistant
   --------------------------------------------------------- */
const VoiceAssistant = {
  state: 'idle', // idle | listening | processing | confirmation | success | failure
  recognizer: null,
  pendingIntent: null,

  setState(state) {
    this.state = state;
    const orb = $('#micOrb');
    const label = $('#voiceStateLabel');
    orb.classList.remove('listening');
    $('#voiceConfirm').hidden = true;
    const labels = {
      idle: '🎙️ Tap to speak',
      listening: '🔵 Listening…',
      processing: '🧠 Understanding…',
      confirmation: '🤔 Please confirm',
      success: '✅ Done',
      failure: '⚠️ Try again'
    };
    label.textContent = labels[state] || state;
    if (state === 'listening') orb.classList.add('listening');
    $('#voicePill').className = 'status-pill' + (state === 'listening' ? ' live' : state === 'failure' ? ' err' : state === 'processing' ? ' processing' : '');
    $('#voicePillText').textContent = 'State: ' + state;
  },

  init() {
    $('#micOrb').addEventListener('click', () => this.toggleListen());
    $('#micOrb').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.toggleListen(); }
    });
    $('#confirmYes').addEventListener('click', () => this.confirm(true));
    $('#confirmNo').addEventListener('click', () => this.confirm(false));
    this.setState('idle');

    if (!recognitionSupported()) {
      $('#voiceUnsupported').hidden = false;
      $('#micOrb').setAttribute('aria-disabled', 'true');
    }
  },

  toggleListen() {
    if (!recognitionSupported()) {
      speak('Your browser does not support speech recognition. Please use a supported browser such as a recent version of Chrome.');
      return;
    }
    if (this.state === 'listening') { this.stopListening(); return; }
    this.startListening();
  },

  startListening() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SR();
    rec.lang = AC.settings.lang;
    rec.continuous = false;
    rec.interimResults = false;
    rec.maxAlternatives = 3;
    this.recognizer = rec;

    rec.onstart = () => { this.setState('listening'); };
    rec.onerror = (e) => {
      if (e.error === 'no-speech') {
        this.setState('failure');
        speak("I didn't hear anything. Please try again.");
      } else if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        this.setState('failure');
        $('#voiceTranscript').textContent = 'Microphone access was denied. Please allow microphone access.';
        speak('Microphone access was denied. Please allow microphone access.');
      } else {
        this.setState('failure');
        speak("I didn't understand that. Please try again.");
      }
    };
    rec.onresult = (e) => {
      const transcript = e.results[0][0].transcript;
      $('#voiceTranscript').textContent = '“' + transcript + '”';
      this.handleUtterance(transcript.toLowerCase());
    };
    rec.onend = () => {
      if (this.state === 'listening') this.setState('idle');
    };
    try { rec.start(); } catch (err) { this.setState('failure'); }
  },

  stopListening() {
    if (this.recognizer) { try { this.recognizer.stop(); } catch (e) {} }
    this.setState('idle');
    speak('Stopped listening.');
  },

  handleUtterance(text) {
    this.setState('processing');
    setTimeout(() => this._route(text), 500);
  },

  _route(text) {
    if (this.state === 'processing') {
      // In confirmation flow, spoken yes/no is handled separately in _confirmationRoute
    }
    if (this._awaitingConfirmation) { this._confirmationRoute(text); return; }

    const direct = matchDirect(text);
    if (direct) { this.runDirect(direct); return; }

    const feature = matchFeature(text);
    if (feature) {
      this.pendingIntent = feature;
      this._awaitingConfirmation = true;
      this.setState('confirmation');
      $('#voiceConfirm').hidden = false;
      speak(`I understood that you want ${feature.label}. Should I open it?`);
      return;
    }

    this.setState('failure');
    speak("I didn't understand that command. You can say Sign Language, Captions, Voice Assistant, Help, or Home.");
  },

  _confirmationRoute(text) {
    if (/\b(yes|correct|that'?s right|yeah|yep|sure)\b/.test(text)) { this.confirm(true); return; }
    if (/\b(no|nope|incorrect|try again|wrong)\b/.test(text)) { this.confirm(false); return; }
    speak('Please say Yes or No. ' + (this.pendingIntent ? `Do you want to open ${this.pendingIntent.label}?` : ''));
  },

  confirm(yes) {
    this._awaitingConfirmation = false;
    $('#voiceConfirm').hidden = true;
    if (yes && this.pendingIntent) {
      this.setState('success');
      speak(`Opening ${this.pendingIntent.label}.`);
      scrollToSection(this.pendingIntent.target);
      if (this.pendingIntent.after) this.pendingIntent.after();
      setTimeout(() => this.setState('idle'), 1200);
    } else {
      this.setState('idle');
      speak('No problem. Please tell me again what you need.');
    }
    this.pendingIntent = null;
  },

  runDirect(cmd) {
    switch (cmd) {
      case 'home': scrollToSection('#home'); speak('Going home.'); this.setState('idle'); break;
      case 'back': {
        AC.navHistory.pop();
        const prev = AC.navHistory[AC.navHistory.length - 1] || '#home';
        scrollToSection(prev, false);
        speak('Going back.');
        this.setState('idle');
        break;
      }
      case 'repeat': speak(AC.lastSpoken || "There's nothing to repeat yet."); this.setState('idle'); break;
      case 'help':
        speak('You can say Sign Language, Captions, Voice Assistant, Settings, Emergency, Home, Back, Repeat, or Stop.');
        this.setState('idle');
        break;
      case 'stop': this.stopListening(); break;
      case 'cancel': this._awaitingConfirmation = false; this.pendingIntent = null; speak('Cancelled.'); this.setState('idle'); break;
      case 'startover': startVoiceModeIntro(); break;
      default: this.setState('idle');
    }
  }
};

const DIRECT_COMMANDS = {
  home: ['home', 'go home'],
  back: ['back', 'go back'],
  repeat: ['repeat', 'say that again'],
  help: ['help'],
  stop: ['stop'],
  cancel: ['cancel'],
  startover: ['start over']
};

function matchDirect(text) {
  for (const [cmd, phrases] of Object.entries(DIRECT_COMMANDS)) {
    if (phrases.some(p => text.includes(p))) return cmd;
  }
  return null;
}

const FEATURE_INTENTS = {
  sign: {
    label: 'Sign Language',
    target: '#sign-mode',
    keywords: ['sign language', 'hand sign', 'hand signs', 'open camera', 'use hand signs', 'sign communication', 'camera']
  },
  captions: {
    label: 'Live Captions',
    target: '#captions-mode',
    keywords: ['caption', 'captions', 'subtitle', 'subtitles', 'live text', 'i want captions', 'show me subtitles']
  },
  voice: {
    label: 'Voice Assistant',
    target: '#voice-mode',
    keywords: ['voice assistant', 'help me communicate', 'talk to you']
  },
  settings: {
    label: 'Settings',
    target: '#settings',
    keywords: ['setting', 'settings', 'preferences']
  },
  emergency: {
    label: 'Emergency Mode',
    target: '#home',
    keywords: ['emergency'],
    after: () => openEmergency()
  }
};

function matchFeature(text) {
  for (const [key, intent] of Object.entries(FEATURE_INTENTS)) {
    if (intent.keywords.some(k => text.includes(k))) return intent;
  }
  return null;
}

function startVoiceModeIntro() {
  const seq = [
    'Welcome to AssistiveConnect.',
    'How would you like the information to be presented?',
    'You can use your voice, camera, or text.',
    'Please tell me what you need.'
  ];
  if (!speechSupported()) {
    $('#voiceTranscript').textContent = 'Speech synthesis is not available in this browser, but you can still type-free navigate using the buttons below.';
    return;
  }
  window.speechSynthesis.cancel();
  let i = 0;
  function next() {
    if (i >= seq.length) {
      VoiceAssistant.setState('idle');
      if (recognitionSupported()) VoiceAssistant.startListening();
      return;
    }
    const u = new SpeechSynthesisUtterance(seq[i]);
    u.rate = AC.settings.rate;
    u.lang = AC.settings.lang;
    AC.lastSpoken = seq[i];
    u.onend = () => { i++; next(); };
    if (!AC.settings.voiceOn) { i = seq.length; next(); return; }
    window.speechSynthesis.speak(u);
  }
  VoiceAssistant.setState('processing');
  next();
}

/* ---------------------------------------------------------
   4. Sign Communication (camera + MediaPipe Hands)
   --------------------------------------------------------- */
const SignModule = {
  stream: null,
  hands: null,
  running: false,
  video: null,
  canvas: null,
  ctx: null,
  lastGesture: null,

  init() {
    this.video = $('#signVideo');
    this.canvas = $('#signCanvas');
    this.ctx = this.canvas.getContext('2d');
    $('#startCamBtn').addEventListener('click', () => this.start());
    $('#stopCamBtn').addEventListener('click', () => this.stop());
    $('#speakSignBtn').addEventListener('click', () => {
      if (this.lastGesture && this.lastGesture.supported) speak(this.lastGesture.text);
      else toast('No recognized sign to speak yet.');
    });
  },

  setStatus(pillState, text, subText) {
    const pill = $('#signPill');
    pill.className = 'status-pill' + (pillState ? ' ' + pillState : '');
    $('#signPillText').textContent = text;
    if (subText !== undefined) $('#signSubStatus').textContent = subText;
  },

  async start() {
    if (this.running) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.setStatus('err', 'Camera unsupported', 'Your browser does not support camera access.');
      return;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 }, audio: false });
    } catch (err) {
      this.setStatus('err', 'Camera denied', 'Camera access was denied. Please allow camera access in your browser settings.');
      speak('Camera access was denied. Please allow camera access in your browser settings.');
      return;
    }
    this.video.srcObject = this.stream;
    await this.video.play();
    $('#camPlaceholder').hidden = true;
    this.canvas.width = this.video.videoWidth || 640;
    this.canvas.height = this.video.videoHeight || 480;
    this.running = true;
    this.setStatus('live', 'Camera on', 'Camera ready. Show your hand to begin gesture detection.');
    $('#startCamBtn').disabled = true;
    $('#stopCamBtn').disabled = false;

    if (!this.hands && window.Hands) {
      this.hands = new window.Hands({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
      });
      this.hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 1,
        minDetectionConfidence: 0.6,
        minTrackingConfidence: 0.6
      });
      this.hands.onResults((res) => this.onResults(res));
    }
    if (!window.Hands) {
      this.setStatus('warn', 'Detection unavailable', 'Hand-detection library failed to load. Camera preview works, but gesture recognition is unavailable right now.');
    }
    this.loop();
  },

  stop() {
    this.running = false;
    if (this.stream) { this.stream.getTracks().forEach(t => t.stop()); this.stream = null; }
    this.video.srcObject = null;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    $('#camPlaceholder').hidden = false;
    $('#startCamBtn').disabled = false;
    $('#stopCamBtn').disabled = true;
    this.setStatus(null, 'Camera off', 'Camera stopped.');
    $('#signOutput').textContent = '—';
    $('#signOutput').className = '';
    this.lastGesture = null;
  },

  async loop() {
    if (!this.running) return;
    if (this.hands && this.video.readyState >= 2) {
      await this.hands.send({ image: this.video });
    }
    requestAnimationFrame(() => this.loop());
  },

  onResults(results) {
    this.ctx.save();
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const lm = results.multiHandLandmarks && results.multiHandLandmarks[0];
    if (lm) {
      this.setStatus('live', 'Hand detected', 'Analyzing gesture…');
      if (window.drawConnectors && window.HAND_CONNECTIONS) {
        window.drawConnectors(this.ctx, lm, window.HAND_CONNECTIONS, { color: '#4F7CFF', lineWidth: 3 });
      }
      if (window.drawLandmarks) {
        window.drawLandmarks(this.ctx, lm, { color: '#9B6BFF', lineWidth: 1, radius: 4 });
      }
      const gesture = classifyGesture(lm);
      this.showGesture(gesture);
    } else {
      this.setStatus('warn', 'No hand detected', 'Show your hand clearly inside the camera frame.');
      $('#signOutput').textContent = '—';
      $('#signOutput').className = '';
      $('#signDetail').textContent = 'Hand: not detected';
    }
    this.ctx.restore();
  },

  showGesture(g) {
    this.lastGesture = g;
    const out = $('#signOutput');
    if (g.supported) {
      out.textContent = g.text;
      out.className = 'ok';
      $('#signDetail').textContent = `Hand: detected · Gesture: ${g.name} · Recognized supported sign`;
      $('#speakSignBtn').disabled = false;
      if (this._last !== g.text) {
        AC.bridge.signText = g.text;
        updateBridge();
        this._last = g.text;
      }
    } else {
      out.textContent = 'Gesture detected, but this sign is not currently supported.';
      out.className = 'warn-text';
      $('#signDetail').textContent = 'Hand: detected · Gesture: detected · Unsupported/unknown gesture';
      $('#speakSignBtn').disabled = true;
    }
  }
};

function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function classifyGesture(lm) {
  const wrist = lm[0];
  const fingerDef = [
    { tip: 4, pip: 2 },   // thumb
    { tip: 8, pip: 6 },   // index
    { tip: 12, pip: 10 }, // middle
    { tip: 16, pip: 14 }, // ring
    { tip: 20, pip: 18 }  // pinky
  ];
  const extended = fingerDef.map(f => dist(lm[f.tip], wrist) > dist(lm[f.pip], wrist) * 1.15);
  const [thumb, index, middle, ring, pinky] = extended;
  const count = extended.filter(Boolean).length;

  if (count === 0) return { supported: true, name: 'Closed fist', text: 'STOP' };
  if (thumb && index && middle && ring && pinky) return { supported: true, name: 'Open palm', text: 'HELLO' };
  if (thumb && !index && !middle && !ring && !pinky) return { supported: true, name: 'Thumbs up', text: 'YES' };
  if (!thumb && index && middle && !ring && !pinky) return { supported: true, name: 'Peace / V sign', text: 'PEACE' };
  if (!thumb && index && !middle && !ring && !pinky) return { supported: true, name: 'Pointing', text: 'HELP' };
  return { supported: false, name: 'Unrecognized', text: '' };
}

/* ---------------------------------------------------------
   5. Live Captions (Deaf user mode)
   --------------------------------------------------------- */
const CaptionsModule = {
  recognizer: null,
  running: false,
  paused: false,
  history: [],

  init() {
    $('#startCapBtn').addEventListener('click', () => this.start());
    $('#pauseCapBtn').addEventListener('click', () => this.pause());
    $('#stopCapBtn').addEventListener('click', () => this.stop());
    $('#clearCapBtn').addEventListener('click', () => this.clear());
    segGroup('#capFontSeg', (val) => {
      $('#captionBox').style.fontSize = { s: '1.1rem', m: '1.6rem', l: '2.1rem', xl: '2.6rem' }[val];
    });
    segGroup('#capContrastSeg', (val) => {
      $('#captionBox').classList.toggle('hc', val === 'high');
    });
    if (!recognitionSupported()) {
      $('#capUnsupported').hidden = false;
      $('#startCapBtn').disabled = true;
    }
  },

  setStatus(state, text) {
    const pill = $('#capPill');
    pill.className = 'status-pill' + (state ? ' ' + state : '');
    $('#capPillText').textContent = text;
  },

  start() {
    if (!recognitionSupported()) {
      speak('Your browser does not support speech recognition. Please use a supported browser such as a recent version of Chrome.');
      return;
    }
    if (this.running && !this.paused) return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SR();
    rec.lang = AC.settings.lang;
    rec.continuous = true;
    rec.interimResults = true;
    this.recognizer = rec;

    rec.onstart = () => { this.running = true; this.paused = false; this.setStatus('live', 'Listening'); };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        this.setStatus('err', 'Microphone denied');
        $('#captionBox').textContent = 'Microphone access was denied. Please allow microphone access.';
      } else if (e.error === 'no-speech') {
        this.setStatus('warn', 'No speech detected');
      } else {
        this.setStatus('err', 'Error: ' + e.error);
      }
    };
    rec.onend = () => {
      if (this.running && !this.paused) {
        // continuous mode ended unexpectedly (e.g. silence timeout) — restart if still "on"
        try { rec.start(); } catch (e) {}
      }
    };
    rec.onresult = (e) => {
      let interim = '', final = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += t; else interim += t;
      }
      if (final) {
        $('#captionBox').textContent = final.trim();
        this.pushHistory(final.trim());
        AC.bridge.voiceText = final.trim().toUpperCase();
        updateBridge();
      } else if (interim) {
        $('#captionBox').textContent = interim.trim();
      }
    };
    try { rec.start(); } catch (err) { this.setStatus('err', 'Could not start'); }
    $('#startCapBtn').disabled = true;
    $('#pauseCapBtn').disabled = false;
    $('#stopCapBtn').disabled = false;
  },

  pause() {
    if (!this.running) return;
    this.paused = true;
    if (this.recognizer) { try { this.recognizer.stop(); } catch (e) {} }
    this.setStatus('warn', 'Paused');
    $('#pauseCapBtn').disabled = true;
    $('#startCapBtn').disabled = false;
  },

  stop() {
    this.running = false;
    this.paused = false;
    if (this.recognizer) { try { this.recognizer.stop(); } catch (e) {} }
    this.setStatus(null, 'Microphone stopped');
    $('#startCapBtn').disabled = false;
    $('#pauseCapBtn').disabled = true;
    $('#stopCapBtn').disabled = true;
  },

  clear() {
    $('#captionBox').textContent = 'Captions cleared.';
    this.history = [];
    $('#capHistory').innerHTML = '';
  },

  pushHistory(text) {
    this.history.unshift(text);
    this.history = this.history.slice(0, 12);
    $('#capHistory').innerHTML = this.history.map(h => `<div class="caption-history-item">${escapeHtml(h)}</div>`).join('');
  }
};

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ---------------------------------------------------------
   6. Communication Bridge
   --------------------------------------------------------- */
function updateBridge() {
  const signBox = $('#bridgeSignOut');
  const voiceBox = $('#bridgeVoiceOut');
  if (AC.bridge.signText) {
    signBox.textContent = AC.bridge.signText;
    signBox.classList.add('filled');
  }
  if (AC.bridge.voiceText) {
    voiceBox.textContent = AC.bridge.voiceText;
    voiceBox.classList.add('filled');
  }
}

function initBridge() {
  $('#bridgeSpeakBtn').addEventListener('click', () => {
    if (AC.bridge.signText) speak(AC.bridge.signText.charAt(0) + AC.bridge.signText.slice(1).toLowerCase() + '.');
    else toast('Detect a supported sign first in Sign Communication.');
  });
}

/* ---------------------------------------------------------
   7. Emergency Mode
   --------------------------------------------------------- */
function openEmergency() {
  const overlay = $('#emergencyOverlay');
  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden', 'false');
  $('#emergencyCloseBtn').focus();
  speak('Emergency assistance mode. If you are in danger, contact your local emergency number now.');
}
function closeEmergency() {
  const overlay = $('#emergencyOverlay');
  overlay.classList.remove('open');
  overlay.setAttribute('aria-hidden', 'true');
  $('#emergencyStatus').textContent = '';
}
function initEmergency() {
  $('#emergencyCloseBtn').addEventListener('click', closeEmergency);
  $('#emergencySpeakBtn').addEventListener('click', () => {
    speak('This is an emergency assistance message. I need help. Please contact emergency services or a trusted contact.');
  });
  $('#emergencyLocationBtn').addEventListener('click', () => {
    const status = $('#emergencyStatus');
    if (!navigator.geolocation) { status.textContent = 'Location sharing is not supported in this browser.'; return; }
    status.textContent = 'Requesting location permission…';
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        status.textContent = `Location: ${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)} (accuracy ±${Math.round(pos.coords.accuracy)}m)`;
      },
      (err) => { status.textContent = 'Location permission denied or unavailable: ' + err.message; },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('#emergencyOverlay').classList.contains('open')) closeEmergency();
  });
}

/* ---------------------------------------------------------
   8. Init
   --------------------------------------------------------- */
document.addEventListener('DOMContentLoaded', () => {
  initNav();
  initSettings();
  VoiceAssistant.init();
  SignModule.init();
  CaptionsModule.init();
  initBridge();
  initEmergency();

  // Live Demo mirrors: buttons there just scroll + focus the real feature panels
  $$('.demo-jump').forEach(b => b.addEventListener('click', () => scrollToSection(b.dataset.target)));

  $('#year').textContent = new Date().getFullYear();
});

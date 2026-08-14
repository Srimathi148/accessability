'use strict';

/* =========================================================
   AssistiveConnect — Application Logic
   ========================================================= */

const AC = {
  settings: {
    textSize: 'normal',
    contrast: 'normal',
    motion: window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'reduced'
      : 'normal',
    voiceOn: true,
    rate: 1,
    lang: 'en-US'
  },

  lastSpoken: '',
  navHistory: ['#home'],

  bridge: {
    signText: '',
    voiceText: ''
  }
};

/* =========================================================
   SHARED HELPERS
   ========================================================= */

const $ = (selector, context = document) =>
  context.querySelector(selector);

const $$ = (selector, context = document) =>
  Array.from(context.querySelectorAll(selector));


function toast(message) {
  const element = $('#toast');

  if (!element) return;

  element.textContent = message;
  element.classList.add('show');

  clearTimeout(toast._timer);

  toast._timer = setTimeout(() => {
    element.classList.remove('show');
  }, 3200);
}


function announce(message) {
  const region = $('#live-region');

  if (!region) return;

  region.textContent = '';

  requestAnimationFrame(() => {
    region.textContent = message;
  });
}


/* =========================================================
   SPEECH SUPPORT
   ========================================================= */

function speechSupported() {
  return 'speechSynthesis' in window;
}


function recognitionSupported() {
  return !!(
    window.SpeechRecognition ||
    window.webkitSpeechRecognition
  );
}


function getSpeechRecognition() {
  return (
    window.SpeechRecognition ||
    window.webkitSpeechRecognition ||
    null
  );
}


/* =========================================================
   TEXT TO SPEECH
   ========================================================= */

function speak(text, options = {}) {

  if (!text) return;

  AC.lastSpoken = text;
  announce(text);

  if (!AC.settings.voiceOn) return;

  if (!speechSupported()) {
    console.warn('Speech synthesis is not supported.');
    return;
  }

  if (options.interrupt !== false) {
    window.speechSynthesis.cancel();
  }

  const utterance =
    new SpeechSynthesisUtterance(text);

  utterance.rate = AC.settings.rate;
  utterance.lang = AC.settings.lang;

  const voiceSelect = $('#voiceSelect');

  if (voiceSelect && voiceSelect.value) {

    const voices =
      window.speechSynthesis.getVoices();

    const selectedVoice =
      voices.find(
        voice => voice.name === voiceSelect.value
      );

    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }
  }

  window.speechSynthesis.speak(utterance);
}


/* =========================================================
   NAVIGATION
   ========================================================= */

function scrollToSection(id, push = true) {

  const element = document.querySelector(id);

  if (!element) return;

  element.scrollIntoView({
    behavior:
      AC.settings.motion === 'reduced'
        ? 'auto'
        : 'smooth',

    block: 'start'
  });

  element.setAttribute('tabindex', '-1');

  try {
    element.focus({
      preventScroll: true
    });
  } catch (error) {
    // Ignore focus errors
  }

  if (push) {

    if (
      AC.navHistory[
        AC.navHistory.length - 1
      ] !== id
    ) {
      AC.navHistory.push(id);
    }
  }
}


/* =========================================================
   NAVIGATION INITIALIZATION
   ========================================================= */

function initNav() {

  $$('.nav-link').forEach(link => {

    link.addEventListener('click', event => {

      event.preventDefault();

      const target =
        link.getAttribute('href');

      if (target) {
        scrollToSection(target);
      }

      const navLinks = $('.nav-links');

      if (navLinks) {
        navLinks.classList.remove('open');
      }

    });

  });


  const navToggle = $('#navToggle');

  if (navToggle) {

    navToggle.addEventListener(
      'click',
      () => {

        const navLinks =
          $('.nav-links');

        if (!navLinks) return;

        const open =
          navLinks.classList.toggle('open');

        navToggle.setAttribute(
          'aria-expanded',
          String(open)
        );

      }
    );

  }


  const tryButton = $('#tryBtn');

  if (tryButton) {
    tryButton.addEventListener(
      'click',
      () => scrollToSection('#mode-select')
    );
  }


  const howButton = $('#howBtn');

  if (howButton) {
    howButton.addEventListener(
      'click',
      () => scrollToSection('#how-it-works')
    );
  }


  $$('.mode-card').forEach(card => {

    card.addEventListener(
      'click',
      () => onModeChosen(card.dataset.mode)
    );

    card.addEventListener(
      'keydown',
      event => {

        if (
          event.key === 'Enter' ||
          event.key === ' '
        ) {

          event.preventDefault();

          onModeChosen(card.dataset.mode);
        }

      }
    );

  });


  const manualButton = $('#manualNavBtn');

  if (manualButton) {
    manualButton.addEventListener(
      'click',
      () => scrollToSection('#features')
    );
  }


  const emergencyButton =
    $('#emergencyNavBtn');

  if (emergencyButton) {
    emergencyButton.addEventListener(
      'click',
      openEmergency
    );
  }


  const emergencyButton2 =
    $('#emergencyNavBtn2');

  if (emergencyButton2) {
    emergencyButton2.addEventListener(
      'click',
      event => {
        event.preventDefault();
        openEmergency();
      }
    );
  }
}


function onModeChosen(mode) {

  if (mode === 'voice') {

    scrollToSection('#voice-mode');

    setTimeout(() => {
      startVoiceModeIntro();
    }, 500);

  }

  else if (mode === 'sign') {

    scrollToSection('#sign-mode');

  }

  else if (mode === 'visual') {

    scrollToSection('#captions-mode');

  }
}


/* =========================================================
   SETTINGS
   ========================================================= */

function applySettings() {

  const html =
    document.documentElement;

  html.setAttribute(
    'data-text-size',
    AC.settings.textSize
  );

  html.setAttribute(
    'data-contrast',
    AC.settings.contrast
  );

  html.setAttribute(
    'data-motion',
    AC.settings.motion
  );
}


function initSettings() {

  applySettings();


  segGroup(
    '#textSizeSeg',
    value => {

      AC.settings.textSize = value;

      applySettings();

      announce(
        'Text size set to ' + value
      );
    }
  );


  segGroup(
    '#contrastSeg',
    value => {

      AC.settings.contrast = value;

      applySettings();

      announce(
        'Contrast set to ' +
        (
          value === 'high'
            ? 'high contrast'
            : 'normal'
        )
      );

    }
  );


  segGroup(
    '#motionSeg',
    value => {

      AC.settings.motion = value;

      applySettings();

      announce(
        'Motion set to ' + value
      );

    }
  );


  segGroup(
    '#voiceSeg',
    value => {

      AC.settings.voiceOn =
        value === 'on';

      announce(
        'Voice guidance ' +
        (
          AC.settings.voiceOn
            ? 'enabled'
            : 'disabled'
        )
      );

    }
  );


  const rateSlider =
    $('#rateSlider');

  if (rateSlider) {

    rateSlider.addEventListener(
      'input',
      () => {

        AC.settings.rate =
          parseFloat(rateSlider.value);

        const rateValue =
          $('#rateVal');

        if (rateValue) {

          rateValue.textContent =
            rateSlider.value + 'x';

        }

      }
    );

  }


  const langSelect =
    $('#langSelect');

  if (langSelect) {

    langSelect.addEventListener(
      'change',
      () => {

        AC.settings.lang =
          langSelect.value;

        const label =
          langSelect.options[
            langSelect.selectedIndex
          ].text;

        const note =
          $('#langNote');

        if (note) {

          note.textContent =
            `Speech features will attempt ${label}. ` +
            `Actual support depends on your browser and operating system.`;

        }

        speak(
          `Language set to ${label}.`
        );

      }
    );

  }


  const repeatButtons = [
    '#voiceRepeatBtn',
    '#settingsRepeatBtn',
    '#repeatBtn'
  ];

  repeatButtons.forEach(selector => {

    const button = $(selector);

    if (!button) return;

    button.addEventListener(
      'click',
      () => {

        if (AC.lastSpoken) {
          speak(AC.lastSpoken);
        }
        else {
          toast(
            'Nothing to repeat yet.'
          );
        }

      }
    );

  });


  populateVoices();

  if (speechSupported()) {

    window.speechSynthesis.onvoiceschanged =
      populateVoices;

  }
  else {

    const voiceSelect =
      $('#voiceSelect');

    if (voiceSelect) {

      voiceSelect.innerHTML =
        '<option value="">Speech synthesis unavailable</option>';

      voiceSelect.disabled = true;

    }

  }
}


function populateVoices() {

  if (!speechSupported()) return;

  const voices =
    window.speechSynthesis.getVoices();

  const select =
    $('#voiceSelect');

  if (!select || !voices.length) {
    return;
  }

  select.innerHTML =
    '<option value="">Default voice</option>';

  voices.forEach(voice => {

    const option =
      document.createElement('option');

    option.value = voice.name;

    option.textContent =
      `${voice.name} (${voice.lang})`;

    select.appendChild(option);

  });
}


function segGroup(selector, onChange) {

  const group =
    $(selector);

  if (!group) return;

  $$('button', group).forEach(button => {

    button.addEventListener(
      'click',
      () => {

        $$('button', group).forEach(
          btn =>
            btn.setAttribute(
              'aria-pressed',
              'false'
            )
        );

        button.setAttribute(
          'aria-pressed',
          'true'
        );

        onChange(
          button.dataset.value
        );

      }
    );

  });
}


/* =========================================================
   VOICE ASSISTANT
   ========================================================= */

const VoiceAssistant = {

  state: 'idle',

  recognizer: null,

  pendingIntent: null,

  awaitingConfirmation: false,


  setState(state) {

    this.state = state;

    const orb =
      $('#micOrb');

    const label =
      $('#voiceStateLabel');

    const confirm =
      $('#voiceConfirm');

    const voicePill =
      $('#voicePill');

    const voicePillText =
      $('#voicePillText');


    if (orb) {
      orb.classList.remove(
        'listening'
      );
    }

    if (confirm) {
      confirm.hidden = true;
    }


    const labels = {

      idle:
        '🎙️ Tap to speak',

      listening:
        '🔵 Listening…',

      processing:
        '🧠 Understanding…',

      confirmation:
        '🤔 Please confirm',

      success:
        '✅ Done',

      failure:
        '⚠️ Try again'

    };


    if (label) {

      label.textContent =
        labels[state] || state;

    }


    if (
      state === 'listening' &&
      orb
    ) {

      orb.classList.add(
        'listening'
      );

    }


    if (voicePill) {

      voicePill.className =
        'status-pill';

      if (state === 'listening') {
        voicePill.classList.add(
          'live'
        );
      }

      if (state === 'failure') {
        voicePill.classList.add(
          'err'
        );
      }

      if (state === 'processing') {
        voicePill.classList.add(
          'processing'
        );
      }

    }


    if (voicePillText) {

      voicePillText.textContent =
        'State: ' + state;

    }

  },


  init() {

    const micOrb =
      $('#micOrb');


    if (micOrb) {

      micOrb.addEventListener(
        'click',
        () => this.toggleListen()
      );


      micOrb.addEventListener(
        'keydown',
        event => {

          if (
            event.key === 'Enter' ||
            event.key === ' '
          ) {

            event.preventDefault();

            this.toggleListen();

          }

        }
      );

    }


    const confirmYes =
      $('#confirmYes');

    if (confirmYes) {

      confirmYes.addEventListener(
        'click',
        () => this.confirm(true)
      );

    }


    const confirmNo =
      $('#confirmNo');

    if (confirmNo) {

      confirmNo.addEventListener(
        'click',
        () => this.confirm(false)
      );

    }


    this.setState('idle');


    if (!recognitionSupported()) {

      const unsupported =
        $('#voiceUnsupported');

      if (unsupported) {
        unsupported.hidden = false;
      }

      if (micOrb) {

        micOrb.setAttribute(
          'aria-disabled',
          'true'
        );

      }

      console.warn(
        'Speech Recognition is not supported in this browser.'
      );

    }
    else {

      const unsupported =
        $('#voiceUnsupported');

      if (unsupported) {
        unsupported.hidden = true;
      }

    }

  },


  toggleListen() {

    if (
      this.state === 'listening'
    ) {

      this.stopListening();

      return;
    }


    if (!recognitionSupported()) {

      toast(
        'Speech recognition is not supported. Try Google Chrome.'
      );

      return;
    }


    this.startListening();

  },


  startListening() {

    const SR =
      getSpeechRecognition();


    if (!SR) {

      toast(
        'Speech recognition is unavailable.'
      );

      return;

    }


    if (this.recognizer) {

      try {
        this.recognizer.abort();
      }
      catch (error) {
        // Ignore
      }

    }


    const recognizer =
      new SR();


    recognizer.lang =
      AC.settings.lang;

    recognizer.continuous =
      false;

    recognizer.interimResults =
      false;

    recognizer.maxAlternatives =
      3;


    this.recognizer =
      recognizer;


    recognizer.onstart = () => {

      this.setState(
        'listening'
      );

    };


    recognizer.onresult = event => {

      const transcript =
        event.results[0][0].transcript;

      const transcriptBox =
        $('#voiceTranscript');

      if (transcriptBox) {

        transcriptBox.textContent =
          '“' + transcript + '”';

      }

      this.handleUtterance(
        transcript.toLowerCase()
      );

    };


    recognizer.onerror = event => {

      console.error(
        'Speech recognition error:',
        event.error
      );


      if (
        event.error ===
        'not-allowed'
      ) {

        this.setState(
          'failure'
        );

        const transcript =
          $('#voiceTranscript');

        if (transcript) {

          transcript.textContent =
            'Microphone access was denied. ' +
            'Please allow microphone access in Chrome site settings.';

        }

        speak(
          'Microphone access was denied. Please allow microphone access.'
        );

      }

      else if (
        event.error ===
        'service-not-allowed'
      ) {

        this.setState(
          'failure'
        );

        speak(
          'Speech recognition service is not available.'
        );

      }

      else if (
        event.error ===
        'no-speech'
      ) {

        this.setState(
          'failure'
        );

        speak(
          "I didn't hear anything. Please try again."
        );

      }

      else {

        this.setState(
          'failure'
        );

        const transcript =
          $('#voiceTranscript');

        if (transcript) {

          transcript.textContent =
            'Speech recognition error: ' +
            event.error;

        }

        console.error(
          'Recognition error:',
          event.error
        );

      }

    };


    recognizer.onend = () => {

      if (
        this.state ===
        'listening'
      ) {

        this.setState(
          'idle'
        );

      }

    };


    try {

      recognizer.start();

    }
    catch (error) {

      console.error(
        'Could not start speech recognition:',
        error
      );

      this.setState(
        'failure'
      );

    }

  },


  stopListening() {

    if (this.recognizer) {

      try {
        this.recognizer.stop();
      }
      catch (error) {
        // Ignore
      }

    }

    this.setState('idle');

    speak(
      'Stopped listening.'
    );

  },


  handleUtterance(text) {

    this.setState(
      'processing'
    );

    setTimeout(
      () => this.route(text),
      500
    );

  },


  route(text) {

    if (this.awaitingConfirmation) {

      this.confirmationRoute(
        text
      );

      return;
    }


    const direct =
      matchDirect(text);


    if (direct) {

      this.runDirect(
        direct
      );

      return;

    }


    const feature =
      matchFeature(text);


    if (feature) {

      this.pendingIntent =
        feature;

      this.awaitingConfirmation =
        true;

      this.setState(
        'confirmation'
      );


      const confirm =
        $('#voiceConfirm');

      if (confirm) {
        confirm.hidden = false;
      }


      speak(
        `I understood that you want ${feature.label}. Should I open it?`
      );

      return;

    }


    this.setState(
      'failure'
    );


    speak(
      "I didn't understand that command. " +
      "You can say Sign Language, Captions, Voice Assistant, Help, or Home."
    );

  },


  confirmationRoute(text) {

    if (
      /\b(yes|correct|that's right|yeah|yep|sure)\b/
        .test(text)
    ) {

      this.confirm(true);

      return;

    }


    if (
      /\b(no|nope|incorrect|try again|wrong)\b/
        .test(text)
    ) {

      this.confirm(false);

      return;

    }


    speak(
      'Please say Yes or No.'
    );

  },


  confirm(yes) {

    this.awaitingConfirmation =
      false;


    const confirm =
      $('#voiceConfirm');

    if (confirm) {
      confirm.hidden = true;
    }


    if (
      yes &&
      this.pendingIntent
    ) {

      const intent =
        this.pendingIntent;


      this.setState(
        'success'
      );


      speak(
        `Opening ${intent.label}.`
      );


      scrollToSection(
        intent.target
      );


      if (intent.after) {
        intent.after();
      }


      setTimeout(
        () => this.setState('idle'),
        1200
      );

    }

    else {

      this.setState(
        'idle'
      );

      speak(
        'No problem. Please tell me again what you need.'
      );

    }


    this.pendingIntent =
      null;

  },


  runDirect(command) {

    switch (command) {

      case 'home':

        scrollToSection(
          '#home'
        );

        speak(
          'Going home.'
        );

        this.setState(
          'idle'
        );

        break;


      case 'back':

        if (
          AC.navHistory.length > 1
        ) {

          AC.navHistory.pop();

        }

        const previous =
          AC.navHistory[
            AC.navHistory.length - 1
          ] || '#home';


        scrollToSection(
          previous,
          false
        );

        speak(
          'Going back.'
        );

        this.setState(
          'idle'
        );

        break;


      case 'repeat':

        if (AC.lastSpoken) {

          speak(
            AC.lastSpoken
          );

        }
        else {

          speak(
            "There's nothing to repeat yet."
          );

        }

        this.setState(
          'idle'
        );

        break;


      case 'help':

        speak(
          'You can say Sign Language, Captions, Voice Assistant, Settings, Emergency, Home, Back, Repeat, or Stop.'
        );

        this.setState(
          'idle'
        );

        break;


      case 'stop':

        this.stopListening();

        break;


      case 'cancel':

        this.awaitingConfirmation =
          false;

        this.pendingIntent =
          null;

        speak(
          'Cancelled.'
        );

        this.setState(
          'idle'
        );

        break;


      case 'startover':

        startVoiceModeIntro();

        break;


      default:

        this.setState(
          'idle'
        );

    }

  }

};


/* =========================================================
   VOICE COMMANDS
   ========================================================= */

const DIRECT_COMMANDS = {

  home: [
    'home',
    'go home'
  ],

  back: [
    'back',
    'go back'
  ],

  repeat: [
    'repeat',
    'say that again'
  ],

  help: [
    'help'
  ],

  stop: [
    'stop'
  ],

  cancel: [
    'cancel'
  ],

  startover: [
    'start over'
  ]

};


function matchDirect(text) {

  for (
    const [command, phrases]
    of Object.entries(DIRECT_COMMANDS)
  ) {

    if (
      phrases.some(
        phrase =>
          text.includes(phrase)
      )
    ) {

      return command;

    }

  }

  return null;
}


/* =========================================================
   FEATURE INTENTS
   ========================================================= */

const FEATURE_INTENTS = {

  sign: {

    label: 'Sign Language',

    target: '#sign-mode',

    keywords: [
      'sign language',
      'hand sign',
      'hand signs',
      'open camera',
      'use hand signs',
      'sign communication',
      'camera'
    ]

  },


  captions: {

    label: 'Live Captions',

    target: '#captions-mode',

    keywords: [
      'caption',
      'captions',
      'subtitle',
      'subtitles',
      'live text',
      'i want captions',
      'show me subtitles'
    ]

  },


  voice: {

    label: 'Voice Assistant',

    target: '#voice-mode',

    keywords: [
      'voice assistant',
      'help me communicate',
      'talk to you'
    ]

  },


  settings: {

    label: 'Settings',

    target: '#settings',

    keywords: [
      'setting',
      'settings',
      'preferences'
    ]

  },


  emergency: {

    label: 'Emergency Mode',

    target: '#home',

    keywords: [
      'emergency',
      'emergency mode'
    ],

    after: () =>
      openEmergency()

  }

};


function matchFeature(text) {

  for (
    const intent
    of Object.values(FEATURE_INTENTS)
  ) {

    if (
      intent.keywords.some(
        keyword =>
          text.includes(keyword)
      )
    ) {

      return intent;

    }

  }

  return null;
}


/* =========================================================
   VOICE INTRO
   ========================================================= */

function startVoiceModeIntro() {

  if (!speechSupported()) {

    const transcript =
      $('#voiceTranscript');

    if (transcript) {

      transcript.textContent =
        'Speech synthesis is unavailable. ' +
        'You can still use the controls manually.';

    }

    return;

  }


  if (!recognitionSupported()) {

    const transcript =
      $('#voiceTranscript');

    if (transcript) {

      transcript.textContent =
        'Speech recognition is unavailable. ' +
        'Please use Chrome and allow microphone access.';

    }

    return;

  }


  const sequence = [

    'Welcome to AssistiveConnect.',

    'How would you like the information to be presented?',

    'You can use your voice, camera, or text.',

    'Please tell me what you need.'

  ];


  window.speechSynthesis.cancel();


  let index = 0;


  function next() {

    if (
      index >= sequence.length
    ) {

      VoiceAssistant.setState(
        'idle'
      );

      setTimeout(
        () => VoiceAssistant.startListening(),
        300
      );

      return;

    }


    const utterance =
      new SpeechSynthesisUtterance(
        sequence[index]
      );


    utterance.rate =
      AC.settings.rate;

    utterance.lang =
      AC.settings.lang;


    AC.lastSpoken =
      sequence[index];


    utterance.onend = () => {

      index++;

      next();

    };


    if (
      !AC.settings.voiceOn
    ) {

      index =
        sequence.length;

      next();

      return;

    }


    window.speechSynthesis.speak(
      utterance
    );

  }


  VoiceAssistant.setState(
    'processing'
  );

  next();

}


/* =========================================================
   SIGN LANGUAGE / MEDIAPIPE
   ========================================================= */

const SignModule = {

  stream: null,

  hands: null,

  running: false,

  video: null,

  canvas: null,

  ctx: null,

  lastGesture: null,

  lastShownGesture: null,


  init() {

    this.video =
      $('#signVideo');

    this.canvas =
      $('#signCanvas');


    if (this.canvas) {

      this.ctx =
        this.canvas.getContext('2d');

    }


    const startButton =
      $('#startCamBtn');

    if (startButton) {

      startButton.addEventListener(
        'click',
        () => this.start()
      );

    }


    const stopButton =
      $('#stopCamBtn');

    if (stopButton) {

      stopButton.addEventListener(
        'click',
        () => this.stop()
      );

    }


    const speakButton =
      $('#speakSignBtn');

    if (speakButton) {

      speakButton.addEventListener(
        'click',
        () => {

          if (
            this.lastGesture &&
            this.lastGesture.supported
          ) {

            speak(
              this.lastGesture.text
            );

          }
          else {

            toast(
              'No recognized sign to speak yet.'
            );

          }

        }
      );

    }

  },


  setStatus(
    state,
    text,
    subText
  ) {

    const pill =
      $('#signPill');

    if (pill) {

      pill.className =
        'status-pill' +
        (
          state
            ? ' ' + state
            : ''
        );

    }


    const pillText =
      $('#signPillText');

    if (pillText) {

      pillText.textContent =
        text;

    }


    if (
      subText !== undefined
    ) {

      const sub =
        $('#signSubStatus');

      if (sub) {
        sub.textContent =
          subText;
      }

    }

  },


  async start() {

    if (this.running) return;


    if (
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {

      this.setStatus(
        'err',
        'Camera unsupported',
        'Your browser does not support camera access.'
      );

      return;

    }


    try {

      this.stream =
        await navigator.mediaDevices.getUserMedia({
          video: {
            width: 640,
            height: 480
          },
          audio: false
        });

    }
    catch (error) {

      console.error(
        'Camera error:',
        error
      );


      this.setStatus(
        'err',
        'Camera denied',
        'Camera access was denied. Please allow camera access in your browser settings.'
      );


      speak(
        'Camera access was denied. Please allow camera access in your browser settings.'
      );

      return;

    }


    this.video.srcObject =
      this.stream;


    try {

      await this.video.play();

    }
    catch (error) {

      console.error(
        'Video playback error:',
        error
      );

    }


    const placeholder =
      $('#camPlaceholder');

    if (placeholder) {
      placeholder.hidden = true;
    }


    this.canvas.width =
      this.video.videoWidth || 640;

    this.canvas.height =
      this.video.videoHeight || 480;


    this.running = true;


    this.setStatus(
      'live',
      'Camera on',
      'Camera ready. Show your hand to begin gesture detection.'
    );


    $('#startCamBtn').disabled =
      true;

    $('#stopCamBtn').disabled =
      false;


    /* Load MediaPipe */

    if (
      !this.hands &&
      window.Hands
    ) {

      this.hands =
        new window.Hands({
          locateFile: file =>
            `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
        });


      this.hands.setOptions({

        maxNumHands: 1,

        modelComplexity: 1,

        minDetectionConfidence: 0.6,

        minTrackingConfidence: 0.6

      });


      this.hands.onResults(
        results =>
          this.onResults(results)
      );

    }


    if (!window.Hands) {

      this.setStatus(
        'warn',
        'Detection unavailable',
        'MediaPipe failed to load. Camera preview works, but gesture recognition is unavailable.'
      );

    }


    this.loop();

  },


  stop() {

    this.running =
      false;


    if (this.stream) {

      this.stream
        .getTracks()
        .forEach(
          track => track.stop()
        );

      this.stream =
        null;

    }


    if (this.video) {

      this.video.srcObject =
        null;

    }


    if (this.ctx) {

      this.ctx.clearRect(
        0,
        0,
        this.canvas.width,
        this.canvas.height
      );

    }


    const placeholder =
      $('#camPlaceholder');

    if (placeholder) {
      placeholder.hidden = false;
    }


    $('#startCamBtn').disabled =
      false;

    $('#stopCamBtn').disabled =
      true;


    this.setStatus(
      null,
      'Camera off',
      'Camera stopped.'
    );


    const output =
      $('#signOutput');

    if (output) {

      output.textContent =
        '—';

      output.className =
        'caption-box';

    }


    this.lastGesture =
      null;

    this.lastShownGesture =
      null;

  },


  async loop() {

    if (!this.running) {
      return;
    }


    if (
      this.hands &&
      this.video.readyState >= 2
    ) {

      try {

        await this.hands.send({
          image: this.video
        });

      }
      catch (error) {

        console.error(
          'MediaPipe error:',
          error
        );

      }

    }


    requestAnimationFrame(
      () => this.loop()
    );

  },


  onResults(results) {

    if (!this.ctx) return;


    this.ctx.save();


    this.ctx.clearRect(
      0,
      0,
      this.canvas.width,
      this.canvas.height
    );


    const landmarks =
      results.multiHandLandmarks &&
      results.multiHandLandmarks[0];


    if (landmarks) {

      this.setStatus(
        'live',
        'Hand detected',
        'Analyzing gesture…'
      );


      if (
        window.drawConnectors &&
        window.HAND_CONNECTIONS
      ) {

        window.drawConnectors(
          this.ctx,
          landmarks,
          window.HAND_CONNECTIONS,
          {
            color: '#4F7CFF',
            lineWidth: 3
          }
        );

      }


      if (window.drawLandmarks) {

        window.drawLandmarks(
          this.ctx,
          landmarks,
          {
            color: '#9B6BFF',
            lineWidth: 1,
            radius: 4
          }
        );

      }


      const gesture =
        classifyGesture(
          landmarks
        );


      this.showGesture(
        gesture
      );

    }

    else {

      this.setStatus(
        'warn',
        'No hand detected',
        'Show your hand clearly inside the camera frame.'
      );


      const output =
        $('#signOutput');

      if (output) {

        output.textContent =
          '—';

        output.className =
          'caption-box';

      }


      const detail =
        $('#signDetail');

      if (detail) {

        detail.textContent =
          'Hand: not detected';

      }

    }


    this.ctx.restore();

  },


  showGesture(gesture) {

    this.lastGesture =
      gesture;


    const output =
      $('#signOutput');

    const detail =
      $('#signDetail');

    const speakButton =
      $('#speakSignBtn');


    if (!output) return;


    if (gesture.supported) {

      output.textContent =
        gesture.text;

      output.className =
        'caption-box ok';


      if (detail) {

        detail.textContent =
          `Hand: detected · Gesture: ${gesture.name} · Recognized supported sign`;

      }


      if (speakButton) {

        speakButton.disabled =
          false;

      }


      if (
        this.lastShownGesture !==
        gesture.text
      ) {

        AC.bridge.signText =
          gesture.text;

        updateBridge();

        this.lastShownGesture =
          gesture.text;

      }

    }

    else {

      output.textContent =
        'Gesture detected, but this sign is not currently supported.';

      output.className =
        'caption-box warn-text';


      if (detail) {

        detail.textContent =
          'Hand: detected · Gesture: detected · Unsupported/unknown gesture';

      }


      if (speakButton) {

        speakButton.disabled =
          true;

      }

    }

  }

};


/* =========================================================
   GESTURE CLASSIFICATION
   ========================================================= */

function dist(a, b) {

  return Math.hypot(
    a.x - b.x,
    a.y - b.y
  );

}


function classifyGesture(landmarks) {

  const wrist =
    landmarks[0];


  const fingers = [

    {
      tip: 4,
      pip: 2
    },

    {
      tip: 8,
      pip: 6
    },

    {
      tip: 12,
      pip: 10
    },

    {
      tip: 16,
      pip: 14
    },

    {
      tip: 20,
      pip: 18
    }

  ];


  const extended =
    fingers.map(
      finger =>
        dist(
          landmarks[finger.tip],
          wrist
        ) >
        dist(
          landmarks[finger.pip],
          wrist
        ) * 1.15
    );


  const [
    thumb,
    index,
    middle,
    ring,
    pinky
  ] = extended;


  const count =
    extended.filter(Boolean).length;


  if (count === 0) {

    return {
      supported: true,
      name: 'Closed fist',
      text: 'STOP'
    };

  }


  if (
    thumb &&
    index &&
    middle &&
    ring &&
    pinky
  ) {

    return {
      supported: true,
      name: 'Open palm',
      text: 'HELLO'
    };

  }


  if (
    thumb &&
    !index &&
    !middle &&
    !ring &&
    !pinky
  ) {

    return {
      supported: true,
      name: 'Thumbs up',
      text: 'YES'
    };

  }


  if (
    !thumb &&
    index &&
    middle &&
    !ring &&
    !pinky
  ) {

    return {
      supported: true,
      name: 'Peace / V sign',
      text: 'PEACE'
    };

  }


  if (
    !thumb &&
    index &&
    !middle &&
    !ring &&
    !pinky
  ) {

    return {
      supported: true,
      name: 'Pointing',
      text: 'HELP'
    };

  }


  return {
    supported: false,
    name: 'Unrecognized',
    text: ''
  };

}


/* =========================================================
   LIVE CAPTIONS
   ========================================================= */

const CaptionsModule = {

  recognizer: null,

  running: false,

  paused: false,

  history: [],


  init() {

    const start =
      $('#startCapBtn');

    if (start) {

      start.addEventListener(
        'click',
        () => this.start()
      );

    }


    const pause =
      $('#pauseCapBtn');

    if (pause) {

      pause.addEventListener(
        'click',
        () => this.pause()
      );

    }


    const stop =
      $('#stopCapBtn');

    if (stop) {

      stop.addEventListener(
        'click',
        () => this.stop()
      );

    }


    const clear =
      $('#clearCapBtn');

    if (clear) {

      clear.addEventListener(
        'click',
        () => this.clear()
      );

    }


    segGroup(
      '#capFontSeg',
      value => {

        const captionBox =
          $('#captionBox');

        if (!captionBox) return;


        const sizes = {

          s: '1.1rem',

          m: '1.6rem',

          l: '2.1rem',

          xl: '2.6rem'

        };


        captionBox.style.fontSize =
          sizes[value];

      }
    );


    segGroup(
      '#capContrastSeg',
      value => {

        const captionBox =
          $('#captionBox');

        if (captionBox) {

          captionBox.classList.toggle(
            'hc',
            value === 'high'
          );

        }

      }
    );


    if (
      !recognitionSupported()
    ) {

      const unsupported =
        $('#capUnsupported');

      if (unsupported) {
        unsupported.hidden = false;
      }


      if (start) {
        start.disabled = true;
      }

    }

  },


  setStatus(
    state,
    text
  ) {

    const pill =
      $('#capPill');

    if (pill) {

      pill.className =
        'status-pill' +
        (
          state
            ? ' ' + state
            : ''
        );

    }


    const pillText =
      $('#capPillText');

    if (pillText) {

      pillText.textContent =
        text;

    }

  },


  start() {

    if (
      !recognitionSupported()
    ) {

      speak(
        'Speech recognition is not available. Please use Google Chrome.'
      );

      return;

    }


    if (
      this.running &&
      !this.paused
    ) {

      return;

    }


    const SR =
      getSpeechRecognition();


    if (!SR) return;


    const recognizer =
      new SR();


    recognizer.lang =
      AC.settings.lang;

    recognizer.continuous =
      true;

    recognizer.interimResults =
      true;


    this.recognizer =
      recognizer;


    recognizer.onstart = () => {

      this.running =
        true;

      this.paused =
        false;

      this.setStatus(
        'live',
        'Listening'
      );

    };


    recognizer.onresult =
      event => {

        let interim = '';

        let finalText = '';


        for (
          let i = event.resultIndex;
          i < event.results.length;
          i++
        ) {

          const text =
            event.results[i][0].transcript;


          if (
            event.results[i].isFinal
          ) {

            finalText += text;

          }
          else {

            interim += text;

          }

        }


        const captionBox =
          $('#captionBox');


        if (finalText) {

          const clean =
            finalText.trim();


          if (captionBox) {

            captionBox.textContent =
              clean;

          }


          this.pushHistory(
            clean
          );


          AC.bridge.voiceText =
            clean.toUpperCase();


          updateBridge();

        }

        else if (interim) {

          if (captionBox) {

            captionBox.textContent =
              interim.trim();

          }

        }

      };


    recognizer.onerror =
      event => {

        console.error(
          'Caption recognition error:',
          event.error
        );


        if (
          event.error ===
          'not-allowed'
        ) {

          this.setStatus(
            'err',
            'Microphone denied'
          );


          const box =
            $('#captionBox');

          if (box) {

            box.textContent =
              'Microphone access was denied. Please allow microphone access in Chrome.';
          }

        }

        else if (
          event.error ===
          'no-speech'
        ) {

          this.setStatus(
            'warn',
            'No speech detected'
          );

        }

        else {

          this.setStatus(
            'err',
            'Error: ' +
            event.error
          );

        }

      };


    recognizer.onend =
      () => {

        if (
          this.running &&
          !this.paused
        ) {

          setTimeout(
            () => {

              if (
                this.running &&
                !this.paused
              ) {

                try {

                  recognizer.start();

                }
                catch (error) {

                  console.warn(
                    'Recognition restart failed:',
                    error
                  );

                }

              }

            },
            300
          );

        }

      };


    try {

      recognizer.start();

    }
    catch (error) {

      console.error(
        'Could not start captions:',
        error
      );


      this.setStatus(
        'err',
        'Could not start'
      );

    }


    const startButton =
      $('#startCapBtn');

    const pauseButton =
      $('#pauseCapBtn');

    const stopButton =
      $('#stopCapBtn');


    if (startButton) {
      startButton.disabled = true;
    }

    if (pauseButton) {
      pauseButton.disabled = false;
    }

    if (stopButton) {
      stopButton.disabled = false;
    }

  },


  pause() {

    if (!this.running) return;


    this.paused =
      true;


    if (this.recognizer) {

      try {

        this.recognizer.stop();

      }
      catch (error) {
        // Ignore
      }

    }


    this.setStatus(
      'warn',
      'Paused'
    );


    const pauseButton =
      $('#pauseCapBtn');

    const startButton =
      $('#startCapBtn');


    if (pauseButton) {
      pauseButton.disabled = true;
    }

    if (startButton) {
      startButton.disabled = false;
    }

  },


  stop() {

    this.running =
      false;

    this.paused =
      false;


    if (this.recognizer) {

      try {

        this.recognizer.stop();

      }
      catch (error) {
        // Ignore
      }

    }


    this.setStatus(
      null,
      'Microphone stopped'
    );


    const startButton =
      $('#startCapBtn');

    const pauseButton =
      $('#pauseCapBtn');

    const stopButton =
      $('#stopCapBtn');


    if (startButton) {
      startButton.disabled = false;
    }

    if (pauseButton) {
      pauseButton.disabled = true;
    }

    if (stopButton) {
      stopButton.disabled = true;
    }

  },


  clear() {

    const box =
      $('#captionBox');

    if (box) {

      box.textContent =
        'Captions cleared.';

    }


    this.history = [];


    const history =
      $('#capHistory');

    if (history) {

      history.innerHTML =
        '';

    }

  },


  pushHistory(text) {

    if (!text) return;


    this.history.unshift(
      text
    );


    this.history =
      this.history.slice(0, 12);


    const history =
      $('#capHistory');


    if (!history) return;


    history.innerHTML =
      this.history
        .map(
          item =>
            `<div class="caption-history-item">
              ${escapeHtml(item)}
            </div>`
        )
        .join('');

  }

};


/* =========================================================
   HTML ESCAPE
   ========================================================= */

function escapeHtml(text) {

  return String(text).replace(
    /[&<>"']/g,
    character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[character]
  );

}


/* =========================================================
   COMMUNICATION BRIDGE
   ========================================================= */

function updateBridge() {

  const signBox =
    $('#bridgeSignOut');

  const voiceBox =
    $('#bridgeVoiceOut');


  if (
    signBox &&
    AC.bridge.signText
  ) {

    signBox.textContent =
      AC.bridge.signText;

    signBox.classList.add(
      'filled'
    );

  }


  if (
    voiceBox &&
    AC.bridge.voiceText
  ) {

    voiceBox.textContent =
      AC.bridge.voiceText;

    voiceBox.classList.add(
      'filled'
    );

  }

}


function initBridge() {

  const speakButton =
    $('#bridgeSpeakBtn');


  if (!speakButton) return;


  speakButton.addEventListener(
    'click',
    () => {

      if (AC.bridge.signText) {

        const text =
          AC.bridge.signText
            .charAt(0)
            .toUpperCase() +
          AC.bridge.signText
            .slice(1)
            .toLowerCase() +
          '.';


        speak(text);

      }

      else {

        toast(
          'Detect a supported sign first in Sign Communication.'
        );

      }

    }
  );

}


/* =========================================================
   EMERGENCY
   ========================================================= */

function openEmergency() {

  const overlay =
    $('#emergencyOverlay');

  if (!overlay) return;


  overlay.classList.add(
    'open'
  );


  overlay.setAttribute(
    'aria-hidden',
    'false'
  );


  const closeButton =
    $('#emergencyCloseBtn');

  if (closeButton) {

    closeButton.focus();

  }


  speak(
    'Emergency assistance mode. If you are in danger, contact your local emergency number now.'
  );

}


function closeEmergency() {

  const overlay =
    $('#emergencyOverlay');

  if (!overlay) return;


  overlay.classList.remove(
    'open'
  );


  overlay.setAttribute(
    'aria-hidden',
    'true'
  );


  const status =
    $('#emergencyStatus');

  if (status) {

    status.textContent =
      '';

  }

}


function initEmergency() {

  const closeButton =
    $('#emergencyCloseBtn');


  if (closeButton) {

    closeButton.addEventListener(
      'click',
      closeEmergency
    );

  }


  const speakButton =
    $('#emergencySpeakBtn');


  if (speakButton) {

    speakButton.addEventListener(
      'click',
      () => {

        speak(
          'This is an emergency assistance message. I need help. Please contact emergency services or a trusted contact.'
        );

      }
    );

  }


  const locationButton =
    $('#emergencyLocationBtn');


  if (locationButton) {

    locationButton.addEventListener(
      'click',
      () => {

        const status =
          $('#emergencyStatus');


        if (!navigator.geolocation) {

          if (status) {

            status.textContent =
              'Location sharing is not supported in this browser.';

          }

          return;

        }


        if (status) {

          status.textContent =
            'Requesting location permission…';

        }


        navigator.geolocation.getCurrentPosition(

          position => {

            if (!status) return;


            status.textContent =
              `Location: ${
                position.coords.latitude.toFixed(5)
              }, ${
                position.coords.longitude.toFixed(5)
              } ` +
              `(accuracy ±${
                Math.round(
                  position.coords.accuracy
                )
              }m)`;

          },


          error => {

            if (!status) return;


            status.textContent =
              'Location permission denied or unavailable: ' +
              error.message;

          },


          {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0
          }

        );

      }
    );

  }


  document.addEventListener(
    'keydown',
    event => {

      if (
        event.key === 'Escape'
      ) {

        const overlay =
          $('#emergencyOverlay');


        if (
          overlay &&
          overlay.classList.contains('open')
        ) {

          closeEmergency();

        }

      }

    }
  );

}


/* =========================================================
   GLOBAL ERROR HANDLER
   ========================================================= */

window.addEventListener(
  'error',
  event => {

    console.error(
      'AssistiveConnect error:',
      event.error || event.message
    );

  }
);


/* =========================================================
   INITIALIZATION
   ========================================================= */

document.addEventListener(
  'DOMContentLoaded',
  () => {

    console.log(
      'AssistiveConnect initializing...'
    );


    console.log(
      'Speech Synthesis:',
      speechSupported()
    );


    console.log(
      'Speech Recognition:',
      recognitionSupported()
    );


    console.log(
      'MediaPipe Hands:',
      !!window.Hands
    );


    initNav();

    initSettings();

    VoiceAssistant.init();

    SignModule.init();

    CaptionsModule.init();

    initBridge();

    initEmergency();


    $$('.demo-jump').forEach(
      button => {

        button.addEventListener(
          'click',
          () => {

            scrollToSection(
              button.dataset.target
            );

          }
        );

      }
    );


    const year =
      $('#year');

    if (year) {

      year.textContent =
        new Date().getFullYear();

    }


    console.log(
      'AssistiveConnect initialized successfully.'
    );

  }
);

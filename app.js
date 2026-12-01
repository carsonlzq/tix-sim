(function () {
  'use strict';

  const STORAGE_KEY = 'oneWayTicketDemo.v1';
  const DEFAULT_PALETTE = {
    qr: '#349a34',
    stripes: ['#de1a4f', '#966fb5', '#2e4536']
  };
  const DURATIONS = {
    interstate: 60 * 60 * 1000,
    intrastate: 30 * 60 * 1000
  };
  const HEX_RE = /^#[0-9a-f]{6}$/i;

  const el = {
    appShell: document.getElementById('appShell'),
    backBtn: document.getElementById('backBtn'),
    topbarTitle: document.getElementById('topbarTitle'),
    setupScreen: document.getElementById('setupScreen'),
    ticketScreen: document.getElementById('ticketScreen'),
    fareSegment: document.getElementById('fareSegment'),
    fareHint: document.getElementById('fareHint'),
    zoneInput: document.getElementById('zoneInput'),
    zoneMinus: document.getElementById('zoneMinus'),
    zonePlus: document.getElementById('zonePlus'),
    paletteStatus: document.getElementById('paletteStatus'),
    uploadZone: document.getElementById('uploadZone'),
    uploadIcon: document.getElementById('uploadIcon'),
    uploadTitle: document.getElementById('uploadTitle'),
    screenshotInput: document.getElementById('screenshotInput'),
    uploadPreview: document.getElementById('uploadPreview'),
    uploadThumb: document.getElementById('uploadThumb'),
    uploadName: document.getElementById('uploadName'),
    extractDetail: document.getElementById('extractDetail'),
    removeUpload: document.getElementById('removeUpload'),
    qrColor: document.getElementById('qrColor'),
    stripe1Color: document.getElementById('stripe1Color'),
    stripe2Color: document.getElementById('stripe2Color'),
    stripe3Color: document.getElementById('stripe3Color'),
    generateBtn: document.getElementById('generateBtn'),
    installCard: document.getElementById('installCard'),
    installHelpBtn: document.getElementById('installHelpBtn'),
    qrFrame: document.getElementById('qrFrame'),
    tapToEnlarge: document.getElementById('tapToEnlarge'),
    qrCanvas: document.getElementById('qrCanvas'),
    fareType: document.getElementById('fareType'),
    zoneNumber: document.getElementById('zoneNumber'),
    strip1: document.getElementById('strip1'),
    strip2: document.getElementById('strip2'),
    strip3: document.getElementById('strip3'),
    progressFill: document.getElementById('progressFill'),
    countdown: document.getElementById('countdown'),
    validatorLink: document.getElementById('validatorLink'),
    scanFab: document.getElementById('scanFab'),
    qrOverlay: document.getElementById('qrOverlay'),
    qrModalFrame: document.getElementById('qrModalFrame'),
    qrModalCanvas: document.getElementById('qrModalCanvas'),
    qrCloseBtn: document.getElementById('qrCloseBtn'),
    infoOverlay: document.getElementById('infoOverlay'),
    infoCloseBtn: document.getElementById('infoCloseBtn'),
    installOverlay: document.getElementById('installOverlay'),
    installCloseBtn: document.getElementById('installCloseBtn'),
    installIntro: document.getElementById('installIntro'),
    installSteps: document.getElementById('installSteps'),
    toast: document.getElementById('toast')
  };

  let state = loadState() || defaultState();
  let timerId = null;
  let toastTimer = null;
  let currentView = 'setup';
  let activeOverlay = null;
  let lastFocusedElement = null;
  let uploadObjectUrl = null;
  let ticketPayload = '';

  normalizeState();
  bindEvents();
  syncControls();
  applyPalette(state.palette);

  if (state.ticket && state.ticket.expiresAt > Date.now()) {
    renderTicket(state.ticket);
    showView('ticket');
  } else {
    state.ticket = null;
    saveState();
    showView('setup');
  }

  setupInstallCard();
  registerServiceWorker();

  /* ------------------------------------------------------------------ */
  /* State                                                              */
  /* ------------------------------------------------------------------ */

  function defaultState() {
    return {
      version: 1,
      fare: 'interstate',
      zone: 2,
      palette: clonePalette(DEFAULT_PALETTE),
      paletteSource: 'default',
      ticket: null
    };
  }

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== 1) return null;
      return parsed;
    } catch (error) {
      return null;
    }
  }

  function normalizeState() {
    if (!state || typeof state !== 'object') state = defaultState();
    if (state.fare !== 'intrastate' && state.fare !== 'interstate') state.fare = 'interstate';
    state.zone = clampInteger(state.zone, 1, 99, 2);
    state.palette = normalizePalette(state.palette);
    if (!['default', 'screenshot', 'manual'].includes(state.paletteSource)) {
      state.paletteSource = 'default';
    }
    if (state.ticket && typeof state.ticket === 'object') {
      const ticket = state.ticket;
      const duration = DURATIONS[ticket.fare];
      if (
        !duration ||
        !Number.isFinite(ticket.expiresAt) ||
        !Number.isFinite(ticket.durationMs) ||
        typeof ticket.payload !== 'string' ||
        ticket.payload.indexOf('DEMO-ONLY') !== 0
      ) {
        state.ticket = null;
      } else {
        ticket.zone = clampInteger(ticket.zone, 1, 99, state.zone);
        ticket.palette = normalizePalette(ticket.palette);
        ticket.durationMs = duration;
      }
    } else {
      state.ticket = null;
    }
  }

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      /* Private browsing / storage full: the demo still works in memory. */
    }
  }

  function clonePalette(palette) {
    return {
      qr: palette.qr,
      stripes: palette.stripes.slice()
    };
  }

  function normalizePalette(palette) {
    const source = palette && typeof palette === 'object' ? palette : {};
    const stripes = Array.isArray(source.stripes) ? source.stripes : [];
    return {
      qr: HEX_RE.test(source.qr) ? source.qr.toLowerCase() : DEFAULT_PALETTE.qr,
      stripes: [
        HEX_RE.test(stripes[0]) ? stripes[0].toLowerCase() : DEFAULT_PALETTE.stripes[0],
        HEX_RE.test(stripes[1]) ? stripes[1].toLowerCase() : DEFAULT_PALETTE.stripes[1],
        HEX_RE.test(stripes[2]) ? stripes[2].toLowerCase() : DEFAULT_PALETTE.stripes[2]
      ]
    };
  }

  function clampInteger(value, min, max, fallback) {
    const number = Math.round(Number(value));
    if (!Number.isFinite(number)) return fallback;
    return Math.min(max, Math.max(min, number));
  }

  /* ------------------------------------------------------------------ */
  /* UI sync                                                            */
  /* ------------------------------------------------------------------ */

  function syncControls() {
    el.fareSegment.querySelectorAll('[data-fare]').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.fare === state.fare));
    });
    el.fareHint.textContent = state.fare === 'interstate' ? '1 小时有效' : '30 分钟有效';
    el.zoneInput.value = String(state.zone);
    el.qrColor.value = state.palette.qr;
    el.stripe1Color.value = state.palette.stripes[0];
    el.stripe2Color.value = state.palette.stripes[1];
    el.stripe3Color.value = state.palette.stripes[2];
    updatePaletteStatus();
  }

  function updatePaletteStatus() {
    if (state.paletteSource === 'manual') {
      el.paletteStatus.textContent = '已手动微调';
    } else if (state.paletteSource === 'screenshot') {
      el.paletteStatus.textContent = '使用截图配色';
    } else {
      el.paletteStatus.textContent = '使用示例配色';
    }
  }

  function applyPalette(palette) {
    const clean = normalizePalette(palette);
    const root = document.documentElement;
    root.style.setProperty('--qr-border', clean.qr);
    root.style.setProperty('--stripe-1', clean.stripes[0]);
    root.style.setProperty('--stripe-2', clean.stripes[1]);
    root.style.setProperty('--stripe-3', clean.stripes[2]);
  }

  function setZone(value) {
    state.zone = clampInteger(value, 1, 99, state.zone);
    el.zoneInput.value = String(state.zone);
    saveState();
  }

  function showView(view) {
    currentView = view;
    const isTicket = view === 'ticket';
    el.setupScreen.hidden = isTicket;
    el.ticketScreen.hidden = !isTicket;
    el.backBtn.hidden = !isTicket;
    el.appShell.classList.toggle('has-ticket', isTicket);
    document.title = isTicket ? 'One Way Ticket · Demo' : 'Ticket Setup · Demo';

    if (isTicket) {
      startTimer();
      window.requestAnimationFrame(function () {
        el.ticketScreen.scrollTop = 0;
      });
    } else {
      stopTimer();
      syncControls();
      window.requestAnimationFrame(function () {
        el.setupScreen.scrollTop = 0;
      });
    }
  }

  /* ------------------------------------------------------------------ */
  /* Events                                                             */
  /* ------------------------------------------------------------------ */

  function bindEvents() {
    el.fareSegment.addEventListener('click', function (event) {
      const button = event.target.closest('[data-fare]');
      if (!button) return;
      const fare = button.dataset.fare;
      if (fare !== 'interstate' && fare !== 'intrastate') return;
      state.fare = fare;
      syncControls();
      saveState();
    });

    el.zoneMinus.addEventListener('click', function () {
      setZone(state.zone - 1);
    });

    el.zonePlus.addEventListener('click', function () {
      setZone(state.zone + 1);
    });

    el.zoneInput.addEventListener('input', function () {
      const digits = el.zoneInput.value.replace(/[^\d]/g, '').slice(0, 2);
      if (el.zoneInput.value !== digits) el.zoneInput.value = digits;
      if (!digits) return;
      state.zone = clampInteger(digits, 1, 99, state.zone);
      saveState();
    });

    el.zoneInput.addEventListener('blur', function () {
      setZone(el.zoneInput.value || 1);
    });

    el.zoneInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') el.zoneInput.blur();
    });

    el.qrColor.addEventListener('input', function () {
      state.palette.qr = el.qrColor.value;
      paletteWasEdited();
    });
    el.stripe1Color.addEventListener('input', function () {
      state.palette.stripes[0] = el.stripe1Color.value;
      paletteWasEdited();
    });
    el.stripe2Color.addEventListener('input', function () {
      state.palette.stripes[1] = el.stripe2Color.value;
      paletteWasEdited();
    });
    el.stripe3Color.addEventListener('input', function () {
      state.palette.stripes[2] = el.stripe3Color.value;
      paletteWasEdited();
    });

    el.screenshotInput.addEventListener('change', function () {
      const file = el.screenshotInput.files && el.screenshotInput.files[0];
      if (file) handleScreenshot(file);
      el.screenshotInput.value = '';
    });

    el.uploadZone.addEventListener('dragover', function (event) {
      event.preventDefault();
      el.uploadZone.classList.add('is-dragover');
    });
    el.uploadZone.addEventListener('dragleave', function () {
      el.uploadZone.classList.remove('is-dragover');
    });
    el.uploadZone.addEventListener('drop', function (event) {
      event.preventDefault();
      el.uploadZone.classList.remove('is-dragover');
      const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
      if (file) handleScreenshot(file);
    });

    el.removeUpload.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      clearUpload();
    });

    el.generateBtn.addEventListener('click', generateTicket);
    el.backBtn.addEventListener('click', function () {
      state.ticket = null;
      saveState();
      showView('setup');
    });

    el.qrFrame.addEventListener('click', openQrOverlay);
    el.tapToEnlarge.addEventListener('click', openQrOverlay);
    el.scanFab.addEventListener('click', openQrOverlay);
    el.qrCloseBtn.addEventListener('click', function () {
      closeOverlay(el.qrOverlay);
    });

    el.validatorLink.addEventListener('click', function () {
      openOverlay(el.infoOverlay);
    });
    el.infoCloseBtn.addEventListener('click', function () {
      closeOverlay(el.infoOverlay);
    });

    el.installHelpBtn.addEventListener('click', function () {
      openOverlay(el.installOverlay);
    });
    el.installCloseBtn.addEventListener('click', function () {
      closeOverlay(el.installOverlay);
    });

    document.querySelectorAll('[data-close-overlay]').forEach(function (backdrop) {
      backdrop.addEventListener('click', function () {
        const overlay = document.getElementById(backdrop.dataset.closeOverlay);
        if (overlay) closeOverlay(overlay);
      });
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && activeOverlay) {
        closeOverlay(activeOverlay);
        return;
      }
      if (event.key === 'Tab' && activeOverlay) {
        trapFocus(event, activeOverlay);
      }
    });

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') {
        if (currentView === 'ticket') startTimer();
      } else {
        stopTimer();
      }
    });
  }

  function paletteWasEdited() {
    state.palette = normalizePalette(state.palette);
    state.paletteSource = 'manual';
    applyPalette(state.palette);
    updatePaletteStatus();
    saveState();
  }

  /* ------------------------------------------------------------------ */
  /* Ticket generation                                                  */
  /* ------------------------------------------------------------------ */

  function generateTicket() {
    const zone = clampInteger(el.zoneInput.value, 1, 99, state.zone);
    state.zone = zone;
    el.zoneInput.value = String(zone);

    const fare = state.fare;
    const durationMs = DURATIONS[fare];
    const startedAt = Date.now();
    const payload = buildDemoPayload(fare, zone, startedAt);

    state.palette = normalizePalette(state.palette);
    state.ticket = {
      fare: fare,
      zone: zone,
      palette: clonePalette(state.palette),
      durationMs: durationMs,
      startedAt: startedAt,
      expiresAt: startedAt + durationMs,
      payload: payload
    };
    saveState();
    renderTicket(state.ticket);
    showView('ticket');
  }

  function buildDemoPayload(fare, zone, startedAt) {
    const nonce = randomHex(56);
    return [
      'DEMO-ONLY',
      'NOT-VALID-FOR-TRAVEL',
      'TYPE=' + fare.toUpperCase(),
      'ZONE=' + zone,
      'ADULT=1',
      'ISSUED=' + new Date(startedAt).toISOString(),
      'NONCE=' + nonce
    ].join('|');
  }

  function randomHex(length) {
    const bytes = new Uint8Array(Math.ceil(length / 2));
    if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i += 1) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    return Array.prototype.map
      .call(bytes, function (byte) {
        return byte.toString(16).padStart(2, '0');
      })
      .join('')
      .slice(0, length);
  }

  function renderTicket(ticket) {
    const cleanPalette = normalizePalette(ticket.palette);
    applyPalette(cleanPalette);

    el.fareType.textContent = ticket.fare === 'interstate' ? 'INTERSTATE' : 'INTRASTATE';
    el.fareType.classList.toggle('is-intrastate', ticket.fare === 'intrastate');
    el.zoneNumber.textContent = String(ticket.zone);
    el.countdown.textContent = formatSeconds(Math.ceil(ticket.durationMs / 1000));
    el.progressFill.style.width = '0%';
    el.ticketScreen.classList.remove('is-expired');

    ticketPayload = ticket.payload;
    drawQrCode(el.qrCanvas, ticket.payload, 640);
  }

  function startTimer() {
    stopTimer();
    if (!state.ticket || currentView !== 'ticket') return;

    const ticket = state.ticket;
    const tick = function () {
      const remaining = Math.max(0, ticket.expiresAt - Date.now());
      const fraction = ticket.durationMs
        ? Math.min(1, Math.max(0, 1 - remaining / ticket.durationMs))
        : 0;

      el.countdown.textContent = formatSeconds(Math.ceil(remaining / 1000));
      el.progressFill.style.width = (fraction * 100).toFixed(3) + '%';
      el.ticketScreen.classList.toggle('is-expired', remaining <= 0);

      if (remaining <= 0) {
        el.countdown.textContent = '00:00';
        stopTimer();
      }
    };

    tick();
    if (ticket.expiresAt > Date.now()) {
      timerId = window.setInterval(tick, 250);
    }
  }

  function stopTimer() {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  }

  function formatSeconds(totalSeconds) {
    const safe = Math.max(0, Math.ceil(totalSeconds));
    const minutes = Math.floor(safe / 60);
    const seconds = safe % 60;
    return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
  }

  /* ------------------------------------------------------------------ */
  /* QR rendering                                                       */
  /* ------------------------------------------------------------------ */

  function drawQrCode(canvas, payload, size) {
    const context = canvas.getContext('2d');
    if (!context) return;

    canvas.width = size;
    canvas.height = size;
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, size, size);

    try {
      if (typeof window.qrcode !== 'function') throw new Error('QR library unavailable');
      const qr = window.qrcode(0, 'M');
      qr.addData(payload);
      qr.make();

      const count = qr.getModuleCount();
      const quiet = 2;
      const total = count + quiet * 2;
      const margin = 10;
      const cell = (size - margin * 2) / total;
      const offset = margin;

      context.fillStyle = '#0b0c0d';
      for (let row = 0; row < count; row += 1) {
        for (let col = 0; col < count; col += 1) {
          if (!qr.isDark(row, col)) continue;
          const x0 = Math.round(offset + (col + quiet) * cell);
          const y0 = Math.round(offset + (row + quiet) * cell);
          const x1 = Math.round(offset + (col + quiet + 1) * cell);
          const y1 = Math.round(offset + (row + quiet + 1) * cell);
          context.fillRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
        }
      }
    } catch (error) {
      drawQrFallback(context, size);
    }
  }

  function drawQrFallback(context, size) {
    const modules = 33;
    const cell = Math.floor(size / (modules + 4));
    const offset = Math.floor((size - modules * cell) / 2);
    context.fillStyle = '#0b0c0d';
    for (let y = 0; y < modules; y += 1) {
      for (let x = 0; x < modules; x += 1) {
        const finder =
          (x < 7 && y < 7) ||
          (x >= modules - 7 && y < 7) ||
          (x < 7 && y >= modules - 7);
        if (finder) {
          if (x === 0 || y === 0 || x === 6 || y === 6 || (x >= 2 && x <= 4 && y >= 2 && y <= 4)) {
            context.fillRect(offset + x * cell, offset + y * cell, cell, cell);
          }
        } else if ((x * 17 + y * 31 + x * y) % 5 < 2) {
          context.fillRect(offset + x * cell, offset + y * cell, cell, cell);
        }
      }
    }
  }

  function openQrOverlay() {
    if (!ticketPayload) return;
    const palette = state.ticket ? state.ticket.palette : state.palette;
    el.qrModalFrame.style.backgroundColor = palette.qr;
    drawQrCode(el.qrModalCanvas, ticketPayload, 900);
    openOverlay(el.qrOverlay);
  }

  /* ------------------------------------------------------------------ */
  /* Screenshot palette extraction                                      */
  /* ------------------------------------------------------------------ */

  async function handleScreenshot(file) {
    if (!file) return;
    const looksLikeImage =
      (file.type && file.type.indexOf('image/') === 0) ||
      /\.(png|jpe?g|webp|heic|heif)$/i.test(file.name || '');
    if (!looksLikeImage) {
      showToast('请上传 PNG、JPG 或截图文件');
      return;
    }

    setUploadBusy(true);
    try {
      const result = await extractPalette(file);
      state.palette = result.palette;
      state.paletteSource = result.qrFound || result.stripeFound ? 'screenshot' : 'default';
      applyPalette(state.palette);
      syncControls();

      if (uploadObjectUrl) URL.revokeObjectURL(uploadObjectUrl);
      uploadObjectUrl = URL.createObjectURL(file);
      el.uploadThumb.src = uploadObjectUrl;
      el.uploadThumb.alt = '参考截图：' + (file.name || '截图');
      el.uploadName.textContent = file.name || 'screenshot';
      el.uploadPreview.hidden = false;

      if (result.qrFound && result.stripeFound) {
        el.paletteStatus.textContent = '已从截图提取配色';
        el.extractDetail.textContent = '已提取二维码边框和 3 段色条';
        showToast('已提取 4 个票面颜色');
      } else if (result.qrFound || result.stripeFound) {
        el.paletteStatus.textContent = '已提取部分配色';
        el.extractDetail.textContent = result.qrFound ? '边框已提取，色条使用示例值' : '色条已提取，边框使用示例值';
        showToast('已提取可用颜色，其余保留示例值');
      } else {
        el.paletteStatus.textContent = '未识别到配色';
        el.extractDetail.textContent = '已保留示例配色，可手动微调';
        showToast('未识别到票面颜色，已保留示例配色');
      }

      saveState();
    } catch (error) {
      showToast('无法读取这张图片，请换一张截图试试');
    } finally {
      setUploadBusy(false);
    }
  }

  function setUploadBusy(busy) {
    el.uploadZone.classList.toggle('is-busy', busy);
    el.uploadTitle.textContent = busy ? '正在分析截图配色…' : '上传截图自动取色';
  }

  function clearUpload() {
    if (uploadObjectUrl) {
      URL.revokeObjectURL(uploadObjectUrl);
      uploadObjectUrl = null;
    }
    el.uploadThumb.removeAttribute('src');
    el.uploadPreview.hidden = true;
    el.extractDetail.textContent = '已提取 4 个颜色';
    state.palette = clonePalette(DEFAULT_PALETTE);
    state.paletteSource = 'default';
    applyPalette(state.palette);
    syncControls();
    saveState();
    showToast('已恢复示例配色');
  }

  async function extractPalette(file) {
    const image = await loadImage(file);
    try {
      const maxSide = 900;
      const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
      const width = Math.max(1, Math.round(image.naturalWidth * scale));
      const height = Math.max(1, Math.round(image.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) throw new Error('No 2D context');
      context.drawImage(image, 0, 0, width, height);
      const imageData = context.getImageData(0, 0, width, height).data;

      const frameColor = detectFrameColor(imageData, width, height);
      const stripeColors = detectStripeColors(imageData, width, height);

      return {
        palette: {
          qr: frameColor || DEFAULT_PALETTE.qr,
          stripes: stripeColors || DEFAULT_PALETTE.stripes.slice()
        },
        qrFound: Boolean(frameColor),
        stripeFound: Boolean(stripeColors)
      };
    } finally {
      URL.revokeObjectURL(image.src);
    }
  }

  function loadImage(file) {
    return new Promise(function (resolve, reject) {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.decoding = 'async';
      image.onload = function () {
        if (!image.naturalWidth || !image.naturalHeight) {
          URL.revokeObjectURL(url);
          reject(new Error('Empty image'));
          return;
        }
        resolve(image);
      };
      image.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('Image decode failed'));
      };
      image.src = url;
    });
  }

  function detectFrameColor(data, width, height) {
    const xStart = Math.floor(width * 0.1);
    const xEnd = Math.ceil(width * 0.9);
    const yStart = Math.floor(height * 0.14);
    const yEnd = Math.ceil(height * 0.6);
    const bins = new Map();

    for (let y = yStart; y < yEnd; y += 2) {
      const rowOffset = y * width;
      for (let x = xStart; x < xEnd; x += 2) {
        const index = (rowOffset + x) * 4;
        const r = data[index];
        const g = data[index + 1];
        const b = data[index + 2];
        const a = data[index + 3];
        if (a < 180) continue;

        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        if (max < 48 || min > 238) continue;
        const saturation = (max - min) / max;
        if (saturation < 0.24) continue;

        const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
        let bin = bins.get(key);
        if (!bin) {
          bin = { count: 0, r: 0, g: 0, b: 0 };
          bins.set(key, bin);
        }
        bin.count += 1;
        bin.r += r;
        bin.g += g;
        bin.b += b;
      }
    }

    let best = null;
    let bestKey = -1;
    bins.forEach(function (bin, key) {
      if (!best || bin.count > best.count) {
        best = bin;
        bestKey = key;
      }
    });

    if (!best || best.count < 35) return null;

    const channels = [[], [], []];
    for (let y = yStart; y < yEnd; y += 2) {
      const rowOffset = y * width;
      for (let x = xStart; x < xEnd; x += 2) {
        const index = (rowOffset + x) * 4;
        const r = data[index];
        const g = data[index + 1];
        const b = data[index + 2];
        if (data[index + 3] < 180) continue;
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        if (max < 48 || min > 238) continue;
        if ((max - min) / max < 0.24) continue;
        const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
        if (key !== bestKey) continue;
        channels[0].push(r);
        channels[1].push(g);
        channels[2].push(b);
      }
    }

    return rgbToHex(
      median(channels[0]),
      median(channels[1]),
      median(channels[2])
    );
  }

  function detectStripeColors(data, width, height) {
    const xStart = Math.floor(width * 0.06);
    const xEnd = Math.ceil(width * 0.94);
    const yStart = Math.floor(height * 0.66);
    const yEnd = Math.ceil(height * 0.92);
    let bestRow = -1;
    let bestScore = -1;

    for (let y = yStart; y < yEnd; y += 2) {
      let score = 0;
      const rowOffset = y * width;
      for (let x = xStart; x < xEnd; x += 2) {
        const index = (rowOffset + x) * 4;
        if (isSaturated(data[index], data[index + 1], data[index + 2])) score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        bestRow = y;
      }
    }

    const minimumScore = Math.max(12, Math.floor(((xEnd - xStart) / 2) * 0.18));
    if (bestRow < 0 || bestScore < minimumScore) return null;

    const samples = [];
    let minX = width;
    let maxX = 0;

    for (let y = Math.max(0, bestRow - 2); y <= Math.min(height - 1, bestRow + 2); y += 1) {
      const rowOffset = y * width;
      for (let x = xStart; x < xEnd; x += 1) {
        const index = (rowOffset + x) * 4;
        const r = data[index];
        const g = data[index + 1];
        const b = data[index + 2];
        if (!isSaturated(r, g, b)) continue;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        samples.push([x, r, g, b]);
      }
    }

    if (maxX <= minX || maxX - minX < (xEnd - xStart) * 0.5) return null;

    const columns = [[], [], []];
    const span = maxX - minX + 1;
    for (let i = 0; i < samples.length; i += 1) {
      const sample = samples[i];
      const column = Math.min(2, Math.floor(((sample[0] - minX) / span) * 3));
      columns[column].push(sample);
    }

    const result = columns.map(function (column) {
      if (!column.length) return null;
      return rgbToHex(
        median(column.map(function (sample) { return sample[1]; })),
        median(column.map(function (sample) { return sample[2]; })),
        median(column.map(function (sample) { return sample[3]; }))
      );
    });

    if (result.some(function (color) { return !color; })) return null;

    /* If the three readings are nearly identical, this probably was not
       the three-part ticket stripe. Keep the defaults in that case. */
    if (result[0] === result[1] && result[1] === result[2]) return null;
    return result;
  }

  function isSaturated(r, g, b) {
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (max < 45 || min > 242) return false;
    return (max - min) / max >= 0.2;
  }

  function median(values) {
    if (!values.length) return 0;
    const sorted = values.slice().sort(function (a, b) { return a - b; });
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  }

  function rgbToHex(r, g, b) {
    return (
      '#' +
      [r, g, b]
        .map(function (value) {
          const channel = Math.max(0, Math.min(255, Math.round(value)));
          return channel.toString(16).padStart(2, '0');
        })
        .join('')
    );
  }

  /* ------------------------------------------------------------------ */
  /* Overlays, install and PWA                                          */
  /* ------------------------------------------------------------------ */

  function openOverlay(overlay) {
    if (!overlay) return;
    lastFocusedElement = document.activeElement;
    overlay.hidden = false;
    activeOverlay = overlay;
    document.body.classList.add('has-overlay');
    const focusTarget = overlay.querySelector('.modal-btn') || overlay.querySelector('button');
    if (focusTarget) {
      window.requestAnimationFrame(function () {
        focusTarget.focus({ preventScroll: true });
      });
    }
  }

  function closeOverlay(overlay) {
    if (!overlay) return;
    overlay.hidden = true;
    if (activeOverlay === overlay) activeOverlay = null;
    document.body.classList.remove('has-overlay');
    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
      lastFocusedElement.focus({ preventScroll: true });
    }
    lastFocusedElement = null;
  }

  function trapFocus(event, overlay) {
    const nodes = overlay.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    const focusable = Array.prototype.filter.call(nodes, function (node) {
      return !node.disabled && node.getClientRects().length > 0;
    });
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function showToast(message) {
    if (!message) return;
    el.toast.textContent = message;
    el.toast.classList.add('is-visible');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      el.toast.classList.remove('is-visible');
      toastTimer = null;
    }, 2400);
  }

  function setupInstallCard() {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;
    if (standalone) return;

    const userAgent = window.navigator.userAgent || '';
    const isIOS = /iPhone|iPad|iPod/i.test(userAgent);
    const isAndroid = /Android/i.test(userAgent);

    el.installCard.hidden = false;

    if (isIOS) {
      el.installIntro.textContent = '在 iPhone 上把此页面添加到主屏幕，即可全屏使用，首次加载后离线可用。';
      el.installSteps.innerHTML =
        '<li>用 <strong>Safari</strong> 打开此页面。</li>' +
        '<li>点击工具栏的<strong>分享</strong>按钮。</li>' +
        '<li>选择 <strong>添加到主屏幕</strong>，再点 <strong>添加</strong>。</li>';
    } else if (isAndroid) {
      el.installIntro.textContent = '在 Android 上安装此 PWA，即可全屏使用，首次加载后离线可用。';
      el.installSteps.innerHTML =
        '<li>用 Chrome 打开此页面。</li>' +
        '<li>打开浏览器右上角菜单。</li>' +
        '<li>选择 <strong>安装应用</strong> 或 <strong>添加到主屏幕</strong>。</li>';
    } else {
      el.installIntro.textContent = '此页面是纯前端 PWA。桌面 Chrome / Edge 可直接安装，iPhone 请使用 Safari 添加到主屏幕。';
      el.installSteps.innerHTML =
        '<li>桌面 Chrome / Edge：点击地址栏右侧的<strong>安装</strong>图标。</li>' +
        '<li>iPhone Safari：分享按钮 → <strong>添加到主屏幕</strong>。</li>' +
        '<li>Android Chrome：菜单 → <strong>安装应用</strong>。</li>';
    }
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {
        /* The demo works without offline caching too. */
      });
    });
  }
})();

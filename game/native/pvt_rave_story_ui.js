/* Dialogue presentation for the Rave story controller. The host owns game state. */
(function (root) {
  'use strict';

  const css = `
    body:has(.rave-story-overlay) #r9 { visibility: hidden !important; }
    .rave-story-overlay {
      --story-edge: clamp(14px, 4vw, 64px);
      position: fixed;
      inset: 0;
      z-index: 10000;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      pointer-events: auto;
      color: var(--story-paper, #e4f2f7);
      font: 400 clamp(15px, 2.1vw, 26px)/1.35 system-ui, sans-serif;
    }
    .rave-story-panel {
      position: relative;
      box-sizing: border-box;
      width: min(1060px, calc(100% - var(--story-edge) * 2));
      margin-bottom: clamp(12px, 3vh, 30px);
      padding: clamp(12px, 2vw, 24px) clamp(15px, 3vw, 32px) clamp(9px, 1.3vw, 16px);
      border: 1px solid var(--story-line, #405a65);
      border-top: 2px solid var(--story-accent, #85d4d5);
      border-radius: 7px;
      background: var(--story-panel, #101f28);
      background: color-mix(in srgb, var(--story-panel, #101f28) 94%, transparent);
      box-shadow: 0 12px 38px #0008;
    }
    .rave-story-portrait {
      position: absolute;
      bottom: calc(100% + 2px);
      left: clamp(0px, 2vw, 20px);
      display: block;
      width: auto;
      height: auto;
      max-width: clamp(100px, 32vw, 350px);
      max-height: min(51vh, 470px);
      object-fit: contain;
      object-position: bottom left;
      filter: drop-shadow(0 12px 16px #0007);
      pointer-events: none;
    }
    .rave-story-portrait[hidden] { display: none; }
    .rave-story-portrait > img {
      display: block;
      max-width: inherit;
      max-height: inherit;
      object-fit: contain;
      object-position: bottom left;
    }

    /* Folklore portraits use the visible body, not the empty PNG canvas. */
    .rave-story-portrait--mito {
      --portrait-h: min(51vh, 470px, 70vw, var(--story-available, 51vh));
      height: var(--portrait-h);
      width: calc(var(--portrait-h) * var(--portrait-ratio));
      max-width: none; max-height: none; overflow: hidden;
    }
    .rave-story-portrait--mito > img {
      position: absolute; top: 0; left: 50%;
      width: auto; height: 100%; max-width: none; max-height: none;
      transform: translateX(-50%);
    }
    .rave-story-ensemble {
      --ensemble-h: min(51vh, 470px, 56vw, var(--story-available, 51vh));
      position: absolute; bottom: calc(100% + 2px); left: clamp(0px, 2vw, 20px);
      height: var(--ensemble-h); max-width: 100%;
      display: flex; align-items: flex-end; gap: clamp(3px, .8vw, 10px);
      pointer-events: none;
    }
    .rave-story-ensemble-member {
      position: relative; flex: none; overflow: hidden;
      height: calc(var(--ensemble-h) * var(--member-scale));
      width: calc(var(--ensemble-h) * var(--member-width));
      filter: drop-shadow(0 12px 16px #0007);
    }
    .rave-story-ensemble-member > img {
      position: absolute; top: 0; left: 50%;
      width: auto; height: 100%; max-width: none; max-height: none;
      transform: translateX(-50%);
    }
    .rave-story-ensemble-member > [hidden] { display: none !important; }
    .rave-story-ensemble-fallback {
      position: absolute; bottom: 0; inset-inline: 0;
      padding: .25em; box-sizing: border-box; overflow-wrap: anywhere;
      color: var(--story-paper, #e4f2f7);
      background: var(--story-panel, #101f28);
      font: 650 clamp(11px, 1.2vw, 16px)/1.25 system-ui, sans-serif;
      text-align: center;
    }
    .rave-story-speaker {
      margin: 0 0 .4em;
      color: var(--story-accent, #85d4d5);
      font-size: .67em;
      font-weight: 750;
      letter-spacing: .105em;
    }
    .rave-story-lines { display: grid; margin: 0; overflow-wrap: anywhere; }
    .rave-story-lines > * { grid-area: 1 / 1; }
    .rave-story-size { visibility: hidden; }
    .rave-story-overlay[data-typing="true"] .rave-story-caret {
      display: inline-block;
      width: .08em;
      height: .9em;
      margin-left: .12em;
      vertical-align: -.08em;
      background: var(--story-accent, #85d4d5);
    }
    .rave-story-controls { display: flex; justify-content: flex-end; margin-top: .45em; }
    .rave-story-next {
      pointer-events: auto;
      display: inline-flex;
      align-items: center;
      gap: .6em;
      padding: 4px 0 4px 8px;
      border: 0;
      color: inherit;
      background: transparent;
      font: 500 max(.55em, 12px)/1.3 system-ui, sans-serif;
      cursor: pointer;
    }
    .rave-story-next kbd {
      padding: .18em .45em;
      border: 1px solid var(--story-line, #405a65);
      border-radius: 4px;
      font: 650 1em system-ui, sans-serif;
    }
    .rave-story-next:focus-visible { outline: 2px solid var(--story-accent, #85d4d5); }
    .rave-story-announcer {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `;

  let active = null;
  const dialogKeys = new Set();

  // Install before the Rave input modules so their window capture listeners never
  // receive scene keys. Inactive input, Tab and browser chords pass through.
  root.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (active && event.key === 'Tab') {
      event.stopImmediatePropagation();
      event.preventDefault();
      active.button.focus({ preventScroll: true });
      return;
    }
    if (active) {
      dialogKeys.add(event.code || event.key);
      event.stopImmediatePropagation();
      if (event.key !== ' ' || event.target !== active.button) event.preventDefault();
      if (!event.repeat && !event.isComposing) active.key(event.key);
    } else if (event.repeat && dialogKeys.has(event.code || event.key)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
  root.addEventListener('keyup', event => dialogKeys.delete(event.code || event.key), true);
  root.addEventListener('blur', () => dialogKeys.clear());

  function createPortrait(doc, assetUrl, stillUrl) {
    const element = doc.createElement('picture');
    element.className = 'rave-story-portrait';
    const mito = /\/mito-(maricota|bernunca|boi_de_mamao)-retrato\.png$/.exec(assetUrl || '');
    if (mito) {
      element.classList.add('rave-story-portrait--mito');
      element.style.setProperty('--portrait-ratio', {maricota:.51, bernunca:.44, boi_de_mamao:.54}[mito[1]]);
    }
    if (stillUrl) {
      const source = doc.createElement('source');
      source.media = '(prefers-reduced-motion: reduce)';
      source.srcset = stillUrl;
      element.append(source);
    }
    const image = doc.createElement('img');
    image.alt = '';
    image.addEventListener('error', () => { element.hidden = true; }, { once: true });
    element.append(image);
    image.src = assetUrl;
    return element;
  }

  function createEnsemble(doc, portraits) {
    const group = doc.createElement('div');
    group.className = 'rave-story-ensemble';
    group.setAttribute('role', 'img');
    group.setAttribute('aria-label', portraits.map(p => p.name).join(', '));
    const metrics = {maricota:[.88,.45], bernunca:[1,.44], boi_de_mamao:[.88,.48]};
    for (const p of portraits) {
      const frame = doc.createElement('div');
      frame.className = 'rave-story-ensemble-member';
      frame.dataset.storyPerson = p.id;
      const [scale, width] = metrics[p.id] || [.88,.48];
      frame.style.setProperty('--member-scale', scale);
      frame.style.setProperty('--member-width', width);
      const image = doc.createElement('img');
      image.alt = '';
      const fallback = doc.createElement('span');
      fallback.className = 'rave-story-ensemble-fallback';
      fallback.textContent = p.name;
      fallback.hidden = true;
      image.addEventListener('error', () => { image.hidden = true; fallback.hidden = false; }, {once:true});
      frame.append(image, fallback);
      group.append(frame);
      image.src = p.assetUrl;
    }
    return group;
  }

  function mount({ lines, assetUrl, stillUrl, onClose } = {}) {
    const entries = Array.isArray(lines) ? lines.map(line => typeof line === 'string' ? {text:line,speaker:'SCAR',assetUrl,stillUrl} : line).filter(line => line && typeof line.text === 'string' && line.text.trim()) : [];
    if (!entries.length || !root.document?.body || active) return null;

    const doc = root.document;
    const previousFocus = doc.activeElement;
    const reducedMotion = root.PVT_RAVE_GRAPHICS?.settings?.()?.motion === 'still' ||
      root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;
    const hud = doc.getElementById('r9');
    const overlay = doc.createElement('section');
    overlay.className = 'rave-story-overlay';
    overlay.dataset.scarDialoguePreview = '';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', 'Diálogo com Scar');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `<style>${css}</style><div class="rave-story-panel">
      <p class="rave-story-speaker">SCAR</p>
      <p class="rave-story-lines" aria-hidden="true"><span class="rave-story-size"></span>
        <span><span data-scar-dialogue-text></span><span class="rave-story-caret"></span></span></p>
      <span class="rave-story-announcer" aria-live="polite"></span>
      <div class="rave-story-controls"><button type="button" class="rave-story-next" data-scar-dialogue-advance>
        <kbd aria-hidden="true">Enter</kbd><span>Avançar</span>
      </button></div></div>`;

    if (hud) {
      const theme = root.getComputedStyle(hud);
      for (const key of ['paper', 'panel', 'accent', 'line']) {
        const color = theme.getPropertyValue(`--${key}`).trim();
        if (color) overlay.style.setProperty(`--story-${key}`, color);
      }
    }

    let portrait=null, lastPortrait; const panel=overlay.querySelector('.rave-story-panel'), speaker=overlay.querySelector('.rave-story-speaker');
    const space = overlay.querySelector('.rave-story-size');
    const text = overlay.querySelector('[data-scar-dialogue-text]');
    const announcer = overlay.querySelector('.rave-story-announcer');
    const advanceButton = overlay.querySelector('[data-scar-dialogue-advance]');
    const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('pt-BR') : null;
    let line = 0;
    let timer = null;
    let typing = false;
    let closed = false;

    function finishLine() {
      root.clearTimeout(timer);
      typing = false;
      overlay.dataset.typing = 'false';
      text.textContent = entries[line].text;
    }

    function fitPortrait() {
      if (!portrait) return;
      const top=panel.getBoundingClientRect().top;
      portrait.style.setProperty('--story-available', Math.max(0,Math.floor(top-8))+'px');
    }
    root.addEventListener('resize', fitPortrait);

    function showLine() {
      const e=entries[line],value=e.text;
      speaker.textContent=e.speaker || 'SCAR'; overlay.setAttribute('aria-label','Diálogo: '+speaker.textContent);
      const url=(reducedMotion && e.stillUrl)||e.assetUrl;
      const portraits=Array.isArray(e.portraits)?e.portraits.filter(p=>p&&p.id&&p.name&&p.assetUrl):[];
      const portraitKey=portraits.length?'group:'+JSON.stringify(portraits):'single:'+(url||'');
      if(portraitKey!==lastPortrait){
        portrait?.remove();portrait=null;
        if(portraits.length) portrait=createEnsemble(doc,portraits);
        else if(url) portrait=createPortrait(doc,url,e.stillUrl);
        if(portrait) panel.prepend(portrait);
        lastPortrait=portraitKey;
      }
      overlay.dataset.lineIndex = String(line);
      space.textContent = value;
      fitPortrait();
      announcer.textContent = speaker.textContent+': '+value;
      if (reducedMotion) return finishLine();

      const characters = segmenter ? Array.from(segmenter.segment(value), item => item.segment) : Array.from(value);
      let visible = 0;
      typing = true;
      overlay.dataset.typing = 'true';
      text.textContent = '';
      const reveal = () => {
        visible++;
        if (visible >= characters.length) return finishLine();
        text.textContent += characters[visible - 1];
        timer = root.setTimeout(reveal, /[.!?]/.test(characters[visible - 1]) ? 165 : 27);
      };
      timer = root.setTimeout(reveal, 27);
    }

    function close(reason = 'dismiss') {
      if (closed) return;
      closed = true;
      root.clearTimeout(timer);
      root.removeEventListener('resize', fitPortrait);
      overlay.remove();
      active = null;
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
      if (typeof onClose === 'function') onClose(reason);
    }

    function advance() {
      if (closed) return;
      if (typing) return finishLine();
      if (line === entries.length - 1) return close('complete');
      line++;
      showLine();
    }

    function key(value) {
      if (value === 'Enter') advance();
      else if (value === 'Escape') close('skip');
    }

    active = { close, key, button: advanceButton };
    doc.body.append(overlay);
    root.PVT_RAVE_SESSION?.flushInput?.();
    advanceButton.addEventListener('click', advance);
    advanceButton.focus({ preventScroll: true });
    showLine();
    return { close };
  }

  root.PVT_RAVE_STORY_UI = Object.freeze({ mount });
})(globalThis);

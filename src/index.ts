export interface DomGrabOptions {
  hue?: number;
  showCrosshair?: boolean;
  maxHtmlLength?: number;
  includeStyles?: boolean;
  onCopy?: (context: string) => void;
}

export interface DomGrabAPI {
  activate: () => void;
  deactivate: () => void;
  destroy: () => void;
}

const DEFAULT_OPTIONS: Required<DomGrabOptions> = {
  hue: 320,
  showCrosshair: true,
  maxHtmlLength: 2000,
  includeStyles: true,
  onCopy: () => {}
};

function hslToRgb(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  return `${Math.round((r + m) * 255)}, ${Math.round((g + m) * 255)}, ${Math.round((b + m) * 255)}`;
}

export function init(userOptions: DomGrabOptions = {}): DomGrabAPI {
  const options = { ...DEFAULT_OPTIONS, ...userOptions };
  const primaryRgb = hslToRgb(options.hue, 0.7, 0.5);
  const lightBg = hslToRgb(options.hue, 0.8, 0.97);
  const borderRgb = hslToRgb(options.hue, 0.7, 0.8);

  let active = false;
  let hoveredEl: Element | null = null;
  let mouseX = 0, mouseY = 0;
  let targetX = 0, targetY = 0;
  let animationId: number | null = null;

  // Shadow DOM container
  const host = document.createElement('dom-grab-root');
  host.style.cssText = 'position: fixed; inset: 0; pointer-events: none; z-index: 2147483647;';
  const shadow = host.attachShadow({ mode: 'closed' });
  document.body.appendChild(host);

  // Canvas for crosshair
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position: fixed; inset: 0; pointer-events: none;';
  shadow.appendChild(canvas);
  const ctx = canvas.getContext('2d')!;

  // Element highlight overlay
  const overlay = document.createElement('div');
  overlay.style.cssText = `
    position: fixed; pointer-events: none; display: none;
    border: 2px dashed rgb(${primaryRgb});
    background: rgba(${primaryRgb}, 0.1);
    transition: all 0.05s ease-out;
  `;
  shadow.appendChild(overlay);

  // Label tooltip
  const label = document.createElement('div');
  label.style.cssText = `
    position: fixed; pointer-events: none; display: none;
    background: rgb(${lightBg}); color: rgb(${primaryRgb});
    border: 1px solid rgb(${borderRgb});
    padding: 2px 8px; border-radius: 4px;
    font: 11px/1.4 ui-monospace, SFMono-Regular, Menlo, Monaco, monospace;
    white-space: nowrap; max-width: 400px; overflow: hidden; text-overflow: ellipsis;
  `;
  shadow.appendChild(label);

  // Copied feedback
  const feedback = document.createElement('div');
  feedback.style.cssText = `
    position: fixed; pointer-events: none; display: none;
    background: rgb(${primaryRgb}); color: white;
    padding: 8px 16px; border-radius: 8px;
    font: 13px/1.4 -apple-system, BlinkMacSystemFont, sans-serif;
    transform: translate(-50%, -50%);
    transition: opacity 0.3s ease;
  `;
  feedback.textContent = 'Copied!';
  shadow.appendChild(feedback);

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  function getSelector(el: Element): string {
    const tag = el.tagName.toLowerCase();
    const id = el.id ? `#${el.id}` : '';
    const classes = el.classList.length > 0
      ? '.' + Array.from(el.classList).join('.')
      : '';
    return `${tag}${id}${classes}`;
  }

  function getDomPath(el: Element): string {
    const path: string[] = [];
    let current: Element | null = el;
    while (current && current !== document.body && current !== document.documentElement) {
      path.unshift(getSelector(current));
      current = current.parentElement;
    }
    return path.join(' > ');
  }

  function getAttributes(el: Element): string {
    return Array.from(el.attributes)
      .map(a => `${a.name}="${a.value}"`)
      .join('\n');
  }

  function getKeyStyles(el: Element): string {
    const computed = window.getComputedStyle(el);
    const keys = ['display', 'position', 'width', 'height', 'padding', 'margin',
                  'flex', 'grid', 'background', 'color', 'font-size', 'z-index'];
    return keys
      .map(k => `${k}: ${computed.getPropertyValue(k)}`)
      .filter(s => !s.endsWith(': ') && !s.endsWith(': none') && !s.endsWith(': 0px'))
      .join('\n');
  }

  function formatContext(el: Element): string {
    const selector = getSelector(el);
    const path = getDomPath(el);
    const attrs = getAttributes(el);
    let html = el.outerHTML;
    if (html.length > options.maxHtmlLength) {
      html = html.slice(0, options.maxHtmlLength) + '\n<!-- truncated -->';
    }

    let output = `<selected_element>
## Element
${selector}

## DOM Path
${path}

## Attributes
${attrs}

## HTML
\`\`\`html
${html}
\`\`\``;

    if (options.includeStyles) {
      output += `

## Key Styles
${getKeyStyles(el)}`;
    }

    output += '\n</selected_element>';
    return output;
  }

  function draw() {
    if (!active) return;

    // Lerp mouse position for smooth crosshair
    mouseX += (targetX - mouseX) * 0.3;
    mouseY += (targetY - mouseY) * 0.3;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (options.showCrosshair) {
      ctx.strokeStyle = `rgba(${primaryRgb}, 0.6)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(mouseX, 0);
      ctx.lineTo(mouseX, canvas.height);
      ctx.moveTo(0, mouseY);
      ctx.lineTo(canvas.width, mouseY);
      ctx.stroke();
    }

    animationId = requestAnimationFrame(draw);
  }

  function updateOverlay() {
    if (!hoveredEl) {
      overlay.style.display = 'none';
      label.style.display = 'none';
      return;
    }

    const rect = hoveredEl.getBoundingClientRect();
    overlay.style.display = 'block';
    overlay.style.left = `${rect.left}px`;
    overlay.style.top = `${rect.top}px`;
    overlay.style.width = `${rect.width}px`;
    overlay.style.height = `${rect.height}px`;

    label.style.display = 'block';
    label.textContent = getSelector(hoveredEl);

    // Position label near cursor, keeping in viewport
    let labelX = targetX + 12;
    let labelY = targetY + 12;
    const labelRect = label.getBoundingClientRect();

    if (labelX + labelRect.width > window.innerWidth - 10) {
      labelX = targetX - labelRect.width - 12;
    }
    if (labelY + labelRect.height > window.innerHeight - 10) {
      labelY = targetY - labelRect.height - 12;
    }

    label.style.left = `${labelX}px`;
    label.style.top = `${labelY}px`;
  }

  function showCopiedFeedback() {
    feedback.style.display = 'block';
    feedback.style.left = `${targetX}px`;
    feedback.style.top = `${targetY}px`;
    feedback.style.opacity = '1';

    setTimeout(() => {
      feedback.style.opacity = '0';
      setTimeout(() => {
        feedback.style.display = 'none';
      }, 300);
    }, 800);
  }

  function onMouseMove(e: MouseEvent) {
    if (!active) return;
    targetX = e.clientX;
    targetY = e.clientY;

    // Find element under cursor (excluding our overlay elements)
    host.style.display = 'none';
    const el = document.elementFromPoint(e.clientX, e.clientY);
    host.style.display = '';

    if (el && el !== hoveredEl) {
      hoveredEl = el;
      updateOverlay();
    }
  }

  function onClick(e: MouseEvent) {
    if (!active || !hoveredEl) return;

    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();

    const context = formatContext(hoveredEl);
    navigator.clipboard.writeText(context).then(() => {
      showCopiedFeedback();
      options.onCopy(context);
    });

    deactivate();
  }

  function onKeyDown(e: KeyboardEvent) {
    if ((e.metaKey || e.ctrlKey) && e.code === 'KeyC' && !active) {
      activate();
    }
  }

  function onKeyUp(e: KeyboardEvent) {
    if (active && (e.code === 'KeyC' || e.code === 'MetaLeft' || e.code === 'MetaRight' ||
        e.code === 'ControlLeft' || e.code === 'ControlRight')) {
      deactivate();
    }
  }

  function activate() {
    if (active) return;
    active = true;
    resizeCanvas();
    host.style.display = '';
    document.body.style.cursor = 'crosshair';
    draw();
  }

  function deactivate() {
    if (!active) return;
    active = false;
    hoveredEl = null;
    if (animationId) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    overlay.style.display = 'none';
    label.style.display = 'none';
    document.body.style.cursor = '';
  }

  function destroy() {
    deactivate();
    document.removeEventListener('keydown', onKeyDown, true);
    document.removeEventListener('keyup', onKeyUp, true);
    document.removeEventListener('mousemove', onMouseMove, true);
    document.removeEventListener('click', onClick, true);
    window.removeEventListener('resize', resizeCanvas);
    host.remove();
  }

  // Event listeners
  document.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('keyup', onKeyUp, true);
  document.addEventListener('mousemove', onMouseMove, true);
  document.addEventListener('click', onClick, true);
  window.addEventListener('resize', resizeCanvas);

  resizeCanvas();
  host.style.display = 'none'; // Hidden until activated

  return { activate, deactivate, destroy };
}

// Auto-init when loaded via script tag
if (typeof window !== 'undefined') {
  const script = document.currentScript as HTMLScriptElement | null;
  const autoInit = script?.dataset.enabled !== 'false';
  if (autoInit) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => init());
    } else {
      init();
    }
  }
}

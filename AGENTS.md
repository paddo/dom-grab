# dom-grab

Framework-agnostic DOM element inspector for AI coding assistants. Hold Cmd+C (Ctrl+C on Windows/Linux) to enter selection mode, click an element to copy its context to clipboard in AI-friendly format.

## Architecture

Single-file library (`src/index.ts`) with zero runtime dependencies. Uses Shadow DOM for isolation.

### Build outputs (dist/)
- `dom-grab.js` - UMD bundle
- `dom-grab.esm.js` - ES module
- `dom-grab.global.js` - IIFE for script tags (minified)

### Key components
- `init()` - Main entry point, returns API object
- Shadow DOM host - Isolates overlay UI from page styles
- Canvas crosshair - Smooth animated cursor tracking
- Element overlay - Dashed border highlight on hover
- Context formatter - Generates markdown with selector, path, attributes, HTML, styles

## Usage

```html
<script src="dom-grab.global.js"></script>
```

```js
import { init } from 'dom-grab';
const api = init({ hue: 200 });
api.activate();  // manual activation
api.destroy();   // cleanup
```

## Options

- `hue` (0-360) - Theme color
- `showCrosshair` - Toggle crosshair lines
- `maxHtmlLength` - Truncate large elements
- `includeStyles` - Include computed styles
- `onCopy` - Callback after copy

## Code style

- TypeScript strict mode
- No external runtime deps
- Shadow DOM for style isolation
- Auto-init via script tag (disable with `data-enabled="false"`)

---
title: Programmable graphics recipes
description: Build telemetry, audio-reactive, branded transition, and headless ANSI experiences through public asciiam contracts.
weight: 75
date: 2026-09-14
lastmod: 2026-09-14
tags: [custom modes, data, telemetry, audio, transitions, headless, accessibility]
keywords: [ASCII heatmap, ASCII telemetry, Web Audio visualizer, branded transition, ANSI export, custom data mode]
---

Asciiam is a programmable ASCII graphics and animation engine. These recipes keep data
acquisition, permissions, accessible information, and teardown in the application while
the engine owns cell evaluation and presentation. Custom callbacks run once per cell, so
prepare bounded numeric snapshots with `setData()` and keep the callback allocation-free.

## Colored telemetry heatmap

The plugin is installed once and removed by its handle. Each `setData()` call copies a
finite numeric snapshot, so a producer can reuse its input array without changing a frame
mid-render. The table is the accessible source of truth; the canvas is an enhancement.

```js
const heatmapPlugin = asciiam.use({
  apiVersion: 1,
  name: 'example.telemetry',
  capabilities: ['mode', 'data'],
  setup(api) {
    api.registerMode('telemetryHeatmap', (cell) => {
      const value = cell.data?.[cell.row * cell.cols + cell.col] ?? 0;
      return cell.set('█', value, value, value > 0.8,
        value > 0.66 ? '#ff5f56' : value > 0.33 ? '#ffbd2e' : '#27c93f');
    });
  }
});

const values = new Float32Array(32 * 12);
const view = new asciiam('#telemetry-graphic', {
  mode: 'telemetryHeatmap', charSet: ' █', respectReducedMotion: true
});

function publishTelemetry(nextValues) {
  values.set(nextValues.subarray(0, values.length));
  view.setData(values);
  updateAccessibleTelemetryTable(values); // application-owned DOM table
}

view.start();
// On unmount:
view.destroy();
heatmapPlugin.dispose();
```

Bound the field to the visible grid or an application-defined maximum. With reduced motion,
publish only meaningful data changes rather than running a separate timer.

## Application-owned audio response

Audio permission and lifecycle do not belong to asciiam. Start the `AudioContext` from a
real button activation, reduce analyser output to a small reusable field once per frame,
and expose the current level in ordinary DOM text.

```js
const bins = new Uint8Array(64);
const normalized = new Float32Array(64);
const output = document.querySelector('#audio-level');
const view = new asciiam('#audio-graphic', {
  mode: 'custom', charSet: ' ▂▄▆█', respectReducedMotion: true,
  customCell(cell) {
    const value = cell.data?.[cell.col % 64] ?? 0;
    return cell.set(cell.charSet[Math.round(value * (cell.charSet.length - 1))], value, value);
  }
});

let context;
let analyser;
let raf = 0;
document.querySelector('#enable-audio').addEventListener('click', async () => {
  context ??= new AudioContext();
  analyser ??= createApplicationAnalyser(context); // connect app-owned media here
  await context.resume();
  view.start();
  const update = () => {
    analyser.getByteFrequencyData(bins);
    for (let i = 0; i < bins.length; i++) normalized[i] = bins[i] / 255;
    view.setData(normalized);
    output.textContent = `Audio level ${Math.round(normalized[0] * 100)} percent`;
    raf = requestAnimationFrame(update);
  };
  update();
});

// On unmount: cancelAnimationFrame(raf); view.destroy(); await context?.close();
```

For reduced motion, update a static frame and the text output at a lower application rate.
Do not request microphone access by default, and stop every application-owned media track
during teardown.

## Layered branded transition

This composition is entirely serializable. `setOptions()` validates the complete update and
coalesces grid work; callbacks remain in JavaScript and are never evaluated from imported JSON.

```js
const view = new asciiam('#brand-transition', {
  mode: 'fadeIn', loop: false, respectReducedMotion: true,
  charSet: ' ·+*#',
  layers: [
    { mode: 'fadeIn', opacity: 0.8, options: { color: '#26fcdd' } },
    { mode: 'riftLace', opacity: 0.45, blendMode: 'screen', options: { color: '#8b5cf6' } }
  ]
});
view.setOptions({ quality: 'balanced', targetFPS: 60 });
view.start();
// On unmount: view.destroy();
```

Reduced-motion preference resolves the transition to a static result. Keep layer counts small;
each dense layer evaluates the full logical grid.

## Headless ANSI frame

The headless entry points need no DOM, Canvas, Web Audio, or browser globals.

```js
import asciiam from '@staticcanvas/asciiam';

const frame = asciiam.renderToString({
  cols: 80, rows: 24, mode: 'matrix', time: 1.5,
  charSet: ' 01', color: '#27c93f', ansi: true
});
process.stdout.write(`${frame}\n`);
```

Cap `cols` and `rows` before accepting untrusted input. This call is synchronous and owns no
timer or resource, so it has no teardown step.

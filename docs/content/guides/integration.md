---
title: Integration and lifecycle
description: Own targets, renderer instances, application teardown, accessibility, and custom-mode boundaries.
weight: 15
date: 2026-08-13
lastmod: 2026-08-13
tags: [integration, lifecycle, accessibility, targets, teardown, custom modes]
keywords: [asciiam integration, canvas target, application lifecycle, reduced motion, destroy renderer, teardown, register custom mode]
---

One asciiam instance owns one presentation surface and its lifecycle state. Applications own the target element, configuration, and the point at which the instance is destroyed.

## Target ownership

Pass a selector, an element, or an existing canvas. A container target receives an owned canvas as its first child; an existing canvas remains application-owned. The target must have a measurable width and height before construction.

`app.js`

```js
const target = document.querySelector('#hero-media');
const animation = new asciiam(target, { renderer: 'auto' });

animation.start();
```

`setTarget()` moves an owned presentation canvas between container elements without creating a second scheduler entry or replacing event subscriptions. Use a new instance when two surfaces must render concurrently.

Pointer movement and pointer/touch presses are observed on the target container. The canvas remains pointer-transparent, so application controls and links keep their normal event targets. Use `hoverZone` for a moving local field and `clickZone` for a triggered pulse.

## Application teardown

Call `stop()` when an instance may resume. Call `destroy()` when its view or target is removed. Destruction removes scheduler membership, observers, event listeners, renderer resources, decoded image-frame data, and the canvas when asciiam created it.

`view.js`

```js
const animation = new asciiam('#preview', asciiam.presets.heroWave);
animation.start();

export function disposePreview() {
  animation.destroy();
}
```

Keep the unsubscribe function returned by `on()` when a listener has a shorter lifetime than the instance.

## Visibility and reduced motion

Running instances share one `requestAnimationFrame` scheduler. Intersection and document-visibility observers prevent off-screen or hidden instances from advancing. When `prefers-reduced-motion: reduce` matches and `respectReducedMotion` is enabled, the instance renders a static frame instead of scheduling animation.

The canvas is decorative by default and is created with `aria-hidden="true"` and `role="presentation"`. Put an accessible name or equivalent text on the surrounding content when the ASCII result communicates information rather than decoration.

## Custom-mode boundary

Use `asciiam.registerMode()` for a named mode shared by instances. Use `customCell` with `mode: 'custom'` for instance-local behavior. A callback runs once per dense grid cell per frame, so avoid allocation, DOM access, network access, and repeated color parsing inside it.

`modes.js`

```js
asciiam.registerMode('diagonalBands', (cell) => {
  const phase = (cell.col + cell.row) * 0.25 - cell.time * 2;
  const intensity = (Math.sin(phase) + 1) / 2;
  const color = cell.col < cell.cols / 2 ? '#26fcdd' : '#fcad26';
  return cell.set('#', intensity, intensity, intensity > 0.8, color);
});
```

Registered names are process-global. Choose names that will not collide with built-in or third-party modes.
The callback API and returned cell are reused between cells. Treat either as borrowed data:
copy scalar fields before retaining a value and do not mutate it asynchronously. A plain
result may contain `char`, `opacity`, `intensity`, `bold`, and `color`. Omitted opacity
defaults to `1`, omitted intensity to `0`, and omitted color to the configured field color.

Use `setOptions()` when one application action changes several values. It runs supported
update validators on the complete input before mutation, applies a quality tier first, lets
explicit values override that tier, and coalesces font/grid rebuilds. Nested media/chart
objects retain their focused setter contracts and are not yet fully rollback-safe.

```js
animation.setOptions({
  quality: 'performance',
  density: 1.15,
  targetFPS: 30
});
```

An instance-level `error` event reports contained callback or subscriber failures. A custom
mode failure stops its instance so it cannot produce an error every frame; other instances
continue on the shared scheduler. Correct the callback and call `start()` to resume.

```js
animation.on('error', ({ error, phase, event }) => {
  console.error(phase, event, error);
});
```

## Capability-scoped mode/data plugins

`asciiam.use()` installs the version-1 mode/data subset. It accepts trusted JavaScript,
rejects unsupported versions/capabilities and duplicate plugin or mode names, rolls back
partial registrations when setup fails, and returns an idempotent disposable handle.

```js
const handle = asciiam.use({
  apiVersion: 1,
  name: 'example.signal-bars',
  capabilities: ['mode', 'data'],
  setup(api) {
    api.registerMode('signalBars', (cell) => {
      const value = cell.data?.[cell.col] ?? 0;
      return cell.set('█', value, value, false, '#26fcdd');
    });
    return () => releasePluginOwnedSetupResources();
  }
});

animation.setData(new Float32Array([0.2, 0.5, 0.9]));
handle.dispose();
```

Plugin setup/disposal is process-wide; instance lifetime remains owned by the application.
Every `setData()` call validates and copies the supplied finite numeric array into an
instance-owned reusable snapshot. Producers can therefore reuse their input after the call.
The snapshot is read-only by contract and exposed to each custom cell as `cell.data`.

Capabilities restrict API exposure but are not a security sandbox. Version 1 intentionally
does not expose media, audio, renderer, toolbar, exporter, DOM, network, or permission APIs.
Applications own those concerns and pass normalized samples into an instance. See
[programmable graphics recipes]({{< relref "/guides/programmable-graphics" >}}).

## Integration flow

```mermaid
flowchart TD
  A[Application creates sized target] --> B[Construct asciiam instance]
  B --> C[Bind events or load image]
  C --> D[start]
  D --> E{View remains mounted?}
  E -->|yes| F[stop and start as needed]
  F --> E
  E -->|no| G[destroy]
```

## Reference

| API | Owner | Result |
| --- | --- | --- |
| `new asciiam(target, options?)` | application | Creates one instance and resolves a presentation backend. |
| `start()` | instance | Starts or resumes scheduler participation. |
| `stop()` | instance | Stops scheduling while retaining state and resources. |
| `destroy()` | instance | Releases instance-owned resources and listeners. |
| `setTarget(target)` | application | Moves the presentation surface to another container. |
| `on(event, listener)` | application | Subscribes and returns an unsubscribe function. |
| `setOptions(partial)` | application | Validates a batch, applies explicit overrides, and coalesces geometry work. |
| `setData(values)` | instance | Validates and snapshots a finite numeric data field for custom modes. |
| `registerMode(name, callback)` | process | Registers a named dense-cell callback. |
| `asciiam.use(plugin)` | process | Installs an API-v1 mode/data plugin and returns a disposable handle. |
| `error` | instance event | Reports a contained frame or listener failure with `error`, `phase`, and optional `event`. |
| `respectReducedMotion` | option | Defaults to `true`; renders a static frame for reduced motion. |

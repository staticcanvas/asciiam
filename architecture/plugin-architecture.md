# Plugin extension architecture

Status: the deliberately small API-v1 mode/data subset is implemented. Media, audio,
renderer, toolbar, exporter, remote-loading, and marketplace capabilities remain deferred.

## Versioned contract

Plugins target major API version 1, declare capabilities up front, and return a disposable
handle from explicit registration:

```js
const handle = asciiam.use({
  apiVersion: 1,
  name: 'example-mode',
  capabilities: ['mode', 'data'],
  setup(api) {
    api.registerMode('example-mode', (cell) => {
      const value = cell.data?.[cell.col] ?? 0.8;
      return cell.set('·', value, value);
    });
  },
});

handle.dispose();
```

The exported TypeScript contract is:

```ts
interface asciiamPlugin {
  apiVersion: 1;
  name: string;
  capabilities: readonly ('mode' | 'data')[];
  setup(api: asciiamPluginApi): void | (() => void);
}
```

The setup API exposes `registerMode()` only when the plugin declares `mode`. The `data`
capability declares that callbacks consume snapshots supplied to individual instances with
`setData()`; it grants no ambient access to the instance, DOM, media, network, or renderer.

## Ownership and lifecycle

Plugin setup runs once per process-wide installation and may return teardown. Teardown runs
once on idempotent `handle.dispose()`. Hot replacement is unsupported: duplicate plugin and
mode names are rejected. A setup failure removes partial registrations; a teardown failure is
reported and contained. Existing `registerMode()` integrations remain compatible.

Instance lifecycle is deliberately separate. Applications call `setData()` at update
boundaries and `destroy()` when a view unmounts. `setData()` validates all input before change,
then copies it into a reusable instance-owned `Float32Array`. A producer may reuse or mutate
its source after the call without changing the current frame. Custom callbacks receive the
snapshot as borrowed, read-only `cell.data`; they must not mutate or retain it.

There is no plugin-owned frame loop or per-cell acquisition hook. Expensive sampling and
analysis runs in application code once per update, not once per cell. The renderer continues
to consume the backend-neutral cell contract and never owns animation or data time.

## Failure and security boundary

Capabilities restrict exposed APIs; they do not sandbox ordinary JavaScript. Applications
must bundle and trust plugin code under their own CSP. Plugin manifests and callbacks are
executable code and are not serialized, persisted, or evaluated from imported JSON. Remote
plugin loading and automatic decoder acquisition are outside version 1.

Application code owns audio user gestures, microphone permission, `AudioContext`, media
tracks, network requests, object URLs, workers, and accessible DOM alternatives. It publishes
only bounded numeric samples to asciiam and releases all external resources during teardown.

## Compatibility policy

`apiVersion` is major-only for breaking changes. Unknown versions and capabilities are
rejected before setup. Plugin names and registered mode names are globally unique. A plugin
must not use private fields or undocumented DOM IDs. New optional API-v1 methods may be added,
but no compatibility adapter or broad capability is implied by the current subset.

## Reference scope

The setup snippet above is deterministic, allocation-free in the cell callback, and has no
browser dependency. Maintained telemetry, application-owned audio response, branded layer,
and headless ANSI recipes live in `docs/content/guides/programmable-graphics.md`. A future
media or audio plugin must separately prove abortable loading, permission handling,
pause/resume, normalization, accessible equivalents, and teardown before entering core.

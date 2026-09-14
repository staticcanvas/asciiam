# Browser performance baseline — 2026-09-14

## Scope and environment

This is a runner validation sample, not a release baseline. It proves that the real-browser
matrix executes actual presentation contexts and distinguishes requested backends from
fallbacks. Full repeated desktop and physical-mobile evidence remains required.

| Field | Value |
| --- | --- |
| OS / kernel | Linux 6.19.8-surface-3, x64 |
| CPU | Intel Core i5-1235U |
| Browser | Bundled headless Chromium through Playwright |
| Viewport | 1280 × 720, DPR 1 |
| Scene | Dense plasma, balanced quality, 6,536 logical cells |
| Sampling | 5 warm-up frames, 30 measured frames, one validation run |
| Power / GPU hardware | Unreported; unsuitable for device or thermal claims |
| Unminified UMD bundle | 305,199 bytes in the later verification run |

Command:

```sh
ASCIIAM_BENCH_FRAMES=30 ASCIIAM_BENCH_WARMUP=5 ASCIIAM_BENCH_REPEATS=1 \
ASCIIAM_BENCH_WIDTHS=1280 ASCIIAM_BENCH_DPRS=1 ASCIIAM_BENCH_INSTANCES=1 \
ASCIIAM_BENCH_SCENES=dense ASCIIAM_BENCH_RENDERERS=canvas2d,webgl2,webgpu,auto \
npm run benchmark:browser
```

## Validation result

| Requested | Resolved | Interval p50 / p95 / p99 | Presented FPS | Result |
| --- | --- | --- | --- | --- |
| Canvas 2D | Canvas 2D | 16.7 / 17.2 / 17.3 ms | 60.08 | Context and measurement path valid. |
| WebGL2 | WebGL2 | 87.8 / 92.8 / 94.2 ms | 11.34 | Headless software/virtual GPU result; not a hardware performance claim. |
| WebGPU | WebGL2 | 89.2 / 93.3 / 94.1 ms | 11.21 | Explicitly recorded fallback; no WebGPU adapter evidence. |
| Auto | WebGL2 | 89.4 / 93.9 / 94.3 ms | 11.18 | Auto-resolution evidence only. |

The later run repaired CPU diagnostic publication without an attached overlay: rolling
CPU update/submission samples were visible (Canvas 2D p95 4.97 ms; WebGL2 p95 4.77 ms).
These rolling values are not per-frame GPU execution time. GPU timestamps remained
unavailable and command submission is not presented as GPU execution time.

## Reproducible full matrix

`npm run benchmark:browser` defaults to three repetitions across Canvas 2D, WebGL2,
WebGPU, and auto; dense procedural, sparse particles, local image, mesh, chart, and
three-layer scenes; 1280×720 and 1920×1080; DPR 1 and 2; and one and four overlapping
instances. It records resolved backend, fallback status, interval percentiles, presented
FPS, CPU diagnostic samples, cells, drawn cells, observable heap, bundle size, and explicit
GPU-timing unavailability. Environment variables narrow the same matrix for diagnosis.

## Open release evidence

- Repeat the full matrix on at least one integrated-GPU desktop in a current interactive
  browser, recording browser version, adapter, driver, power mode, and raw JSON.
- Run a physical mobile-device sample and observe sustained/thermal behavior.
- Establish per-scene budgets only from repeatable hardware results. The headless WebGL2
  figures above must not become universal CI gates.
- Run real WebGPU only where an adapter resolves; fallback results never count as WebGPU.

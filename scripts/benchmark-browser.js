/**
 * Real-browser renderer benchmark. Unlike benchmark-renderer.js, this exercises actual
 * Canvas/GPU contexts and reports requested and resolved backends independently.
 * Matrix dimensions are environment-configurable so quick local checks and full device
 * evidence use the same runner.
 */
import { spawn } from "node:child_process";
import { stat } from "node:fs/promises";
import os from "node:os";
import { chromium, firefox, webkit } from "playwright-core";

const list = (name, fallback) => (process.env[name] || fallback).split(",").map((value) => value.trim()).filter(Boolean);
const numbers = (name, fallback) => list(name, fallback).map(Number);
const port = Number(process.env.ASCIIAM_BENCH_PORT) || 8198;
const origin = `http://127.0.0.1:${port}`;
const frames = Math.max(30, Number(process.env.ASCIIAM_BENCH_FRAMES) || 120);
const warmup = Math.max(5, Number(process.env.ASCIIAM_BENCH_WARMUP) || 30);
const repeats = Math.max(1, Number(process.env.ASCIIAM_BENCH_REPEATS) || 3);
const browsers = list("ASCIIAM_BENCH_BROWSERS", "chromium");
const renderers = list("ASCIIAM_BENCH_RENDERERS", "canvas2d,webgl2,webgpu,auto");
const scenes = list("ASCIIAM_BENCH_SCENES", "dense,sparse,image,mesh,chart,layers");
const widths = numbers("ASCIIAM_BENCH_WIDTHS", "1280,1920");
const dprs = numbers("ASCIIAM_BENCH_DPRS", "1,2");
const instanceCounts = numbers("ASCIIAM_BENCH_INSTANCES", "1,4");
const browserTypes = { chromium, firefox, webkit };
const server = spawn(process.execPath, ["node_modules/http-server/bin/http-server", ".", "-p", String(port), "-c-1"], { stdio: "ignore" });

async function waitForServer() {
    for (let attempt = 0; attempt < 50; attempt++) {
        try {
            if ((await fetch(`${origin}/dist/asciiam/dist/asciiam.js`)).ok) return;
        } catch {
            // Local server may need several event-loop turns to bind.
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error("Timed out waiting for the browser benchmark server");
}

async function measure(page, configuration) {
    return page.evaluate(async ({ configuration, frames, warmup, imageUrl }) => {
        const percentile = (values, ratio) => {
            const sorted = [...values].sort((a, b) => a - b);
            return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * ratio))] ?? null;
        };
        const instances = [];
        const hosts = [];
        const intervals = [];
        const work = [];
        let previous = null;
        const optionsFor = () => {
            const options = {
                renderer: configuration.renderer,
                quality: "balanced",
                maxDPR: configuration.dpr,
                respectReducedMotion: false,
                showStats: true,
                extendedStats: true,
            };
            if (configuration.scene === "dense") Object.assign(options, { mode: "plasma", charSet: " .:-=+*#%@" });
            if (configuration.scene === "sparse") Object.assign(options, { mode: "sparkle", sparkleDensity: 0.06 });
            if (configuration.scene === "image") Object.assign(options, { mode: "image", image: imageUrl, colorFromImage: true });
            if (configuration.scene === "mesh") Object.assign(options, { mode: "mesh", meshPrimitive: "torus" });
            if (configuration.scene === "chart") Object.assign(options, { mode: "chart", chartEnabled: true, chartData: [12, 45, 78, 34, 90, 60] });
            if (configuration.scene === "layers") Object.assign(options, {
                mode: "current",
                layers: [
                    { mode: "current", opacity: 0.7 },
                    { mode: "wave", opacity: 0.5, options: { color: "#26fcdd" } },
                    { mode: "sparkle", opacity: 0.35, options: { color: "#fcad26" } },
                ],
            });
            return options;
        };

        for (let index = 0; index < configuration.instances; index++) {
            const host = document.createElement("div");
            host.style.cssText = `position:fixed;inset:0;width:${configuration.width}px;height:${configuration.height}px`;
            document.body.appendChild(host);
            hosts.push(host);
            instances.push(new globalThis.asciiam(host, optionsFor()));
        }
        if (configuration.scene === "image") await Promise.all(instances.map((instance) => instance.setImage(imageUrl, { colorFromImage: true })));

        let observed = 0;
        await new Promise((resolve, reject) => {
            const timeout = setTimeout(() => reject(new Error("benchmark frame timeout")), 30000);
            instances[0].on("frame", () => {
                const now = performance.now();
                if (observed >= warmup && previous !== null) intervals.push(now - previous);
                previous = now;
                observed++;
                for (const instance of instances) {
                    const sample = instance.getStats().frameWorkMs;
                    if (observed >= warmup && Number.isFinite(sample)) work.push(sample);
                }
                if (intervals.length >= frames) {
                    clearTimeout(timeout);
                    resolve();
                }
            });
            for (const instance of instances) instance.start();
        });

        const snapshots = instances.map((instance) => instance.getStats());
        const resolved = [...new Set(snapshots.map((snapshot) => snapshot.renderer.backend))];
        for (const instance of instances) instance.destroy();
        for (const host of hosts) host.remove();
        return {
            ...configuration,
            resolvedRenderers: resolved,
            fallback: resolved.length !== 1 || resolved[0] !== configuration.renderer && configuration.renderer !== "auto",
            intervalMs: { p50: percentile(intervals, 0.5), p95: percentile(intervals, 0.95), p99: percentile(intervals, 0.99) },
            presentedFPS: intervals.length ? 1000 / (intervals.reduce((sum, value) => sum + value, 0) / intervals.length) : null,
            cpuWorkMs: { p50: percentile(work, 0.5), p95: percentile(work, 0.95), p99: percentile(work, 0.99) },
            cells: snapshots.reduce((sum, snapshot) => sum + snapshot.cells, 0),
            drawn: snapshots.reduce((sum, snapshot) => sum + snapshot.drawn, 0),
            memoryBytes: performance.memory?.usedJSHeapSize ?? null,
            gpuTimingMs: null,
            gpuTimingNote: "Unavailable: CPU frame work is update/submission time, not GPU execution time.",
        };
    }, { configuration, frames, warmup, imageUrl: `${origin}/docs/static/images/domitian-tunnel-5122424_1920.jpg` });
}

async function run() {
    await waitForServer();
    const results = [];
    for (const browserName of browsers) {
        const browserType = browserTypes[browserName];
        if (!browserType) throw new Error(`Unknown browser: ${browserName}`);
        const browser = await browserType.launch({ headless: true });
        try {
            for (const width of widths) {
                const height = width === 1920 ? 1080 : 720;
                for (const dpr of dprs) {
                    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr });
                    await page.goto(origin);
                    await page.addScriptTag({ url: `${origin}/dist/asciiam/dist/asciiam.js` });
                    for (const instances of instanceCounts) {
                        for (const renderer of renderers) {
                            for (const scene of scenes) {
                                for (let repeat = 1; repeat <= repeats; repeat++) {
                                    results.push(await measure(page, { browser: browserName, renderer, scene, width, height, dpr, instances, repeat }));
                                }
                            }
                        }
                    }
                    await page.close();
                }
            }
        } finally {
            await browser.close();
        }
    }
    const bundleBytes = (await stat("dist/asciiam/dist/asciiam.js")).size;
    const report = {
        generatedAt: new Date().toISOString(),
        environment: { platform: os.platform(), release: os.release(), architecture: os.arch(), cpu: os.cpus()[0]?.model || "unknown", powerMode: "unreported" },
        matrix: { frames, warmup, repeats, browsers, renderers, scenes, widths, dprs, instanceCounts },
        bundleBytes,
        results,
    };
    console.log(JSON.stringify(report, null, 2));
}

try {
    await run();
} finally {
    server.kill("SIGTERM");
}

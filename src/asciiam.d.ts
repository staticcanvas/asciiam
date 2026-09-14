export type asciiamMode =
  | 'none'
  | 'static'
  | 'wave'
  | 'current'
  | 'ripple'
  | 'vortex'
  | 'plasma'
  | 'fadeIn'
  | 'fadeOut'
  | 'irisIn'
  | 'irisOut'
  | 'dissolveIn'
  | 'dissolveOut'
  | 'assemble'
  | 'breakApart'
  | 'lumaFold'
  | 'riftLace'
  | 'echoBloom'
  | 'matrix'
  | 'snow'
  | 'sparkle'
  | 'fire'
  | 'starfield'
  | 'glitch'
  | 'typewriter'
  | 'orbit'
  | 'hoverZone'
  | 'clickZone'
  | 'image'
  | 'mesh'
  | 'chart'
  | 'plain'
  | 'custom'
  | (string & {});

export type asciiamAlign = 'center' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export type asciiamEvent =
  | 'ready'
  | 'error'
  | 'resize'
  | 'frame'
  | 'sequenceStart'
  | 'sequenceResume'
  | 'sequencePause'
  | 'sequenceStop'
  | 'sequenceLoop'
  | 'sequenceComplete'
  | 'sequenceInterrupt'
  | 'sequenceStepStart'
  | 'sequenceStepComplete'
  | 'sequenceStepInterrupt'
  | 'sequenceStepError'
  | 'sequenceMorphStart'
  | 'sequenceMorphComplete'
  | 'rendererChange'
  | 'rendererFallback'
  /** Fires whenever `autoQuality` actually steps `resolutionScale` or `quality`; detail is `{ reason: 'pressure' | 'recovery', quality, resolutionScale, frameWorkMs }`. */
  | 'autoQualityChange'
  | 'imageFramesReady'
  | 'meshReady'
  | 'meshClear'
  | 'modelLoadStart'
  | 'modelProgress'
  | 'modelReady'
  | 'modelError'
  | 'modelClear'
  | (string & {});

export interface asciiamLayerConfig {
  mode: asciiamMode;
  /** Overlaid onto the instance's options for this layer's draw pass only, then restored. A `mode` key here is ignored — use the top-level `mode` field instead. */
  options?: Partial<Omit<asciiamOptions, 'mode' | 'layers'>> | null;
  opacity?: number;
  blendMode?: GlobalCompositeOperation | string;
  /**
   * This layer's own independent image source — decoded and sampled separately from
   * the instance-wide `setImage()`/`opts.image`, so different layers can each show a
   * different image at once. Omit to have this layer read the shared instance image
   * instead (the behavior before this field existed). Static sampling only: unlike
   * `setImage()`, a layer image does not capture animated GIF frames — an animated
   * source samples as its default/first frame.
   */
  image?: string | null;
  /** Overlays `this.opts` (fit, imageScale, imageRotation, imageLuminance, etc.) only while this layer's own `image` is being sampled. */
  imageOptions?: { animated?: boolean } & Record<string, unknown>;
  /** This layer's own procedural mesh primitive, built independently of the instance-wide mesh. Takes precedence over `model` if both are set. */
  meshPrimitive?: string | null;
  /** This layer's own independent glTF/GLB model source, loaded and rasterized separately from the instance-wide `setModel()`/`opts.model`. Omit to have this layer read the shared instance mesh instead. */
  model?: asciiamModelSource | null;
  modelOptions?: asciiamModelLoadOptions;
}

export interface asciiamFontMetrics {
  charW: number;
  charH: number;
  ascent: number;
  descent: number;
  baselineOffset: number;
}

export interface asciiamHeadlessCell {
  char: string;
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface asciiamHeadlessOptions {
  cols?: number;
  rows?: number;
  mode?: asciiamMode | string;
  time?: number;
  charSet?: string;
  invert?: boolean;
  density?: number;
  ansi?: boolean;
  color?: string;
  background?: string | null;
  align?: asciiamAlign;
  layers?: asciiamLayerConfig[];
}

export interface asciiamMeshData {
  positions: Float32Array | Float64Array;
  indices?: Uint8Array | Uint16Array | Uint32Array | null;
  normals?: Float32Array | null;
  colors?: Float32Array | null;
  primitive?: 'points' | 'lines' | 'triangles';
}

export type asciiamModelSource = string | Blob | ArrayBuffer | ArrayBufferView | Record<string, unknown>;
export type asciiamModelResource = string | Blob | ArrayBuffer | ArrayBufferView;

export interface asciiamModelLoadOptions {
  baseUrl?: string;
  scene?: number;
  signal?: AbortSignal;
  limits?: { maxVertices?: number; maxPrimitives?: number };
  /** Maps an external glTF URI to a selected File, byte buffer, or alternate URL. */
  resolveUri?: (
    uri: string,
    context: { kind: 'buffer'; index: number; baseUrl: string | null }
  ) => asciiamModelResource | null | undefined | Promise<asciiamModelResource | null | undefined>;
  onProgress?: (progress: { loaded: number; total: number | null; buffer?: number }) => void;
}

export interface asciiamMeshCamera {
  position?: [number, number, number] | readonly number[];
  target?: [number, number, number] | readonly number[];
  up?: [number, number, number] | readonly number[];
  fov?: number;
  near?: number;
  far?: number;
  orthographicScale?: number;
}

export interface asciiamMeshTransform {
  position?: [number, number, number] | readonly number[];
  /** Euler rotation in radians, ordered X, Y, then Z. */
  rotation?: [number, number, number] | readonly number[];
  scale?: [number, number, number] | readonly number[];
}

export interface asciiamMeshLight {
  direction?: [number, number, number] | readonly number[];
  ambient?: number;
  intensity?: number;
}

export interface asciiamMeshInfo {
  loaded: boolean;
  vertexCount: number;
  primitiveCount: number;
  primitive: 'points' | 'lines' | 'triangles' | null;
  style?: 'points' | 'wireframe' | 'solid';
  projection?: 'perspective' | 'orthographic';
}

export interface asciiamStats {
  fps: number;
  /** Estimated from active requestAnimationFrame cadence; not a hardware guarantee. */
  estimatedRefreshRate: number | null;
  /** Mean CPU-side asciiam frame work for the latest reporting interval. */
  frameWorkMs: number | null;
  cells: number;
  drawn: number;
  /** Drawn cells divided by total cells; not GPU utilization. */
  occupancy: number;
  renderer: {
    requested: 'auto' | 'webgl2' | 'webgpu' | 'canvas2d';
    backend: 'webgl2' | 'webgpu' | 'canvas2d';
    gpuPreferred: boolean;
    acceleration: 'gpu-api-preferred' | 'browser-managed' | 'not-requested';
    desynchronized: boolean;
    willReadFrequently: boolean;
    adapter: { vendor: string; renderer: string } | null;
  };
  quality: 'high' | 'balanced' | 'performance' | 'ultra' | null;
  dpr: number;
  targetFPS: number | null;
  reducedMotion: boolean;
  mesh: asciiamMeshInfo;
  modelLoaded: boolean;
}

export interface asciiamSequenceDetail {
  index: number;
  length: number;
  loop: boolean;
  elapsed: number;
  step: asciiamSequenceStep | null;
  reason?: 'complete' | 'pause' | 'stop' | 'seek' | 'skip' | 'mode-change' | 'reconfigure' | string;
}

export type asciiamSequenceCallback = (detail: asciiamSequenceDetail, animation: asciiam) => void;

export interface asciiamSequenceTransition {
  /**
   * `'cut'` swaps instantly. `'blend'` crossfades the whole outgoing canvas into the
   * incoming one (a single rasterized overlay tweened by opacity — no cell ever
   * actually changes character). `'morph'` is a real per-cell transition: individual
   * ASCII cells transition character, color, and opacity (or position, in `'flow'`
   * style) from the outgoing step's content to the incoming step's, staggered across
   * the grid rather than uniformly faded. `'morph'` falls back to `'blend'` behavior
   * automatically for scenes it can't capture cell-by-cell — an active `setLayers()`
   * composite (no single per-cell color once layers blend), a step whose own `options`
   * resize the grid mid-transition, or while a step's image/model source is still
   * loading (there is no "after" content to morph toward yet).
   */
  type?: 'cut' | 'blend' | 'morph';
  duration?: number;
  /** `'morph'` only. Selects the per-cell transition style; defaults to `'dissolve'`. */
  style?: 'dissolve' | 'scramble' | 'flow';
  /**
   * `'morph'` only. Width of the staggered transition band a cell sweeps through, as a
   * fraction of the transition's overall progress (0.02–0.9). Smaller values produce a
   * sharper, more localized wavefront; larger values spread the change out over more
   * of the transition. Defaults to `0.22`.
   */
  spread?: number;
  source?: unknown;
  loaded?: number;
  total?: number | null;
  buffer?: number;
  error?: unknown;
  easing?: 'linear' | 'easeIn' | 'easeOut' | 'easeInOut';
}

export interface asciiamSequenceStep {
  id?: string;
  label?: string;
  mode: asciiamMode;
  duration?: number;
  delay?: number;
  /** Repeats a finite mode timeline within this step. Defaults to false. */
  repeat?: boolean;
  /** New source to decode before the step starts; null clears the current image. */
  image?: string | null;
  imageOptions?: { animated?: boolean } & Record<string, unknown>;
  /** New glTF/GLB source to decode before the step starts; null clears retained geometry. */
  model?: asciiamModelSource | null;
  modelOptions?: asciiamModelLoadOptions;
  options?: Record<string, unknown>;
  transition?: asciiamSequenceTransition;
  onStart?: asciiamSequenceCallback | null;
  onComplete?: asciiamSequenceCallback | null;
  onInterrupt?: asciiamSequenceCallback | null;
  onError?: asciiamSequenceCallback | null;
}

export interface asciiamSequenceOptions {
  loop?: boolean;
  autoplay?: boolean;
  onStepStart?: asciiamSequenceCallback | null;
  onStepComplete?: asciiamSequenceCallback | null;
  onStepInterrupt?: asciiamSequenceCallback | null;
  onComplete?: asciiamSequenceCallback | null;
}

export interface asciiamSequenceState {
  configured: boolean;
  running: boolean;
  completed: boolean;
  index: number;
  length: number;
  loop: boolean;
  elapsed: number;
  waiting: boolean;
  loading: boolean;
  morphing: boolean;
  morphProgress: number;
}

export interface asciiamEventDetail {
  error?: unknown;
  phase?: 'frame' | 'event-listener' | string;
  event?: asciiamEvent;
  width?: number;
  height?: number;
  cols?: number;
  rows?: number;
  time?: number;
  delta?: number;
  drawn?: number;
  index?: number;
  length?: number;
  loop?: boolean;
  elapsed?: number;
  step?: asciiamSequenceStep | null;
  reason?: string;
  requested?: 'auto' | 'webgl2' | 'webgpu' | 'canvas2d';
  backend?: 'webgl2' | 'webgpu' | 'canvas2d';
  gpuPreferred?: boolean;
  acceleration?: 'gpu-api-preferred' | 'browser-managed' | 'not-requested';
  desynchronized?: boolean;
  willReadFrequently?: boolean;
  frameCount?: number;
  duration?: number;
}

export interface asciiamOptions {
  mode?: asciiamMode;
  quality?: 'high' | 'balanced' | 'performance' | 'ultra';
  charSet?: string;
  fontFamily?: string;
  fontSize?: number;
  density?: number;
  /** Logical grid-detail multiplier. Clamped to 0.5–2; 1 retains automatic sizing. */
  resolutionScale?: number;
  /**
   * Automatically steps `resolutionScale` down, and — once that reaches its 0.5 floor —
   * `quality` down, under sustained CPU frame-time pressure, and back up when there's
   * headroom, never past the `quality`/`resolutionScale` given at construction. Off by
   * default. Reuses the same `performance.now()` measurement `extendedStats` already
   * takes around the draw call, so enabling it costs one timestamp pair per frame;
   * adjustments themselves are rate-limited (checked on a smoothed running average, at
   * most roughly every 1.5s) since each one triggers a real resize.
   */
  autoQuality?: boolean;
  color?: string;
  gradient?: Record<string, unknown> | null;
  background?: string;
  backdrop?: {
    enabled?: boolean;
    opacity?: number;
    color?: string;
    placement?: 'behind' | 'over';
    gradient?: Record<string, unknown> | null;
  } | null;
  speed?: number;
  direction?: 'horizontal' | 'vertical' | 'diagonal';
  revealDirection?: 'left-to-right' | 'right-to-left' | 'top-to-bottom' | 'bottom-to-top' | 'diagonal' | 'center' | 'edges';
  revealDuration?: number;
  sweepDuration?: number;
  delayCurve?: 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'stagger';
  align?: 'center' | 'top' | 'top-left' | 'top-right' | 'left' | 'right' | 'bottom' | 'bottom-left' | 'bottom-right';
  minOpacity?: number;
  maxOpacity?: number;
  boldOnPeak?: boolean;
  loop?: boolean;
  image?: string | null;
  imageChars?: string;
  fit?: 'cover' | 'contain';
  imageScale?: number;
  imageScaleX?: number;
  imageScaleY?: number;
  imageFov?: number;
  /** Clockwise source rotation in degrees, applied during image sampling. */
  imageRotation?: number;
  imageFlipX?: boolean;
  imageFlipY?: boolean;
  imageLuminance?: 'auto' | 'normal' | 'invert';
  colorFromImage?: boolean;
  imageBrightness?: number;
  imageContrast?: number;
  animateImageMask?: boolean;
  /** Legacy per-mask animation style for `mode: 'image'`; still the active behavior for that mode, not a removal candidate. */
  imageMaskMode?: 'waveSweep' | 'radialRipple' | 'scanlinePass' | 'thermalNoise' | 'halftonePulse' | 'fullStatic';
  imageAnimationRange?: { min: string; max: string } | null;
  animateImageFrames?: boolean;
  /** Fallback sampling rate when exact WebCodecs GIF frame capture is unavailable. */
  imageFrameRate?: number;
  edgeFade?: number;
  maxDPR?: number;
  targetFPS?: number | null;
  showStats?: boolean;
  /** Enables opt-in diagnostic sampling and text sparklines when showStats is active. */
  extendedStats?: boolean;
  fontLevels?: number;
  alphaLevels?: number;
  useGlyphAtlas?: boolean;
  cacheStaticWave?: boolean;
  preferGPU?: boolean;
  desynchronized?: boolean;
  /** Explicit experimental WebGPU presentation; asynchronously falls back to WebGL2, then Canvas 2D. */
  renderer?: 'auto' | 'webgl2' | 'webgpu' | 'canvas2d';
  powerPreference?: 'high-performance' | 'low-power' | 'default';
  /** Gates the image media layer; disabling skips image rendering without clearing the loaded source. Defaults to `false` — `setImage()` decodes and holds a source, but it stays hidden until this is set to `true`. */
  imageEnabled?: boolean;
  chartData?: number[] | { label?: string; value: number; color?: string }[] | number[][] | null;
  chartType?: 'bar' | 'horizontalBar' | 'line' | 'sparkline' | 'heatmap' | 'donut';
  chartTitle?: string;
  chartShowValues?: boolean;
  chartShowAxes?: boolean;
  chartShowLegend?: boolean;
  chartColors?: string[];
  chartScaleMin?: number | null;
  chartScaleMax?: number | null;
  chartAnimateItems?: boolean;
  /** Gates the chart media layer; disabling skips chart rendering without clearing `chartData`. */
  chartEnabled?: boolean;
  onReady?: ((animation: asciiam) => void) | null;
  onImageError?: ((error: Event) => void) | null;
  onModelError?: ((error: unknown) => void) | null;
  sequence?: asciiamSequenceStep[] | null;
  sequenceOptions?: asciiamSequenceOptions | null;
  layers?: asciiamLayerConfig[] | null;
  ambient?: number;
  bandWidth?: number;
  trail?: number;
  trailColor?: string;
  pulse?: { amplitude?: number; speed?: number } | null;
  colorAnimation?: Record<string, unknown> | null;
  cursor?: { enabled?: boolean; radius?: number; strength?: number } | null;
  interactionRadius?: number;
  interactionDuration?: number;
  snowDensity?: number;
  sparkleDensity?: number;
  fireDensity?: number;
  starfieldDensity?: number;
  orbitDensity?: number;
  glitchIntensity?: number;
  typewriterDuration?: number;
  mesh?: asciiamMeshData | null;
  meshPrimitive?: 'cube' | 'plane' | 'icosphere' | 'torus' | null;
  meshStyle?: 'points' | 'wireframe' | 'solid';
  meshProjection?: 'perspective' | 'orthographic';
  meshCamera?: asciiamMeshCamera | null;
  meshTransform?: asciiamMeshTransform | null;
  meshLight?: asciiamMeshLight | null;
  meshAutoRotate?: boolean;
  meshRotationSpeed?: [number, number, number] | readonly number[];
  meshMaxVertices?: number;
  meshMaxPrimitives?: number;
  model?: asciiamModelSource | null;
  /** Gates the 3D mesh media layer; disabling skips mesh rendering without clearing the loaded mesh/model. Defaults to `false` — `setMesh()`/`setModel()` load geometry, but it stays hidden until this is set to `true`. */
  meshEnabled?: boolean;
  customCell?: asciiamCellCallback | null;
}

export interface asciiamCellResult {
  char: string;
  opacity?: number;
  intensity?: number;
  bold?: boolean;
  color?: string | null;
}

export interface asciiamCellApi {
  col: number;
  row: number;
  x: number;
  y: number;
  time: number;
  cols: number;
  rows: number;
  w: number;
  h: number;
  charSet: string;
  /** Read-only snapshot published by `setData()`, or null when no field is active. */
  data: Readonly<ArrayLike<number>> | null;
  seed(col: number, row: number): number;
  /** Returns a borrowed cell object. Copy its fields before the next callback. */
  set(char: string, opacity?: number, intensity?: number, bold?: boolean, color?: string | null): asciiamCellResult;
}

export type asciiamCellCallback = (api: asciiamCellApi) => asciiamCellResult | null | undefined;

export interface asciiamPluginApi {
  registerMode(name: string, callback: asciiamCellCallback): string;
}

export interface asciiamPlugin {
  apiVersion: 1;
  name: string;
  capabilities: readonly ('mode' | 'data')[];
  setup(api: asciiamPluginApi): void | (() => void);
}

export interface asciiamPluginHandle {
  readonly name: string;
  dispose(): void;
}

export default class asciiam {
  static readonly QUALITY: Record<string, Record<string, number | boolean | null>>;
  /** Canonical names of modes implemented by the library. */
  static readonly BUILT_IN_MODES: readonly asciiamMode[];
  static readonly CHARACTER_SETS: Record<string, string>;
  static readonly presets: Record<string, asciiamOptions>;
  static isSupported(): boolean;
  static registerMode(name: string, fn: asciiamCellCallback): void;
  static use(plugin: asciiamPlugin): asciiamPluginHandle;
  static createMeshPrimitive(name: 'cube' | 'plane' | 'icosphere' | 'torus', options?: Record<string, number>): asciiamMeshData;
  static loadModel(source: asciiamModelSource, options?: asciiamModelLoadOptions): Promise<asciiamMeshData>;
  static registerGltfDecoder(name: string, decoderFn: (extensionData: unknown, context: Record<string, unknown>) => unknown): void;
  static getGltfDecoders(): string[];
  static calibrateFontMetrics(target?: CanvasRenderingContext2D | string, fontFamily?: string, fontSize?: number): asciiamFontMetrics;
  static renderFrame(options?: asciiamHeadlessOptions): asciiamHeadlessCell[][];
  static renderToString(options?: asciiamHeadlessOptions): string;
  constructor(target: string | HTMLCanvasElement | HTMLElement, options?: asciiamOptions);
  start(): void;
  stop(): void;
  destroy(): void;
  renderFrame(options?: asciiamHeadlessOptions): asciiamHeadlessCell[][];
  renderToString(options?: asciiamHeadlessOptions): string;
  on(event: asciiamEvent, listener: (detail: asciiamEventDetail, animation: asciiam) => void): () => void;
  off(event: asciiamEvent, listener: (detail: asciiamEventDetail, animation: asciiam) => void): void;
  setMode(mode: asciiamMode): void;
  setOption<K extends keyof asciiamOptions>(key: K, value: asciiamOptions[K]): void;
  setOptions(options: Partial<asciiamOptions>): this;
  setData(values: ArrayLike<number> | null): this;
  setTarget(target: string | HTMLElement): void;
  setSequence(steps: asciiamSequenceStep[], options?: asciiamSequenceOptions): this;
  playSequence(startIndex?: number): this;
  pauseSequence(reason?: string): this;
  stopSequence(): this;
  clearSequence(): this;
  seekSequence(index: number): this;
  nextSequenceStep(): this;
  getSequenceState(): asciiamSequenceState;
  getRendererInfo(): {
    requested: 'auto' | 'webgl2' | 'webgpu' | 'canvas2d';
    backend: 'webgl2' | 'webgpu' | 'canvas2d';
    gpuPreferred: boolean;
    acceleration: 'gpu-api-preferred' | 'browser-managed' | 'not-requested';
    desynchronized: boolean;
    willReadFrequently: boolean;
  };
  setRenderer(renderer: 'auto' | 'webgl2' | 'webgpu' | 'canvas2d'): 'webgl2' | 'webgpu' | 'canvas2d';
  setLayers(layers: asciiamLayerConfig[] | null): this;
  getLayers(): asciiamLayerConfig[];
  /** Decodes and samples an image. Animated GIFs capture every frame when ImageDecoder is available. */
  setImage(source: string, options?: { animated?: boolean }): Promise<HTMLImageElement | null>;
  clearImage(): this;
  setMesh(mesh: asciiamMeshData): this;
  clearMesh(): this;
  getMeshInfo(): asciiamMeshInfo;
  setModel(source: asciiamModelSource | null, options?: asciiamModelLoadOptions): Promise<asciiamMeshData | null>;
  clearModel(): this;
  setCursor(x: number | null, y?: number): void;
  /** Starts a click-zone pulse at supplied coordinates or the configured alignment origin. */
  triggerInteraction(x?: number, y?: number): void;
  getStats(): asciiamStats;
  attachStats(el: HTMLElement | null): void;
  /** Captures and exports the rendered ASCII art frame as a PNG, JPG, or WebP image. */
  exportImage(options?: {
    format?: 'png' | 'jpg' | 'jpeg' | 'webp';
    quality?: number;
    scale?: number;
    download?: boolean;
    filename?: string;
  }): Promise<{
    dataURL: string;
    blob: Blob;
    filename: string;
    width: number;
    height: number;
    format: string;
  }>;
  /** Convenience shortcut to download current frame snapshot immediately. */
  downloadSnapshot(format?: 'png' | 'jpg' | 'jpeg' | 'webp', filename?: string, scale?: number): Promise<{
    dataURL: string;
    blob: Blob;
    filename: string;
    width: number;
    height: number;
    format: string;
  }>;
  /** Installs chart data and enables ASCII chart rendering mode. */
  setChartData(
    data: number[] | { label?: string; value: number; color?: string }[] | number[][],
    options?: {
      enabled?: boolean;
      type?: 'bar' | 'horizontalBar' | 'line' | 'sparkline' | 'heatmap' | 'donut';
      title?: string;
      showValues?: boolean;
      showAxes?: boolean;
      showLegend?: boolean;
      colors?: string[];
      scaleMin?: number;
      scaleMax?: number;
      animateItems?: boolean;
    },
  ): this;
  /** Clears active chart data and resets animation mode. */
  clearChart(): this;
  /** Returns metadata for the active ASCII chart. */
  getChartInfo(): {
    active: boolean;
    enabled: boolean;
    type: string;
    dataLength: number;
    title: string;
    showLegend: boolean;
    hasColors: boolean;
    scaleMin: number | null;
    scaleMax: number | null;
    animateItems: boolean;
  };
}

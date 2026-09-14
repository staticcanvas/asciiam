/**
 * Presentation-only glyph renderers. Animation clocks, cell evaluation, media,
 * composition policy, and fallback selection remain owned by the asciiam facade.
 */

export class WebGL2GlyphRenderer {
    /**
     * @param {HTMLCanvasElement} canvas - canvas to acquire a `webgl2` context from
     * @param {Object} [options]
     * @param {boolean} [options.desynchronized=true] - passed through to `getContext()`'s `desynchronized` hint
     * @param {"high-performance"|"low-power"|"default"} [options.powerPreference="high-performance"] - passed through to `getContext()`
     * @throws {Error} if a WebGL2 context could not be acquired
     */
    constructor(canvas, options = {}) {
        this.canvas = canvas;
        this._destroyed = false;
        this._deviceDestroyed = false;
        this.gl = canvas.getContext("webgl2", {
            alpha: true,
            antialias: false,
            depth: false,
            stencil: false,
            desynchronized: options.desynchronized !== false,
            powerPreference: options.powerPreference || "high-performance",
            premultipliedAlpha: true,
            preserveDrawingBuffer: true,
        });
        if (!this.gl) throw new Error("WebGL2 unavailable");
        this.capacity = 4096;
        this.count = 0;
        this.stride = 12;
        this.instances = new Float32Array(this.capacity * this.stride);
        this.atlasKey = "";
        this.gradientTextures = new Map();
        this._initialize();
    }

    /**
     * Compile one shader stage.
     *
     * @private
     * @param {number} type - `gl.VERTEX_SHADER` or `gl.FRAGMENT_SHADER`
     * @param {string} source - GLSL ES 3.00 source
     * @returns {WebGLShader} the compiled shader
     * @throws {Error} if compilation fails
     */
    _shader(type, source) {
        const gl = this.gl;
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || "WebGL shader compile failed");
        return shader;
    }

    /**
     * Compile and link a vertex/fragment shader pair into a program.
     *
     * @private
     * @param {string} vertex - vertex shader GLSL ES 3.00 source
     * @param {string} fragment - fragment shader GLSL ES 3.00 source
     * @returns {WebGLProgram} the linked program
     * @throws {Error} if either shader fails to compile or the program fails to link
     */
    _program(vertex, fragment) {
        const gl = this.gl;
        const program = gl.createProgram();
        gl.attachShader(program, this._shader(gl.VERTEX_SHADER, vertex));
        gl.attachShader(program, this._shader(gl.FRAGMENT_SHADER, fragment));
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || "WebGL program link failed");
        return program;
    }

    /**
     * Compile the glyph and surface shader programs, set up vertex array objects
     * and buffers (a static unit-quad corner buffer shared by both, and the
     * per-instance rect/uv/color buffer for glyphs), and enable premultiplied-alpha
     * blending. Called once from the constructor.
     *
     * @private
     * @returns {void}
     * @throws {Error} if any shader/program fails to compile or link
     */
    _initialize() {
        const gl = this.gl;
        this.program = this._program(`#version 300 es
            in vec2 a_corner;
            in vec4 a_rect;
            in vec4 a_uv;
            in vec4 a_color;
            uniform vec2 u_viewport;
            out vec2 v_uv;
            out vec4 v_color;
            out vec2 v_position;
            void main() {
                vec2 pixel = a_rect.xy + a_corner * a_rect.zw;
                vec2 clip = pixel / u_viewport * 2.0 - 1.0;
                gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
                v_uv = mix(a_uv.xy, a_uv.zw, a_corner);
                v_color = a_color;
                v_position = pixel / u_viewport;
            }`, `#version 300 es
            precision mediump float;
            uniform sampler2D u_atlas;
            uniform sampler2D u_gradient;
            uniform bool u_use_gradient;
            uniform int u_gradient_type;
            uniform float u_gradient_angle;
            in vec2 v_uv;
            in vec4 v_color;
            in vec2 v_position;
            out vec4 outColor;
            void main() {
                float mask = texture(u_atlas, v_uv).a;
                if (mask < 0.01) discard;
                vec4 color = v_color;
                if (u_use_gradient) {
                    vec2 p = v_position - vec2(0.5);
                    float t;
                    if (u_gradient_type == 1) t = clamp(length(p) * 1.4142, 0.0, 1.0);
                    else {
                        vec2 dir = vec2(cos(u_gradient_angle), sin(u_gradient_angle));
                        t = clamp(dot(p, dir) + 0.5, 0.0, 1.0);
                    }
                    color.rgb = texture(u_gradient, vec2(t, 0.5)).rgb;
                }
                outColor = vec4(color.rgb * color.a, color.a) * mask;
            }`);
        this.surfaceProgram = this._program(`#version 300 es
            in vec2 a_corner;
            out vec2 v_position;
            void main() { v_position = a_corner; gl_Position = vec4(a_corner * 2.0 - 1.0, 0.0, 1.0); }`, `#version 300 es
            precision mediump float;
            uniform sampler2D u_gradient;
            uniform vec4 u_color;
            uniform bool u_use_gradient;
            uniform int u_gradient_type;
            uniform float u_gradient_angle;
            in vec2 v_position;
            out vec4 outColor;
            void main() {
                vec4 color = u_color;
                if (u_use_gradient) {
                    vec2 p = v_position - vec2(0.5);
                    float t = u_gradient_type == 1 ? clamp(length(p) * 1.4142, 0.0, 1.0)
                        : clamp(dot(p, vec2(cos(u_gradient_angle), sin(u_gradient_angle))) + 0.5, 0.0, 1.0);
                    color.rgb = texture(u_gradient, vec2(t, 0.5)).rgb;
                }
                outColor = vec4(color.rgb * color.a, color.a);
            }`);
        this.vao = gl.createVertexArray();
        gl.bindVertexArray(this.vao);
        this.cornerBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.cornerBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
        const corner = gl.getAttribLocation(this.program, "a_corner");
        gl.enableVertexAttribArray(corner);
        gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
        this.instanceBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, this.instances.byteLength, gl.DYNAMIC_DRAW);
        [["a_rect", 4, 0], ["a_uv", 4, 4], ["a_color", 4, 8]].forEach(([name, size, offset]) => {
            const location = gl.getAttribLocation(this.program, name);
            gl.enableVertexAttribArray(location);
            gl.vertexAttribPointer(location, size, gl.FLOAT, false, this.stride * 4, offset * 4);
            gl.vertexAttribDivisor(location, 1);
        });
        this.surfaceVao = gl.createVertexArray();
        gl.bindVertexArray(this.surfaceVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.cornerBuffer);
        const surfaceCorner = gl.getAttribLocation(this.surfaceProgram, "a_corner");
        gl.enableVertexAttribArray(surfaceCorner);
        gl.vertexAttribPointer(surfaceCorner, 2, gl.FLOAT, false, 0, 0);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }

    /**
     * Update the GL viewport to match the backing canvas size.
     *
     * @param {number} width - drawing-buffer width in device pixels
     * @param {number} height - drawing-buffer height in device pixels
     * @returns {void}
     */
    resize(width, height) {
        this.gl.viewport(0, 0, width, height);
    }

    /**
     * Upload a new glyph atlas texture, replacing the current one. A no-op if
     * `key` already matches the currently-bound atlas (cache-key equality check,
     * not a pixel comparison).
     *
     * @param {CanvasImageSource} source - the atlas canvas/image to upload
     * @param {string} key - opaque cache key identifying this atlas's content
     * @returns {void}
     */
    setAtlas(source, key) {
        if (key === this.atlasKey) return;
        const gl = this.gl;
        if (!this.atlasTexture) this.atlasTexture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.atlasTexture);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        this.atlasKey = key;
    }

    /**
     * @param {string} key - gradient cache key, see {@link WebGL2GlyphRenderer#setGradient}
     * @returns {boolean} true if a gradient texture is already cached under `key`
     */
    hasGradient(key) {
        return this.gradientTextures.has(key);
    }

    /**
     * Upload a gradient strip texture, or return the already-cached one for `key`.
     * The cache is capped at 8 entries with FIFO (insertion-order) eviction —
     * least-recently-*inserted*, not least-recently-*used*, to keep this cheap.
     *
     * @param {CanvasImageSource|null} source - a 1D gradient strip (e.g. a 256x1 canvas); ignored if `key` is already cached
     * @param {string} key - opaque cache key identifying this gradient's content (and, for animated gradients, its current time step)
     * @returns {WebGLTexture|null} the gradient texture, or null if `source` was falsy and `key` wasn't already cached
     */
    setGradient(source, key) {
        if (!source || this.gradientTextures.has(key)) return this.gradientTextures.get(key) || null;
        const gl = this.gl;
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        this.gradientTextures.set(key, texture);
        if (this.gradientTextures.size > 8) {
            const oldest = this.gradientTextures.keys().next().value;
            gl.deleteTexture(this.gradientTextures.get(oldest));
            this.gradientTextures.delete(oldest);
        }
        return texture;
    }

    /**
     * Begin a frame: reset the glyph instance count and either clear the canvas
     * to `clearColor` or preserve its current contents (for the trail-persistence
     * effect, which composites a low-alpha overlay instead of clearing).
     *
     * @param {number[]} clearColor - `[r, g, b, a]` in 0-1, used only when `preserve` is false
     * @param {boolean} [preserve=false] - skip the clear, leaving prior frame content in the color buffer
     * @returns {void}
     */
    begin(clearColor, preserve = false) {
        const gl = this.gl;
        this.count = 0;
        if (!preserve) {
            gl.clearColor(clearColor[0], clearColor[1], clearColor[2], clearColor[3]);
            gl.clear(gl.COLOR_BUFFER_BIT);
        }
    }

    /**
     * Draw one full-viewport flat or gradient-filled quad — used for the trail
     * overlay and the backdrop layer, neither of which involve glyph geometry.
     *
     * @param {number[]} color - `[r, g, b, a]` in 0-1
     * @param {{textureKey: string, type?: "linear"|"radial", angle?: number}|null} [gradient] - active gradient, or null for a flat fill
     * @returns {void}
     */
    surface(color, gradient = null) {
        const gl = this.gl;
        gl.useProgram(this.surfaceProgram);
        gl.bindVertexArray(this.surfaceVao);
        gl.uniform4fv(gl.getUniformLocation(this.surfaceProgram, "u_color"), color);
        this._gradientUniforms(this.surfaceProgram, gradient);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    /**
     * Append one glyph instance to the pending batch, growing the backing typed
     * array (doubling capacity) if it's full. Instances accumulate here across
     * many calls within a frame and are uploaded together by {@link WebGL2GlyphRenderer#flush}.
     *
     * @param {number} x - destination pixel x (top-left, atlas padding already subtracted by the caller)
     * @param {number} y - destination pixel y (top-left, atlas padding already subtracted by the caller)
     * @param {number} width - destination tile width in pixels
     * @param {number} height - destination tile height in pixels
     * @param {Float32Array} uv - flat atlas UV rect array, 4 floats per tile (`[u0, v0, u1, v1, ...]`)
     * @param {number} uvOffset - index into `uv` where this glyph's 4-float UV rect starts
     * @param {number[]} color - `[r, g, b, a]` in 0-1
     * @param {number} opacity - multiplied into the color's alpha channel
     * @returns {void}
     */
    push(x, y, width, height, uv, uvOffset, color, opacity) {
        if (this.count >= this.capacity) {
            this.capacity *= 2;
            const grown = new Float32Array(this.capacity * this.stride);
            grown.set(this.instances);
            this.instances = grown;
        }
        const offset = this.count++ * this.stride;
        const data = this.instances;
        data[offset] = x;
        data[offset + 1] = y;
        data[offset + 2] = width;
        data[offset + 3] = height;
        data[offset + 4] = uv[uvOffset];
        data[offset + 5] = uv[uvOffset + 1];
        data[offset + 6] = uv[uvOffset + 2];
        data[offset + 7] = uv[uvOffset + 3];
        data[offset + 8] = color[0];
        data[offset + 9] = color[1];
        data[offset + 10] = color[2];
        data[offset + 11] = color[3] * opacity;
    }

    /**
     * Bind the active gradient (if any) to a program's `u_use_gradient`/
     * `u_gradient_type`/`u_gradient_angle`/`u_gradient` uniforms. Shared by both
     * the glyph and surface programs.
     *
     * @private
     * @param {WebGLProgram} program - program whose uniforms should be set (must declare the gradient uniform set)
     * @param {{textureKey: string, type?: "linear"|"radial", angle?: number}|null} gradient - active gradient, or null to disable it for this draw
     * @returns {void}
     */
    _gradientUniforms(program, gradient) {
        const gl = this.gl;
        const texture = gradient ? this.gradientTextures.get(gradient.textureKey) : null;
        const enabled = !!texture;
        gl.uniform1i(gl.getUniformLocation(program, "u_use_gradient"), enabled ? 1 : 0);
        gl.uniform1i(gl.getUniformLocation(program, "u_gradient_type"), gradient?.type === "radial" ? 1 : 0);
        gl.uniform1f(gl.getUniformLocation(program, "u_gradient_angle"), ((gradient?.angle || 0) * Math.PI) / 180);
        if (enabled) {
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.uniform1i(gl.getUniformLocation(program, "u_gradient"), 1);
        }
    }

    /**
     * Upload the accumulated glyph instance batch and draw it in one instanced
     * call. A no-op if nothing was pushed this frame.
     *
     * @param {number} width - viewport width in device pixels, for NDC conversion in the shader
     * @param {number} height - viewport height in device pixels, for NDC conversion in the shader
     * @param {{textureKey: string, type?: "linear"|"radial", angle?: number}|null} [gradient] - active gradient applied uniformly to every glyph in the batch, or null
     * @returns {void}
     */
    flush(width, height, gradient = null) {
        if (!this.count) return;
        const gl = this.gl;
        gl.useProgram(this.program);
        gl.bindVertexArray(this.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);
        if (this.instances.byteLength > gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE)) {
            gl.bufferData(gl.ARRAY_BUFFER, this.instances.byteLength, gl.DYNAMIC_DRAW);
        }
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.instances.subarray(0, this.count * this.stride));
        gl.uniform2f(gl.getUniformLocation(this.program, "u_viewport"), width, height);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.atlasTexture);
        gl.uniform1i(gl.getUniformLocation(this.program, "u_atlas"), 0);
        this._gradientUniforms(this.program, gradient);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count);
    }

    /**
     * Reads adapter strings once, only for explicitly enabled diagnostics
     * (`showStats`/`extendedStats`); caches the result for subsequent calls since
     * `WEBGL_debug_renderer_info` queries are not free and the answer can't change
     * mid-session. Falls back to generic `VENDOR`/`RENDERER` parameters, then to
     * placeholder strings, if the debug extension or query itself is unavailable
     * (privacy controls commonly reject `WEBGL_debug_renderer_info`).
     *
     * @returns {{vendor: string, renderer: string}} best-effort adapter description
     */
    getAdapterInfo() {
        if (this._adapterInfo) return this._adapterInfo;
        const gl = this.gl;
        let vendor = "unavailable";
        let renderer = "WebGL2";
        try {
            const extension = gl.getExtension?.("WEBGL_debug_renderer_info");
            if (extension) {
                vendor = String(gl.getParameter(extension.UNMASKED_VENDOR_WEBGL) || vendor);
                renderer = String(gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) || renderer);
            } else if (typeof gl.getParameter === "function") {
                vendor = String(gl.getParameter(gl.VENDOR) || vendor);
                renderer = String(gl.getParameter(gl.RENDERER) || renderer);
            }
        } catch {
            // Privacy controls and context loss may reject adapter queries.
        }
        this._adapterInfo = { vendor, renderer };
        return this._adapterInfo;
    }

    /**
     * Release every GPU resource this renderer owns (atlas texture, gradient
     * textures, buffers, shader programs). Does not lose the WebGL context itself.
     *
     * @returns {void}
     */
    destroy() {
        const gl = this.gl;
        if (this.atlasTexture) gl.deleteTexture(this.atlasTexture);
        this.gradientTextures.forEach((texture) => gl.deleteTexture(texture));
        this.gradientTextures.clear();
        [this.cornerBuffer, this.instanceBuffer].forEach((buffer) => { if (buffer) gl.deleteBuffer(buffer); });
        [this.program, this.surfaceProgram].forEach((program) => { if (program) gl.deleteProgram(program); });
    }
}

/**
 * WebGPUGlyphRenderer
 * ─────────────────────────────────────────────
 * Experimental WebGPU presentation backend. The owning `asciiam` instance still
 * resolves animation cells; this class owns only the configured canvas, atlas,
 * instance buffer, and GPU command submission. Initialization is asynchronous
 * (`ready`, a Promise resolving to `this`) — callers must not draw until it
 * settles, since adapter/device acquisition can fail or simply take time.
 *
 * @class
 * @private
 */
export class WebGPUGlyphRenderer {
    /**
     * @param {HTMLCanvasElement} canvas - canvas to acquire a `webgpu` context from
     * @param {Object} [options]
     * @param {"high-performance"|"low-power"|"default"} [options.powerPreference="high-performance"] - forwarded to `requestAdapter()`
     */
    constructor(canvas, options = {}) {
        this.canvas = canvas;
        this.capacity = 4096;
        this.count = 0;
        this.stride = 12;
        this.instances = new Float32Array(this.capacity * this.stride);
        this.atlasKey = "";
        this.gradientSources = new Map();
        this.gradientViews = new Map();
        this.bindGroups = new Map();
        this.uniformValues = new Float32Array(12);
        this._uniformSlots = [];
        this._uniformSlotIndex = 0;
        this.ready = this._initialize(options);
    }

    /**
     * Acquire a GPU adapter/device and configure the canvas context. Sets
     * `this.device`/`this.adapter`/`this.context`/`this.format` and builds the
     * render pipelines on success. Assigned to `this.ready` by the constructor;
     * callers await that rather than calling this directly.
     *
     * @private
     * @async
     * @param {Object} options - see constructor options
     * @returns {Promise<WebGPUGlyphRenderer>} resolves to `this` once ready to draw
     * @throws {Error} if not in a secure context, no adapter/device/context is available
     */
    async _initialize(options) {
        if (!globalThis.isSecureContext || !globalThis.navigator?.gpu) throw new Error("WebGPU unavailable: secure context or navigator.gpu missing");
        const adapter = await globalThis.navigator.gpu.requestAdapter({ powerPreference: options.powerPreference || "high-performance" });
        if (this._destroyed) throw new Error("WebGPU initialization cancelled");
        if (!adapter) throw new Error("WebGPU unavailable: no adapter");
        const device = await adapter.requestDevice();
        this.device = device;
        if (this._destroyed) {
            this._destroyDevice();
            throw new Error("WebGPU initialization cancelled");
        }
        try {
            const context = this.canvas.getContext("webgpu");
            if (!context) throw new Error("WebGPU canvas context unavailable");
            this.adapter = adapter;
            this.context = context;
            this.format = globalThis.navigator.gpu.getPreferredCanvasFormat();
            this.context.configure({ device, format: this.format, alphaMode: "premultiplied" });
            this._buildPipelines();
            if (this._destroyed) throw new Error("WebGPU initialization cancelled");
            device.lost.then((info) => {
                if (this._destroyed || !this.onDeviceLost) return;
                this.onDeviceLost(info?.reason || "device-lost");
            });
            this._resizePending = true;
            return this;
        } catch (error) {
            this.destroy();
            throw error;
        }
    }

    /** @private */
    _destroyDevice() {
        if (this._deviceDestroyed || !this.device) return;
        this._deviceDestroyed = true;
        this.device.destroy?.();
    }

    /**
     * Compile the shared WGSL shader module, build the glyph and surface render
     * pipelines (premultiplied-alpha "one, one-minus-src-alpha" blending, matching
     * the WebGL2 backend), and allocate the static corner/instance/sampler/1x1
     * fallback-texture GPU resources. Called once from {@link WebGPUGlyphRenderer#_initialize}.
     *
     * @private
     * @returns {void}
     */
    _buildPipelines() {
        const device = this.device;
        const shader = device.createShaderModule({ code: `
            struct Uniforms { viewport: vec2f, color: vec4f, useGradient: f32 };
            @group(0) @binding(0) var<uniform> uniforms: Uniforms;
            @group(0) @binding(1) var atlas: texture_2d<f32>;
            @group(0) @binding(2) var atlasSampler: sampler;
            @group(0) @binding(3) var gradient: texture_2d<f32>;
            @group(0) @binding(4) var gradientSampler: sampler;

            struct VertexInput {
                @location(0) corner: vec2f,
                @location(1) rect: vec4f,
                @location(2) uv: vec4f,
                @location(3) cellColor: vec4f,
            };
            struct VertexOutput {
                @builtin(position) position: vec4f,
                @location(0) uv: vec2f,
                @location(1) color: vec4f,
                @location(2) screen: vec2f,
            };

            @vertex fn glyphVertex(input: VertexInput) -> VertexOutput {
                var out: VertexOutput;
                let pixel = input.rect.xy + input.corner * input.rect.zw;
                let clip = pixel / uniforms.viewport * 2.0 - 1.0;
                out.position = vec4f(clip.x, -clip.y, 0.0, 1.0);
                out.uv = mix(input.uv.xy, input.uv.zw, input.corner);
                out.color = input.cellColor;
                out.screen = pixel / uniforms.viewport;
                return out;
            }

            @fragment fn glyphFragment(input: VertexOutput) -> @location(0) vec4f {
                let mask = textureSample(atlas, atlasSampler, input.uv).a;
                if (mask < 0.01) { discard; }
                var color = input.color;
                if (uniforms.useGradient > 0.5) {
                    let t = clamp(input.screen.x, 0.0, 1.0);
                    color = vec4f(textureSample(gradient, gradientSampler, vec2f(t, 0.5)).rgb, color.a);
                }
                return vec4f(color.rgb * color.a, color.a) * mask;
            }

            @vertex fn surfaceVertex(@location(0) corner: vec2f) -> @builtin(position) vec4f {
                return vec4f(corner * 2.0 - 1.0, 0.0, 1.0);
            }
            @fragment fn surfaceFragment() -> @location(0) vec4f {
                let color = uniforms.color;
                return vec4f(color.rgb * color.a, color.a);
            }
        ` });
        const blend = { color: { srcFactor: "one", dstFactor: "one-minus-src-alpha" }, alpha: { srcFactor: "one", dstFactor: "one-minus-src-alpha" } };
        this.glyphPipeline = device.createRenderPipeline({
            layout: "auto",
            vertex: { module: shader, entryPoint: "glyphVertex", buffers: [
                { arrayStride: 8, attributes: [{ shaderLocation: 0, offset: 0, format: "float32x2" }] },
                { arrayStride: this.stride * 4, stepMode: "instance", attributes: [
                    { shaderLocation: 1, offset: 0, format: "float32x4" },
                    { shaderLocation: 2, offset: 16, format: "float32x4" },
                    { shaderLocation: 3, offset: 32, format: "float32x4" },
                ] },
            ] },
            fragment: { module: shader, entryPoint: "glyphFragment", targets: [{ format: this.format, blend }] },
            primitive: { topology: "triangle-strip" },
        });
        this.surfacePipeline = device.createRenderPipeline({
            layout: "auto",
            vertex: { module: shader, entryPoint: "surfaceVertex", buffers: [{ arrayStride: 8, attributes: [{ shaderLocation: 0, offset: 0, format: "float32x2" }] }] },
            fragment: { module: shader, entryPoint: "surfaceFragment", targets: [{ format: this.format, blend }] },
            primitive: { topology: "triangle-strip" },
        });
        const bufferUsage = globalThis.GPUBufferUsage;
        const textureUsage = globalThis.GPUTextureUsage;
        // Pooled per-draw-call uniform state — see _acquireUniformSlot (initialized in
        // the constructor since destroy() can run before this method ever does, e.g.
        // when adapter/device acquisition itself fails).
        this.cornerBuffer = device.createBuffer({ size: 32, usage: bufferUsage.VERTEX | bufferUsage.COPY_DST });
        device.queue.writeBuffer(this.cornerBuffer, 0, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]));
        this.instanceBuffer = device.createBuffer({ size: this.instances.byteLength, usage: bufferUsage.VERTEX | bufferUsage.COPY_DST });
        this.sampler = device.createSampler({ minFilter: "linear", magFilter: "linear" });
        this.gradientSampler = device.createSampler({ minFilter: "linear", magFilter: "linear" });
        this._emptyTexture = device.createTexture({ size: [1, 1], format: "rgba8unorm", usage: textureUsage.TEXTURE_BINDING | textureUsage.COPY_DST });
        device.queue.writeTexture({ texture: this._emptyTexture }, new Uint8Array([255, 255, 255, 255]), { bytesPerRow: 4 }, [1, 1]);
    }

    /**
     * Record the target presentation size. A no-op while the device isn't ready
     * yet — {@link WebGPUGlyphRenderer#_initialize} sets `_resizePending` in that
     * case so the caller can detect a resize is still owed once it settles.
     *
     * @param {number} width - drawing-buffer width in device pixels
     * @param {number} height - drawing-buffer height in device pixels
     * @returns {void}
     */
    resize(width, height) {
        if (!this.device) return;
        this.width = width;
        this.height = height;
        this._resizePending = false;
    }

    /**
     * Upload a new glyph atlas texture, replacing the current one, and clear the
     * bind-group cache (every cached glyph bind group referenced the old atlas
     * view). A no-op while the device isn't ready, or if `key` already matches the
     * currently-bound atlas.
     *
     * @param {CanvasImageSource} source - the atlas canvas/image to upload
     * @param {string} key - opaque cache key identifying this atlas's content
     * @returns {void}
     */
    setAtlas(source, key) {
        if (!this.device || key === this.atlasKey) return;
        this.atlasTexture?.destroy();
        const textureUsage = globalThis.GPUTextureUsage;
        this.atlasTexture = this.device.createTexture({ size: [source.width, source.height], format: "rgba8unorm", usage: textureUsage.TEXTURE_BINDING | textureUsage.COPY_DST | textureUsage.RENDER_ATTACHMENT });
        this.device.queue.copyExternalImageToTexture({ source }, { texture: this.atlasTexture }, [source.width, source.height]);
        this.atlasKey = key;
        this.atlasView = this.atlasTexture.createView();
        this.bindGroups.clear();
    }

    /**
     * @param {string} key - gradient cache key, see {@link WebGPUGlyphRenderer#setGradient}
     * @returns {boolean} true if a gradient texture is already cached under `key`
     */
    hasGradient(key) { return this.gradientSources.has(key); }

    /**
     * Upload a gradient strip texture, or reuse the already-cached one for `key`.
     * The texture (and its matching view) cache is capped at 8 entries with FIFO
     * eviction; the bind-group cache is only invalidated when an eviction actually
     * happens here, not on every new key — an animated gradient (a new key roughly
     * every 50ms) would otherwise defeat WebGPU bind-group caching for the whole
     * scene on every frame.
     *
     * @param {CanvasImageSource|null} source - a 1D gradient strip (e.g. a 256x1 canvas); ignored if `key` is already cached or the device isn't ready
     * @param {string} key - opaque cache key identifying this gradient's content (and, for animated gradients, its current time step)
     * @returns {void}
     */
    setGradient(source, key) {
        if (!this.device || !source || this.gradientSources.has(key)) return;
        const textureUsage = globalThis.GPUTextureUsage;
        const texture = this.device.createTexture({ size: [source.width, source.height], format: "rgba8unorm", usage: textureUsage.TEXTURE_BINDING | textureUsage.COPY_DST | textureUsage.RENDER_ATTACHMENT });
        this.device.queue.copyExternalImageToTexture({ source }, { texture }, [source.width, source.height]);
        this.gradientSources.set(key, texture);
        this.gradientViews.set(key, texture.createView());
        if (this.gradientSources.size > 8) {
            const oldest = this.gradientSources.keys().next().value;
            this.gradientSources.get(oldest)?.destroy();
            this.gradientSources.delete(oldest);
            // gradientViews shares gradientTextures/gradientSources' keys but was never
            // trimmed alongside it — left to grow forever, and any cached bind group
            // that still names the evicted key would keep pointing at a view of an
            // already-destroyed texture. Only clear bindGroups here, on an actual
            // eviction, rather than on every new gradient key: an animated gradient
            // (a new key roughly every 50ms) would otherwise defeat bind-group caching
            // for the entire scene on every single frame.
            this.gradientViews.delete(oldest);
            this.bindGroups.clear();
        }
    }

    /**
     * Begin a frame: reset the glyph instance count and uniform-slot pool index,
     * open a command encoder and render pass, and either clear the canvas to
     * `clearColor` or preserve its current contents (for the trail-persistence
     * effect). A no-op while the device isn't ready.
     *
     * @param {number[]} clearColor - `[r, g, b, a]` in 0-1, used only when `preserve` is false
     * @param {boolean} [preserve=false] - skip the clear, leaving prior frame content (`loadOp: "load"` instead of `"clear"`)
     * @returns {void}
     */
    begin(clearColor, preserve = false) {
        if (!this.device) return;
        this.count = 0;
        this._uniformSlotIndex = 0;
        this.encoder = this.device.createCommandEncoder();
        this.pass = this.encoder.beginRenderPass({ colorAttachments: [{ view: this.context.getCurrentTexture().createView(), clearValue: { r: clearColor[0], g: clearColor[1], b: clearColor[2], a: clearColor[3] }, loadOp: preserve ? "load" : "clear", storeOp: "store" }] });
    }

    /**
     * Returns a distinct `{ buffer }` for each draw call within one frame (index
     * reset by {@link WebGPUGlyphRenderer#begin}/{@link WebGPUGlyphRenderer#_beginLoadedPass}),
     * growing the pool lazily and reusing it across frames. Every draw recorded
     * before `queue.submit()` must read its *own* uniform buffer —
     * `writeBuffer()` calls made before `submit()` all land before any of that
     * submission's draws execute, so draws that shared one buffer would all read
     * whichever draw's uniforms were written *last*, not their own (this is how the
     * trail/backdrop "surface" quads used to render solid white: `flush()`'s own,
     * unrelated glyph-pipeline uniform write of `[1,1,1,1]` always happened last).
     *
     * @private
     * @returns {{buffer: GPUBuffer}} the next pooled uniform slot for this frame
     */
    _acquireUniformSlot() {
        let slot = this._uniformSlots[this._uniformSlotIndex];
        if (!slot) {
            const bufferUsage = globalThis.GPUBufferUsage;
            slot = { buffer: this.device.createBuffer({ size: 48, usage: bufferUsage.UNIFORM | bufferUsage.COPY_DST }) };
            this._uniformSlots[this._uniformSlotIndex] = slot;
        }
        this._uniformSlotIndex++;
        return slot;
    }

    /**
     * Write one draw call's uniform values (viewport, color, gradient flag) into a
     * pooled slot's buffer. WGSL struct layout: `viewport` (vec2f, offset 0) is
     * padded to 16 bytes so `color` (vec4f) can start at its required 16-byte
     * alignment (offset 4 in float units), and the struct itself rounds up to a
     * 16-byte multiple (48 bytes / 12 floats) to hold trailing `useGradient` (f32,
     * offset 8).
     *
     * @private
     * @param {{buffer: GPUBuffer}} slot - target slot, see {@link WebGPUGlyphRenderer#_acquireUniformSlot}
     * @param {number[]} color - `[r, g, b, a]` in 0-1
     * @param {boolean} [useGradient=false] - whether the shader should sample the bound gradient texture instead of using `color` directly
     * @returns {void}
     */
    _uniforms(slot, color, useGradient = false) {
        // WGSL struct layout: viewport (vec2f, offset 0) is padded to 16 bytes so
        // color (vec4f) can start at its required 16-byte alignment (offset 4 in
        // float units), and the struct itself rounds up to a 16-byte multiple (48
        // bytes / 12 floats) to hold trailing useGradient (f32, offset 8).
        const values = this.uniformValues;
        values[0] = this.width || 1; values[1] = this.height || 1;
        values[4] = color[0]; values[5] = color[1]; values[6] = color[2]; values[7] = color[3];
        values[8] = useGradient ? 1 : 0;
        this.device.queue.writeBuffer(slot.buffer, 0, values);
    }

    /**
     * Write `slot`'s uniforms, then return a bind group referencing it — cached
     * per (uniform-slot ordinal position, pipeline, gradient key) so a repeat draw
     * shape within a frame doesn't re-create a `GPUBindGroup` every time.
     *
     * @private
     * @param {{buffer: GPUBuffer}} slot - target slot, see {@link WebGPUGlyphRenderer#_acquireUniformSlot}
     * @param {GPURenderPipeline} pipeline - `this.glyphPipeline` or `this.surfacePipeline`; determines which bind group layout/entries are built
     * @param {number[]} color - `[r, g, b, a]` in 0-1
     * @param {boolean} [useGradient=false] - whether the shader should sample the bound gradient texture instead of using `color` directly
     * @returns {GPUBindGroup} the bind group for this draw
     */
    _bindGroup(slot, pipeline, color, useGradient = false) {
        this._uniforms(slot, color, useGradient);
        const cacheKey = `${this._uniformSlotIndex}:${pipeline === this.glyphPipeline ? `glyph:${this._gradientKey || "none"}` : "surface"}`;
        const cached = this.bindGroups.get(cacheKey);
        if (cached) return cached;
        const entries = [{ binding: 0, resource: { buffer: slot.buffer } }];
        if (pipeline === this.glyphPipeline) entries.push(
            { binding: 1, resource: this.atlasView || this._emptyTexture.createView() },
            { binding: 2, resource: this.sampler },
            { binding: 3, resource: this.gradientViews.get(this._gradientKey) || this._emptyTexture.createView() },
            { binding: 4, resource: this.gradientSampler },
        );
        const bindGroup = this.device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries });
        this.bindGroups.set(cacheKey, bindGroup);
        return bindGroup;
    }

    /**
     * Draw one full-viewport flat or gradient-filled quad — used for the trail
     * overlay and the backdrop layer. If no pass is already open (called outside
     * a `begin()`/`flush()` bracket), opens a self-contained load-preserving pass
     * and submits it immediately afterward; otherwise draws into the currently
     * open pass, leaving submission to the caller.
     *
     * @param {number[]} color - `[r, g, b, a]` in 0-1
     * @param {{textureKey: string, type?: "linear"|"radial", angle?: number}|null} [gradient] - active gradient, or null for a flat fill
     * @returns {void}
     */
    surface(color, gradient = null) {
        if (!this.device) return;
        const standalone = !this.pass;
        if (standalone) this._beginLoadedPass();
        this._gradientKey = gradient?.textureKey || "";
        const slot = this._acquireUniformSlot();
        this.pass.setPipeline(this.surfacePipeline);
        this.pass.setBindGroup(0, this._bindGroup(slot, this.surfacePipeline, color, !!this._gradientKey));
        this.pass.setVertexBuffer(0, this.cornerBuffer);
        this.pass.draw(4);
        if (standalone) {
            this.pass.end();
            this.device.queue.submit([this.encoder.finish()]);
            this.pass = null;
        }
    }

    /**
     * Open a render pass that preserves existing canvas content (`loadOp: "load"`)
     * instead of clearing it — used by {@link WebGPUGlyphRenderer#surface} when
     * called outside a `begin()`/`flush()` bracket.
     *
     * @private
     * @returns {void}
     */
    _beginLoadedPass() {
        this._uniformSlotIndex = 0;
        this.encoder = this.device.createCommandEncoder();
        this.pass = this.encoder.beginRenderPass({ colorAttachments: [{ view: this.context.getCurrentTexture().createView(), loadOp: "load", storeOp: "store" }] });
    }

    /**
     * Append one glyph instance to the pending batch, growing the backing typed
     * array and re-creating the GPU instance buffer (doubling capacity) if full.
     * Instances accumulate here across many calls within a frame and are uploaded
     * together by {@link WebGPUGlyphRenderer#flush}.
     *
     * @param {number} x - destination pixel x (top-left, atlas padding already subtracted by the caller)
     * @param {number} y - destination pixel y (top-left, atlas padding already subtracted by the caller)
     * @param {number} width - destination tile width in pixels
     * @param {number} height - destination tile height in pixels
     * @param {Float32Array} uv - flat atlas UV rect array, 4 floats per tile (`[u0, v0, u1, v1, ...]`)
     * @param {number} uvOffset - index into `uv` where this glyph's 4-float UV rect starts
     * @param {number[]} color - `[r, g, b, a]` in 0-1
     * @param {number} opacity - multiplied into the color's alpha channel
     * @returns {void}
     */
    push(x, y, width, height, uv, uvOffset, color, opacity) {
        if (this.count >= this.capacity) {
            this.capacity *= 2;
            this.instances = new Float32Array(this.capacity * this.stride);
            this.instanceBuffer.destroy();
            const bufferUsage = globalThis.GPUBufferUsage;
            this.instanceBuffer = this.device.createBuffer({ size: this.instances.byteLength, usage: bufferUsage.VERTEX | bufferUsage.COPY_DST });
        }
        const offset = this.count++ * this.stride;
        const data = this.instances;
        data[offset] = x; data[offset + 1] = y; data[offset + 2] = width; data[offset + 3] = height;
        data[offset + 4] = uv[uvOffset]; data[offset + 5] = uv[uvOffset + 1]; data[offset + 6] = uv[uvOffset + 2]; data[offset + 7] = uv[uvOffset + 3];
        data[offset + 8] = color[0]; data[offset + 9] = color[1]; data[offset + 10] = color[2]; data[offset + 11] = color[3] * opacity;
    }

    /**
     * Upload the accumulated glyph instance batch (if any and if an atlas is
     * bound), draw it, then end and submit the render pass opened by
     * {@link WebGPUGlyphRenderer#begin}. The `color` uniform passed to the glyph
     * pipeline (`[1,1,1,1]`) is an inert placeholder — `glyphFragment` reads
     * per-instance color from the vertex buffer, not `uniforms.color`.
     *
     * @param {number} width - viewport width in device pixels, stored for the next frame's uniform writes
     * @param {number} height - viewport height in device pixels, stored for the next frame's uniform writes
     * @param {{textureKey: string, type?: "linear"|"radial", angle?: number}|null} [gradient] - active gradient applied uniformly to every glyph in the batch, or null
     * @returns {void}
     */
    flush(width, height, gradient = null) {
        if (!this.device || !this.pass) return;
        this.width = width; this.height = height;
        if (this.count && this.atlasTexture) {
            this.device.queue.writeBuffer(this.instanceBuffer, 0, this.instances.subarray(0, this.count * this.stride));
            this._gradientKey = gradient?.textureKey || "";
            const slot = this._acquireUniformSlot();
            this.pass.setPipeline(this.glyphPipeline);
            this.pass.setBindGroup(0, this._bindGroup(slot, this.glyphPipeline, [1, 1, 1, 1], !!this._gradientKey));
            this.pass.setVertexBuffer(0, this.cornerBuffer);
            this.pass.setVertexBuffer(1, this.instanceBuffer);
            this.pass.draw(4, this.count);
        }
        this.pass.end();
        this.device.queue.submit([this.encoder.finish()]);
        this.pass = null;
    }

    /**
     * @returns {{vendor: string, renderer: string}} best-effort adapter description from `GPUAdapter.info` (falls back to placeholder strings if unavailable — `info` is not supported by every browser)
     */
    getAdapterInfo() {
        return { vendor: "WebGPU", renderer: this.adapter?.info?.description || this.adapter?.info?.device || "available" };
    }

    /**
     * Release every GPU resource this renderer owns (atlas texture, gradient
     * textures, pooled uniform buffers, instance/corner/fallback buffers/textures)
     * and the device itself. Safe to call even if `_initialize()` never completed
     * (e.g. adapter acquisition failed) — every field it touches is initialized in
     * the constructor.
     *
     * @returns {void}
     */
    destroy() {
        if (this._destroyed && this._deviceDestroyed) return;
        this._destroyed = true;
        this.atlasTexture?.destroy();
        this.gradientSources.forEach((texture) => texture.destroy());
        this.gradientSources.clear();
        this.gradientViews.clear();
        this.bindGroups.clear();
        this._uniformSlots.forEach((slot) => slot.buffer?.destroy?.());
        this._uniformSlots = [];
        [this.cornerBuffer, this.instanceBuffer, this._emptyTexture].forEach((resource) => resource?.destroy?.());
        if (this.pass) this.pass.end();
        this.pass = null;
        this.context?.unconfigure?.();
        this._destroyDevice();
    }
}

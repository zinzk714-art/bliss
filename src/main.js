"use strict";

(() => {
  const canvas = document.getElementById("landscape");
  const gl = canvas.getContext("webgl", {
    alpha: false, antialias: false, depth: false, stencil: false,
    preserveDrawingBuffer: false, powerPreference: "low-power",
  });
  if (!gl) return;

  const settings = {
    targetFps: 30,
    pixelBudget: 720000,
    imageAspect: 860 / 484,
    minimumScale: 0.5,
  };
  const textures = [
    ["landscapePhoto", "assets/photo.jpg"],
    ["clearSky", "assets/sky.jpg"],
    ["skyMask", "assets/mask.png"],
    ["cloudTexture", "assets/clouds.png"],
    ["noiseTexture", "assets/noise.png"],
  ];

  function compileShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(message);
    }
    return shader;
  }

  function createProgram() {
    const vertex = compileShader(gl.VERTEX_SHADER, vertexShader);
    const fragment = compileShader(gl.FRAGMENT_SHADER, fragmentShader);
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const message = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error(message);
    }
    return program;
  }

  let program;
  try {
    program = createProgram();
    gl.useProgram(program);
  } catch (error) {
    console.error("BLISS: shader initialization failed.", error);
    return;
  }

  // One oversized triangle covers the viewport without a diagonal seam.
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const uniforms = Object.fromEntries([
    "resolution", "imageCover", "elapsedTime", "daylight", "twilight", "dawn", "storm", "flash", "wind",
  ].map(name => [name, gl.getUniformLocation(program, name)]));

  async function loadTexture([name, url], unit) {
    const image = new Image();
    const loaded = new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error(`Could not load ${name}`));
    });
    image.src = url;
    await loaded;
    gl.activeTexture(gl.TEXTURE0 + unit);
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const wrap = name === "noiseTexture" ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.uniform1i(gl.getUniformLocation(program, name), unit);
  }

  const clock = createClock();
  let running = true;
  let frameId = 0;
  let scale = 1;
  let elapsed = 0;
  let previousFrame = 0;
  let previousDraw = 0;
  let sampleCount = 0;
  let sampleTotal = 0;
  let nextDraw = 0;
  const frameInterval = 1000 / settings.targetFps;

  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    const density = Math.min(1, Math.sqrt(settings.pixelBudget / (width * height))) * scale;
    const renderWidth = Math.max(1, Math.round(width * density));
    const renderHeight = Math.max(1, Math.round(height * density));
    if (canvas.width !== renderWidth) canvas.width = renderWidth;
    if (canvas.height !== renderHeight) canvas.height = renderHeight;
    gl.viewport(0, 0, renderWidth, renderHeight);
  }

  function adaptResolution(now) {
    if (!previousDraw) return;
    sampleTotal += Math.min(now - previousDraw, 150);
    if (++sampleCount < 75) return;
    const average = sampleTotal / sampleCount;
    const oldScale = scale;
    if (average > 48) scale = Math.max(settings.minimumScale, scale - 0.12);
    else if (average < 35) scale = Math.min(1, scale + 0.06);
    if (oldScale !== scale) resize();
    sampleCount = sampleTotal = 0;
  }

  function render(now) {
    if (!running) return;
    frameId = requestAnimationFrame(render);
    if (document.hidden) {
      previousFrame = previousDraw = nextDraw = 0;
      return;
    }

    const dt = previousFrame ? Math.min((now - previousFrame) / 1000, 0.1) : 0;
    previousFrame = now;
    elapsed += dt;
    const hour = clock.hour(dt);
    if (now + 0.5 < nextDraw) return;
    // Keep the frame deadline aligned even on 60/75 Hz displays.
    nextDraw = nextDraw ? Math.max(nextDraw + frameInterval, now) : now + frameInterval;
    adaptResolution(now);
    previousDraw = now;

    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    const cover = aspect > settings.imageAspect
      ? [1, settings.imageAspect / aspect] : [aspect / settings.imageAspect, 1];
    const lighting = sunlightAt(hour);
    const weather = weatherAt(elapsed);
    gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
    gl.uniform2f(uniforms.imageCover, ...cover);
    gl.uniform1f(uniforms.elapsedTime, elapsed % 12000);
    for (const [name, value] of Object.entries({ ...lighting, ...weather })) {
      gl.uniform1f(uniforms[name], value);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.classList.add("ready");
  }

  addEventListener("wheel", clock.scroll, { passive: false });
  addEventListener("resize", resize, { passive: true });
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    running = false;
    cancelAnimationFrame(frameId);
    canvas.classList.remove("ready");
  });
  canvas.addEventListener("webglcontextrestored", () => location.reload());

  Promise.all(textures.map(loadTexture)).then(() => {
    if (!running) return;
    resize();
    frameId = requestAnimationFrame(render);
  }).catch(error => {
    running = false;
    canvas.classList.remove("ready");
    console.error("BLISS: texture initialization failed.", error);
  });
})();

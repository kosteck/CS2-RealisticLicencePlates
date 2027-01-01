// Shows a vehicle with its textures and plates: straight from the front and the rear, or turned freely (research R6).
// The graphics card decodes the BC7 tiles of the game. Metres; x to the right of the vehicle, y up, z to the front, so seen from the
// front the vehicle's right is at the left.

import { BORDER } from '../vehicle-models/vehicle-texture.js';

const BC7 = 0x8E8C;                  // COMPRESSED_RGBA_BPTC_UNORM_EXT
const GREY = [0.75, 0.75, 0.75], WARNING = [0xF0, 0x7D, 0x1A].map(value => value / 255);
const BACKGROUND = [0x7A, 0x82, 0x88].map(value => value / 255);
const IN_FRONT = 0.006;              // m; the mod draws plates this far in front of their place
const NEAR = 0.05, FAR = 200;
const FOCUS = 2.4;                   // of the free view without zoom: 1 / tan of half the angle
const FRAME = 0.025;                 // m; width of the frame around a plate with a warning
const STILL = 4;                     // px; a pointer that moves less was a click

const HEAD = '#version 300 es\nprecision highp float;\n';
const JOIN = [`void main() { gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4.0 - 1.0, 0, 1); }`,
  `uniform sampler2D tile; uniform ivec2 origin; out vec4 colour;
   void main() { colour = vec4(texelFetch(tile, ivec2(gl_FragCoord.xy) - origin + ${BORDER}, 0).rgb, 1); }`];
const BODY = [`layout(location = 0) in vec3 point; layout(location = 1) in vec2 uv; uniform mat4 view; out vec2 at; out vec3 place;
   void main() { at = uv; place = point; gl_Position = view * vec4(point, 1); }`,
  `in vec2 at; in vec3 place; uniform sampler2D picture; uniform bool textured; uniform vec3 plain; uniform float light; uniform vec3 back; out vec4 colour;
   void main() {
     vec3 normal = normalize(cross(dFdx(place), dFdy(place)));
     float shade = mix(1.0, 0.45 + 0.55 * abs(dot(normal, back)), light);
     vec4 own = textured ? texture(picture, at) : vec4(plain, 1);
     if (own.a < 0.5) discard;
     colour = vec4(own.rgb * shade, 1);
   }`];

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const radians = degrees => degrees * Math.PI / 180;

/** Corners of a plate as seen by who looks at it: top left, bottom left, top right, bottom right. width, height in metres. */
export function plateCorners({ side, x, y, z, tilt, turn = 0 }, width, height) {
  const out = side === 'front' ? 1 : -1;
  const [st, ct, sr, cr] = [Math.sin(radians(tilt)), Math.cos(radians(tilt)), Math.sin(radians(turn)), Math.cos(radians(turn))];
  const ahead = [sr, 0, out * cr];
  const normal = [ct * ahead[0], st, ct * ahead[2]];
  const up = [-st * ahead[0], ct, -st * ahead[2]];
  const right = [normal[1] * up[2] - normal[2] * up[1], normal[2] * up[0] - normal[0] * up[2], normal[0] * up[1] - normal[1] * up[0]];
  return [[-1, 1], [-1, -1], [1, 1], [1, -1]].map(([h, v]) => [x, y, z].map((middle, i) => middle + normal[i] * IN_FRONT + right[i] * h * width / 2 + up[i] * v * height / 2));
}

/** Where a plate looks to, any length. The axes of the game are left-handed, so right comes before down. */
export function normalOf([topLeft, bottomLeft, topRight]) {
  const [a, b] = [topRight, bottomLeft].map(corner => corner.map((value, i) => value - topLeft[i]));
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export class VehicleView3D {
  #model = null;                     // { parts, textures, least, most }
  #plates = new Map();               // by side: { vao, buffer, texture }
  #turn = 0.6; #lift = 0.2;          // free view, radians
  #zoom = 1; #shift = [0, 0];        // of the straight views in metres, for both
  #aside = [0, 0, 0];                // of the free view: from the middle of the vehicle to what the view turns around, metres
  isFree = false;

  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{ onRestored: () => void, onDrawn: () => void, onClick: (ray: { origin: number[], direction: number[], side: string|null }) => void, onAim: (ray: object|null) => void }} on
   *   onRestored: the graphics card lost everything, show the vehicle again; onDrawn: something may lie elsewhere now; onAim: the mouse points there without a button, or no more
   */
  constructor(canvas, { onRestored, onDrawn, onClick, onAim }) {
    this.canvas = canvas;
    this.onClick = onClick;
    this.onAim = onAim;
    this.onDrawn = onDrawn;
    this.gl = canvas.getContext('webgl2', { antialias: true });
    this.hasTextures = !!this.gl?.getExtension('EXT_texture_compression_bptc');
    if (!this.gl) return;
    this.#prepare();
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); this.#model = null; this.#plates.clear(); });
    canvas.addEventListener('webglcontextrestored', () => { this.hasTextures = !!this.gl.getExtension('EXT_texture_compression_bptc'); this.#prepare(); onRestored(); });
    new ResizeObserver(() => this.draw()).observe(canvas);
    this.#listen();
  }

  #prepare() {
    this.join = this.#program(JOIN);
    this.body = this.#program(BODY);
  }

  #program(sources) {
    const { gl } = this;
    const program = gl.createProgram();
    [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].forEach((type, i) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, HEAD + sources[i]);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    });
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(program));
    return { program, at: name => gl.getUniformLocation(program, name) };
  }

  /** @param {object|null} model  from vehicle-worker.js */
  show(model) {
    const { gl } = this;
    if (!gl) return;
    this.#forget();
    if (model) {
      const textures = new Map(this.hasTextures ? [...model.textures].map(([name, texture]) => [name, this.#joinTiles(texture)]) : []);
      const parts = model.parts.map(({ points, triangles, uv, surface }) => ({ ...this.#mesh(points, uv, triangles), count: triangles.length, texture: textures.get(surface) ?? null }));
      this.#model = { parts, textures, least: model.least, most: model.most };
      this.#center();
    }
    this.draw();
  }

  #forget() {
    const { gl } = this;
    for (const side of [...this.#plates.keys()]) this.setPlate(side, null);
    if (!this.#model) return;
    for (const { vao, buffers } of this.#model.parts) { gl.deleteVertexArray(vao); buffers.forEach(buffer => gl.deleteBuffer(buffer)); }
    for (const texture of this.#model.textures.values()) gl.deleteTexture(texture);
    this.#model = null;
  }

  #mesh(points, uv, triangles) {
    const { gl } = this;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buffers = [[points, 3], [uv, 2]].flatMap(([data, size], i) => {
      if (!data) return [];
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, 0, 0);
      return [buffer];
    });
    if (triangles) {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triangles, gl.STATIC_DRAW);
      buffers.push(buffer);
    }
    gl.bindVertexArray(null);
    return { vao, buffers };
  }

  /** One texture from its tiles, without their borders. */
  #joinTiles({ width, height, tile, side, columns, blocks }) {
    const { gl, join } = this;
    const [whole, one, frame] = [gl.createTexture(), gl.createTexture(), gl.createFramebuffer()];
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, whole);
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(width, height))) + 1, gl.RGBA8, width, height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, whole, 0);
    gl.useProgram(join.program);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindVertexArray(null);
    gl.bindTexture(gl.TEXTURE_2D, one);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    blocks.forEach((block, i) => {
      const [left, top] = [i % columns * tile, Math.floor(i / columns) * tile];
      gl.compressedTexImage2D(gl.TEXTURE_2D, 0, BC7, side, side, 0, block);
      gl.viewport(left, top, tile, tile);
      gl.uniform2i(join.at('origin'), left, top);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(frame);
    gl.deleteTexture(one);
    this.#finishTexture(whole);
    return whole;
  }

  #finishTexture(texture) {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const sharper = gl.getExtension('EXT_texture_filter_anisotropic');
    if (sharper) gl.texParameteri(gl.TEXTURE_2D, sharper.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  }

  /** @param {{ place: object, picture: HTMLCanvasElement, width: number, height: number, isWarned?: boolean } | null} plate  width and height in metres */
  setPlate(side, plate) {
    const { gl } = this;
    if (!gl) return;
    const old = this.#plates.get(side);
    if (old) {
      gl.deleteVertexArray(old.vao);
      old.buffers.forEach(buffer => gl.deleteBuffer(buffer));
      gl.deleteTexture(old.texture);
      this.#plates.delete(side);
    }
    if (!plate) return;
    const corners = plateCorners(plate.place, plate.width, plate.height);
    const mesh = this.#mesh(new Float32Array(corners.flat()), new Float32Array([0, 0, 0, 1, 1, 0, 1, 1]), null);
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, plate.picture);
    this.#finishTexture(texture);
    for (const direction of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, direction, gl.CLAMP_TO_EDGE);
    const frame = plate.isWarned ? this.#frameOf(corners) : null;
    this.#plates.set(side, { ...mesh, buffers: [...mesh.buffers, ...frame?.buffers ?? []], frame, normal: normalOf(corners), place: corners[0], corners, texture });
  }

  /** A frame around a plate with a warning; it is seen even where the body covers the plate. */
  #frameOf([topLeft, bottomLeft, topRight, bottomRight]) {
    const inner = [topLeft, topRight, bottomRight, bottomLeft];
    const along = (from, to) => { const way = to.map((value, i) => value - from[i]); return way.map(value => value / Math.hypot(...way) * FRAME); };
    const [right, up] = [along(topLeft, topRight), along(bottomLeft, topLeft)];
    const outer = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([h, v], k) => inner[k].map((value, i) => value + right[i] * h + up[i] * v));
    const ring = [0, 1, 2, 3, 0].flatMap(i => [...outer[i], ...inner[i]]);
    return this.#mesh(new Float32Array(ring), new Float32Array(ring.length / 3 * 2), null);
  }

  /** Where points of the vehicle are on the canvas, in pixels of the page; side: which of the straight views, null in the free one. */
  project(points, side) {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    const part = this.isFree ? width : width / 2;
    const { matrix } = this.isFree ? this.#freeCamera(width / height) : this.#straightCamera(side, part, height);
    return points.map(([x, y, z]) => {
      const [across, up, , w] = [0, 1, 2, 3].map(row => matrix[row] * x + matrix[row + 4] * y + matrix[row + 8] * z + matrix[row + 12]);
      return [(across / w + 1) / 2 * part + (!this.isFree && side === 'rear' ? part : 0), (1 - up / w) / 2 * height];
    });
  }

  /** Where a plate is on the canvas, in pixels of the page; null if it is not to be seen from here. */
  boxOf(side) {
    const plate = this.#plates.get(side);
    if (!plate || !this.#model) return null;
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (this.isFree && dot(plate.normal, this.#freeCamera(width / height).eye.map((value, i) => value - plate.place[i])) <= 0) return null;
    const points = this.project(plate.corners, side);
    const [across, down] = [0, 1].map(i => points.map(point => point[i]));
    const box = { left: Math.min(...across), right: Math.max(...across), top: Math.min(...down), bottom: Math.max(...down) };
    const [least, most] = this.isFree ? [0, width] : side === 'front' ? [0, width / 2] : [width / 2, width];
    return box.right < least || box.left > most || box.bottom < 0 || box.top > height ? null : { ...box, least, most };
  }

  /** The way of sight through a point of the window. */
  #rayAt(clientX, clientY) {
    const { left, top, width, height } = this.canvas.getBoundingClientRect();
    const [x, y] = [clientX - left, clientY - top];
    if (this.isFree) {
      const { right, up, back, eye, focus } = this.#freeCamera(width / height);
      const [across, upwards] = [(x / width * 2 - 1) * width / height / focus, (1 - y / height * 2) / focus];
      return { origin: eye, direction: back.map((value, i) => right[i] * across + up[i] * upwards - value), side: null };
    }
    const side = x < width / 2 ? 'front' : 'rear';
    const { right, back, middle, perPixel } = this.#straightCamera(side, width / 2, height);
    const across = this.#shift[0] + (x % (width / 2) - width / 4) * perPixel;
    const origin = middle.map((value, i) => value + right[i] * across + back[i] * FAR / 2);
    origin[1] += this.#shift[1] - (y - height / 2) * perPixel;
    return { origin, direction: back.map(value => -value), side };
  }

  setFree(isFree) {
    this.isFree = isFree;
    this.#center();
    this.draw();
  }

  #center() {
    this.#zoom = 1;
    this.#shift = [0, 0];
    this.#aside = [0, 0, 0];
  }

  draw() {
    const { gl, canvas } = this;
    if (!gl || gl.isContextLost()) return;
    const [width, height] = [canvas.clientWidth, canvas.clientHeight].map(size => Math.round(size * devicePixelRatio));
    if (!width || !height) return;     // the part is hidden
    this.#drawAll(width, height);
    this.onDrawn();
  }

  #drawAll(width, height) {
    const { gl, canvas } = this;
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    gl.disable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, width, height);
    gl.clearColor(...BACKGROUND, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!this.#model) return;
    gl.enable(gl.DEPTH_TEST);
    if (this.isFree) {
      this.#drawScene(this.#freeCamera(width / height));
      return;
    }
    const half = Math.floor(width / 2);
    gl.enable(gl.SCISSOR_TEST);
    ['front', 'rear'].forEach((side, i) => {
      gl.viewport(i * half, 0, half, height);
      gl.scissor(i * half, 0, half, height);
      this.#drawScene(this.#straightCamera(side, half, height));
    });
    gl.disable(gl.SCISSOR_TEST);
  }

  /** Same scale in both directions, no perspective: a plate has the size it has in the game's metres. */
  #straightCamera(side, width, height) {
    const { least, most } = this.#model;
    const size = most.map((value, i) => value - least[i]);
    const perPixel = Math.max(size[0] * 1.12 / width, size[1] * 1.12 / height) / this.#zoom;
    const out = side === 'front' ? 1 : -1;
    const [right, up, back] = [[-out, 0, 0], [0, 1, 0], [0, 0, out]];
    const middle = most.map((value, i) => (value + least[i]) / 2);
    const [sx, sy, sz] = [2 / (width * perPixel), 2 / (height * perPixel), -2 / (size[2] + 2)];
    const matrix = [0, 1, 2].flatMap(i => [sx * right[i], sy * up[i], sz * back[i], 0]);
    matrix.push(-sx * (dot(right, middle) + this.#shift[0]), -sy * (dot(up, middle) + this.#shift[1]), -sz * dot(back, middle), 1);
    return { matrix, right, back, middle, perPixel };
  }

  #freeCamera(aspect) {
    const { least, most } = this.#model;
    const middle = most.map((value, i) => (value + least[i]) / 2 + this.#aside[i]);
    const distance = Math.hypot(...most.map((value, i) => value - least[i])) * 1.15 / Math.min(1, aspect);
    const focus = FOCUS * this.#zoom;  // zooming narrows the view; coming closer would end inside the vehicle
    const [st, ct, sl, cl] = [Math.sin(this.#turn), Math.cos(this.#turn), Math.sin(this.#lift), Math.cos(this.#lift)];
    const [right, up, back] = [[-ct, 0, st], [-st * sl, cl, -ct * sl], [st * cl, sl, ct * cl]];
    const eye = middle.map((value, i) => value + back[i] * distance);
    const [a, b] = [(FAR + NEAR) / (NEAR - FAR), 2 * FAR * NEAR / (NEAR - FAR)];
    const matrix = [0, 1, 2].flatMap(i => [focus / aspect * right[i], focus * up[i], a * back[i], -back[i]]);
    matrix.push(-focus / aspect * dot(right, eye), -focus * dot(up, eye), -a * dot(back, eye) + b, dot(back, eye));
    return { matrix, right, up, back, eye, focus, distance };
  }

  #drawScene({ matrix, back, eye }) {
    const { gl, body } = this;
    gl.useProgram(body.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(body.at('picture'), 0);
    gl.uniformMatrix4fv(body.at('view'), false, matrix);
    gl.uniform3fv(body.at('back'), back);
    gl.uniform1f(body.at('light'), 1);
    gl.uniform3fv(body.at('plain'), GREY);
    for (const { vao, count, texture } of this.#model.parts) {
      gl.bindVertexArray(vao);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(body.at('textured'), texture ? 1 : 0);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
    }
    gl.uniform1f(body.at('light'), 0);
    gl.uniform1i(body.at('textured'), 1);
    gl.enable(gl.CULL_FACE);           // from behind a plate is not to be seen, as in the game
    for (const { vao, texture } of this.#plates.values()) {
      gl.bindVertexArray(vao);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST);
    gl.uniform1i(body.at('textured'), 0);
    gl.uniform3fv(body.at('plain'), WARNING);
    for (const { frame, normal, place } of this.#plates.values()) {
      if (!frame || dot(normal, eye ? eye.map((value, i) => value - place[i]) : back) <= 0) continue;
      gl.bindVertexArray(frame.vao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 10);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
  }

  // Turning, moving and zooming

  /** @param {boolean} [isShift]  move the vehicle in the free view too, instead of turning it */
  #move(right, down, isShift = false) {
    if (!this.#model) return;
    const { least, most } = this.#model;
    if (this.isFree && isShift) {
      const { clientWidth: width, clientHeight: height } = this.canvas;
      const camera = this.#freeCamera(width / height);
      const perPixel = 2 * camera.distance / camera.focus / height;
      this.#aside = this.#aside.map((value, i) => {
        const size = (most[i] - least[i]) / 2;
        return Math.max(-size, Math.min(size, value + (camera.up[i] * down - camera.right[i] * right) * perPixel));
      });
    } else if (this.isFree) {
      this.#turn -= right * 0.008;
      this.#lift = Math.max(-0.3, Math.min(1.5, this.#lift + down * 0.008));
    } else {
      const { perPixel } = this.#straightCamera('front', this.canvas.clientWidth / 2, this.canvas.clientHeight);
      const size = most.map((value, i) => (value - least[i]) / 2);
      this.#shift = [this.#shift[0] - right * perPixel, this.#shift[1] + down * perPixel].map((value, i) => Math.max(-size[i], Math.min(size[i], value)));
    }
    this.draw();
  }

  zoomBy(factor) {
    this.#zoom = Math.max(0.5, Math.min(12, this.#zoom * factor));
    this.draw();
  }

  #listen() {
    const { canvas } = this;
    let pressed = null;                // { x, y, isMoving, isShift } while a button is down
    let aimed = null;                  // the last event, until the next frame
    const aim = event => {
      if (!aimed) requestAnimationFrame(() => { const last = aimed; aimed = null; this.onAim(last.isOut || !this.#model ? null : this.#rayAt(last.x, last.y)); });
      aimed = event;
    };
    canvas.addEventListener('pointerdown', event => { canvas.setPointerCapture(event.pointerId); if (event.button === 0 || event.button === 2) pressed = { x: event.clientX, y: event.clientY, isMoving: event.button === 2, isShift: event.button === 2 || event.shiftKey }; });
    canvas.addEventListener('contextmenu', event => event.preventDefault());
    canvas.addEventListener('pointermove', event => {
      if (event.buttons === 0 && event.pointerType !== 'touch') aim({ x: event.clientX, y: event.clientY });
      if (!pressed || !(event.buttons & 3)) return;
      if (!pressed.isMoving && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < STILL) return;
      pressed.isMoving = true;
      aim({ isOut: true });
      this.#move(event.movementX, event.movementY, pressed.isShift);
    });
    canvas.addEventListener('pointerup', event => {
      if (pressed && !pressed.isMoving && this.#model) this.onClick(this.#rayAt(event.clientX, event.clientY));
      pressed = null;
    });
    canvas.addEventListener('pointercancel', () => { pressed = null; });
    canvas.addEventListener('pointerleave', () => aim({ isOut: true }));
    canvas.addEventListener('wheel', event => { event.preventDefault(); this.zoomBy(Math.exp(-event.deltaY * 0.001)); aim({ x: event.clientX, y: event.clientY }); }, { passive: false });
    canvas.addEventListener('keydown', event => {
      const act = { ArrowLeft: () => this.#move(-20, 0, event.shiftKey), ArrowRight: () => this.#move(20, 0, event.shiftKey), ArrowUp: () => this.#move(0, -20, event.shiftKey), ArrowDown: () => this.#move(0, 20, event.shiftKey),
        '+': () => this.zoomBy(1.2), '=': () => this.zoomBy(1.2), '-': () => this.zoomBy(1 / 1.2) }[event.key];
      if (!act || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      act();
    });
  }
}

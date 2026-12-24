import { brighter, lookOf, type Film } from '@/lib/film';

// The live picture on the camera's screen, drawn through the same colour table as the print.

const VERTEX = `#version 300 es
in vec2 at; out vec2 uv;
void main(){ uv = at * .5 + .5; gl_Position = vec4(at, 0., 1.); }`;
const FRAGMENT = `#version 300 es
precision highp float; precision mediump sampler3D;
in vec2 uv; out vec4 color;
uniform sampler2D frame; uniform sampler3D look;
uniform vec2 crop; uniform float mirror, light, grain, shade, time, size;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main(){
  vec2 p = (uv - .5) * crop * vec2(mirror, 1.) + .5;
  vec3 c = texture(frame, p).rgb;
  c = min(c * light / (1. + max(light - 1., 0.) * c), 1.);
  c = texture(look, c * (size - 1.) / size + .5 / size).rgb;
  c *= 1. - shade * smoothstep(.35, .75, length(uv - .5));
  c += (hash(floor(gl_FragCoord.xy / 1.6) + fract(time) * 61.) - .5) * grain * 1.6;
  color = vec4(c, 1.);
}`;

export type Framing = { aspect: number; zoom: number; mirror: boolean; exposure: number };

/** Draws `video` onto the canvas as the film sees it. Null where WebGL 2 is missing. */
export function filmView(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, 'at');
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const u = (name: string) => gl.getUniformLocation(program, name),
    places = {
      crop: u('crop'),
      mirror: u('mirror'),
      light: u('light'),
      grain: u('grain'),
      shade: u('shade'),
      time: u('time'),
      size: u('size'),
    },
    smooth = (target: number) => {
      gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };
  gl.uniform1i(u('frame'), 0);
  gl.uniform1i(u('look'), 1);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_3D, gl.createTexture());
  smooth(gl.TEXTURE_3D);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  smooth(gl.TEXTURE_2D);
  return {
    load(film: Film) {
      const { size, data } = lookOf(film);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGB8, size, size, size, 0, gl.RGB, gl.UNSIGNED_BYTE, data);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1f(places.size, size);
      gl.uniform1f(places.grain, film.grain);
      gl.uniform1f(places.shade, film.vignette);
    },
    draw(video: HTMLVideoElement, { aspect, zoom, mirror, exposure }: Framing) {
      const w = video.videoWidth,
        h = video.videoHeight;
      if (!w || !h) return false;
      const wide = Math.min(1, (h * aspect) / w),
        high = Math.min(1, w / aspect / h),
        // As large as the camera's own picture, up to 1280 on the long side.
        k = Math.min(1, 1280 / Math.max(w * wide, h * high)),
        W = Math.round((w * wide * k) / 2) * 2,
        H = Math.round((h * high * k) / 2) * 2;
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
        gl.viewport(0, 0, W, H);
      }
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
      gl.uniform2f(places.crop, wide / zoom, high / zoom);
      gl.uniform1f(places.mirror, mirror ? -1 : 1);
      gl.uniform1f(places.light, brighter(exposure));
      gl.uniform1f(places.time, (performance.now() / 1000) % 60);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    },
  };
}

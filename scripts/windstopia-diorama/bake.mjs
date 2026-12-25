// Step 2 of 2: node scripts/windstopia-diorama/bake.mjs <folder with the captured files> <island.bin>
// Writes island.bin, and land.png and near.png in the folder; save those two as .webp (they need
// their transparency) in public/gallery/windstopia, and raise their ?v= in app/gallery.
import fs from 'fs';
import zlib from 'zlib';
import { MeshoptSimplifier as MS } from 'meshoptimizer';
function png(w,h,rgb,file,c=3){const raw=Buffer.alloc(h*(w*c+1));for(let y=0;y<h;y++){raw[y*(w*c+1)]=0;rgb.copy(raw,y*(w*c+1)+1,y*w*c,(y+1)*w*c)}
const crcT=[...Array(256)].map((_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});const crc=b=>{let c=~0>>>0;for(const x of b)c=crcT[(c^x)&255]^(c>>>8);return(~c)>>>0};
const ch=(t,d)=>{const l=Buffer.alloc(4);l.writeUInt32BE(d.length);const td=Buffer.concat([Buffer.from(t),d]);const k=Buffer.alloc(4);k.writeUInt32BE(crc(td));return Buffer.concat([l,td,k])};
const ih=Buffer.alloc(13);ih.writeUInt32BE(w,0);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=c===4?6:2;fs.writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),ch('IHDR',ih),ch('IDAT',zlib.deflateSync(raw,{level:6})),ch('IEND',Buffer.alloc(0))]))}
await MS.ready;
MS.useExperimentalFeatures = true;
const D = process.argv[2], OUT = process.argv[3];
const meta = JSON.parse(fs.readFileSync(D + '/meta.json')), extra = JSON.parse(fs.readFileSync(D + '/extra.json'));
const L = meta.level, SEA = L - 0.55, C = { x: -106, z: 0.84 }, SPAN = 440;
const f32 = (n) => { const b = fs.readFileSync(D + '/' + n); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const H = f32('height2.f32'), G = 769;
const sm = (t) => t * t * (3 - 2 * t), step = (x, a, b) => sm(Math.min(1, Math.max(0, (x - a) / (b - a)))), mix = (a, b, t) => a + (b - a) * t;
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, z) => { const a = Math.floor(x), b = Math.floor(z), u = sm(x - a), v = sm(z - b), p = hash(a, b), q = hash(a + 1, b), r = hash(a, b + 1), s = hash(a + 1, b + 1); return p + (q - p) * u + (r - p) * v + (p - q - r + s) * u * v; };
const fbm = (x, z, o) => { let t = 0, a = 0.5; for (let i = 0; i < o; i++) { t += noise(x + i * 17, z + i * 9) * a; x *= 2.03; z *= 2.03; a *= 0.5; } return t; };
const at = (i, j) => H[Math.min(G - 1, Math.max(0, j)) * G + Math.min(G - 1, Math.max(0, i))];
const height = (x, z) => { const u = ((x - C.x) / SPAN + 0.5) * (G - 1), v = ((z - C.z) / SPAN + 0.5) * (G - 1), i = Math.floor(u), j = Math.floor(v); return mix(mix(at(i, j), at(i + 1, j), u - i), mix(at(i, j + 1), at(i + 1, j + 1), u - i), v - j); };
const sun = (() => { const v = [0.44, 0.62, 0.56], l = Math.hypot(...v); return v.map((n) => n / l); })();
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), enc = (c) => Math.round(255 * Math.min(1, Math.max(0, c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)));
const LIN = [...Array(256)].map((_, i) => lin(i / 255)), hex = (n) => [n >> 16, (n >> 8) & 255, n & 255].map((v) => LIN[v]);
// ——— where the floating piece of sea ends, by the angle around the middle
const R0 = 360; let edge = [];
for (let q = 0; q < R0; q++) { const t = (q / R0) * Math.PI * 2; let r = 60; for (let v = 60; v < 250; v += 0.5) if (Math.abs(Math.cos(t) * v) < 215 && Math.abs(Math.sin(t) * v) < 215 && height(C.x + Math.cos(t) * v, C.z + Math.sin(t) * v) > SEA) r = v; const d = Math.atan2(Math.sin(t - 0.07), Math.cos(t - 0.07)); edge.push(r + 12 + 25 * Math.exp(-((d / 0.2) ** 2))); }
for (let k = 0; k < 5; k++) edge = edge.map((_, q) => { let s = 0; for (let e = -4; e <= 4; e++) s += edge[(q + e + R0) % R0]; return s / 9; });
edge = edge.map((r, q) => r + (noise(q * 0.21, 3) - 0.5) * 5);
for (let q = 0; q < 12; q++) edge[R0 - 12 + q] = mix(edge[R0 - 12 + q], edge[0], q / 12);
const edgeAt = (t) => { const u = ((((t / (Math.PI * 2)) % 1) + 1) % 1) * R0, i = Math.floor(u); return mix(edge[i % R0], edge[(i + 1) % R0], u - i); };
const things = ['cafe', 'tower', 'pier', 'bits'].map((n) => [n, f32(n + '.pos'), fs.readFileSync(D + '/' + n + '.col')]);
// ——— the land from above: the game's own colours, with real sunlight in place of drawn shades
const land = (src, S, sw, N, cx, cz, size, file) => {
  const raw = fs.readFileSync(D + '/' + src), W = (i) => ((i + 0.5) / N - 0.5) * size, px = size / N;
  const pick = (x, z) => { const u = Math.min(S - 1.001, Math.max(0, ((x - cx) / sw + 0.5) * S - 0.5)), v = Math.min(S - 1.001, Math.max(0, (0.5 - (z - cz) / sw) * S - 0.5)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = (j * S + i) * 4; return [0, 1, 2].map((q) => mix(mix(LIN[raw[k + q]], LIN[raw[k + 4 + q]], a), mix(LIN[raw[k + S * 4 + q]], LIN[raw[k + S * 4 + 4 + q]], a), b)); };
  const h = new Float32Array(N * N), lit = new Float32Array(N * N), wet = new Float32Array(N * N), col = new Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, x = cx + W(i), z = cz + W(j); h[k] = height(x, z); const c = (col[k] = pick(x, z)); wet[k] = c[2] > c[0] * 1.35 && c[2] > 0.18 && c[1] > c[0] * 1.1 && h[k] < L + 1.5 ? 1 : 0; }
  if (size > 200) { const pipe = (pts, w) => { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = cx + W(i), z = cz + W(j); for (let q = 1; q < pts.length; q++) { const [a, b] = [pts[q - 1], pts[q]], ux = b[0] - a[0], uz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz))); if (Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t) < w) wet[j * N + i] = 1; } } };
    pipe([[40, -143], [44, -154], [49, -166], [53, -178]], 3); pipe([[45, 144], [48, 154], [50, 164], [52, 176]], 3); }
  const blur = (a, r) => { const o = new Float32Array(N * N), t = new Float32Array(N * N); for (const [A, B, f] of [[a, t, 1], [t, o, 0]]) for (let j = 0; j < N; j++) { let sum = 0; const g = (i) => { const c = Math.min(N - 1, Math.max(0, i)); return f ? j * N + c : c * N + j; }; for (let i = -r; i <= r; i++) sum += A[g(i)]; for (let i = 0; i < N; i++) { B[g(i)] = sum / (2 * r + 1); sum += A[g(i + r + 1)] - A[g(i - r)]; } } return o; };
  const soak = blur(wet, Math.max(2, Math.round(1 / px))), wide = blur(h, Math.round(6 / px));
  // the shadow of the hills
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = cx + W(i), z = cz + W(j), a = h[j * N + i] + 0.3, dl = Math.hypot(sun[0], sun[2]), sl = sun[1] / dl; let v = 1; for (let t = 1.5; t < 60; t += 2 + t * 0.05) { const d = height(x + (sun[0] / dl) * t, z + (sun[2] / dl) * t) - a - sl * t; if (d > 0) { v = Math.max(0, 1 - d); break; } if (a + sl * t > 47) break; } lit[j * N + i] = v; }
  // and of everything on them
  const dark = new Float32Array(N * N), I = (x) => ((x - cx) / size + 0.5) * N - 0.5, J = (z) => ((z - cz) / size + 0.5) * N - 0.5;
  for (const [n, P] of things) for (let t = 0; t < P.length; t += 9) { const g = n === 'tower' ? 4.6 : n === 'pier' ? SEA : height((P[t] + P[t + 3]) / 2, (P[t + 2] + P[t + 5]) / 2), q = [0, 3, 6].map((o) => { const d = Math.max(0, P[t + o + 1] - g) / sun[1]; return [I(P[t + o] - sun[0] * d), J(P[t + o + 2] - sun[2] * d)]; });
    const x0 = Math.max(0, Math.floor(Math.min(q[0][0], q[1][0], q[2][0]))), x1 = Math.min(N - 1, Math.ceil(Math.max(q[0][0], q[1][0], q[2][0]))), y0 = Math.max(0, Math.floor(Math.min(q[0][1], q[1][1], q[2][1]))), y1 = Math.min(N - 1, Math.ceil(Math.max(q[0][1], q[1][1], q[2][1]))), e = (a, b, x, y) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const a = e(q[0], q[1], x, y), b = e(q[1], q[2], x, y), c = e(q[2], q[0], x, y); if ((a >= 0 && b >= 0 && c >= 0) || (a <= 0 && b <= 0 && c <= 0)) dark[y * N + x] = 1; } }
  for (const [x, , z, sx, sy] of extra.trees) { const g = height(x, z), d = (2.1 * sy) / sun[1], X = x - sun[0] * d, Z = z - sun[2] * d, r = sx * 1.12; for (let j = Math.max(0, Math.floor(J(Z - r * 1.6))); j <= Math.min(N - 1, J(Z + r * 1.6)); j++) for (let i = Math.max(0, Math.floor(I(X - r * 1.6))); i <= Math.min(N - 1, I(X + r * 1.6)); i++) { const v = 1 - step(Math.hypot(cx + W(i) - X, cz + W(j) - Z), r * 0.72, r * 1.15); dark[j * N + i] = Math.max(dark[j * N + i], v); } }
  const shade = blur(dark, Math.max(1, Math.round(0.14 / px)));
  const o = Buffer.alloc(N * N * 4), SAND = hex(0xe3d3a8), DAMP = hex(0xb9a274), SHOAL = hex(0x8fd3d2), RIVER = hex(0x74b5c4), DEEP = hex(0x3f93ab);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, x = cx + W(i), z = cz + W(j), a = h[k], al = a - L; let c = col[k];
    const e = 0.7, nx0 = (height(x - e, z) - height(x + e, z)) / (2 * e), nz0 = (height(x, z - e) - height(x, z + e)) / (2 * e), n1 = fbm(x * 0.09, z * 0.09, 3), n2 = fbm(x * 0.9, z * 0.9, 3), n3 = fbm(x * 3.1, z * 3.1, 2);
    const hole = size < 200 && Math.abs(c[0] - LIN[0xc4]) < 0.03 && Math.abs(c[2] - LIN[0x66]) < 0.03 && x > -6.4 && x < 5.2 && Math.abs(z) < 7;
    // The heights are greyer in the game's paint than they look in play: grass all the way up.
    const lum = c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1, up = Math.max(step(al, 7, 20), step(al, 1.6, 4) * step(-x, 185, 215)), green = [lum * 0.72 + 0.01, lum * 1.1 + 0.02, lum * 0.33]; c = c.map((v, q) => mix(v, green[q], up * 0.85));
    const road = Math.max(...c) < 0.03 && al < 2;
    // Real grass is never one colour.
    if (!road) c = c.map((v, q) => v * (0.78 + 0.3 * n2 + 0.26 * n3) * [1.02 + 0.12 * (n1 - 0.45), 1.04, 0.86][q]);
    const river = al < 1.6 ? step(soak[k], 0.36, 0.56) : 0, dep = SEA - a, sea = step(dep, 0.02, 0.12) * (1 - step(soak[k], 0.005, 0.05)), water = Math.max(river, sea);
    if (dep > -0.3) c = c.map((v, q) => mix(v, DAMP[q], step(dep, -0.3, 0) * (1 - river) * (soak[k] > 0.005 ? 0.45 : 1)));
    if (water) { const deep = step(dep, 0.2, 3.4) * sea, foam = sea * (1 - step(dep, 0.05, 0.4 + 0.4 * n1)); c = c.map((v, q) => mix(v, mix(mix(mix(SHOAL[q], RIVER[q], river), DEEP[q], deep), 0.9, foam * 0.75) * (0.92 + 0.16 * n2), water)); }
    const f = 1 - water, nl = Math.hypot(nx0 * f, 1, nz0 * f), nx = (nx0 * f) / nl, nz = (nz0 * f) / nl, ny = 1 / nl, ao = Math.min(1.08, Math.max(0.7, 1 + (a - wide[k]) * 0.05)), direct = Math.max(0, nx * sun[0] + ny * sun[1] + nz * sun[2]) * mix(lit[k] * (1 - shade[k] * 0.85), 1, water * 0.4);
    const SU = [1.36, 1.26, 1.04], AM = [0.42, 0.47, 0.54]; for (let q = 0; q < 3; q++) o[k * 4 + q] = enc(c[q] * mix(ao, 1, water) * (SU[q] * direct + AM[q] * (0.5 + 0.5 * ny)));
    const X = x - C.x, Z = z - C.z; o[k * 4 + 3] = hole ? 0 : Math.hypot(X, Z) < edgeAt(Math.atan2(Z, X)) ? Math.round(255 - 77 * water) : 0; }
  png(N, N, o, D + '/' + file, 4);
};
land('top2.rgba', 2048, 380, 1536, C.x, C.z, SPAN, 'land.png');
land('near.rgba', 1024, 96, 1024, -14, 2, 96, 'near.png');
// ——— what was built, at its own size and in its own place
const V = [], K = [], I = [];
for (const [n, P, Q] of things) { const target = { cafe: 26000, tower: 13000, pier: 3300, bits: 3600 }[n], map = new Map(), pos = [], col = [], idx = [];
  for (let t = 0; t < P.length; t += 9) { if (n === 'cafe' && Math.max(P[t + 1], P[t + 4], P[t + 7]) < L - 0.3) continue; const id = [0, 3, 6].map((o) => { const q = [0, 1, 2].map((e) => P[t + o + e]), key = q.map((v) => Math.round(v * 60)).join() + '|' + [0, 1, 2].map((e) => Q[t + o + e] >> 4).join(); let i = map.get(key); if (i === undefined) { i = pos.length / 3; map.set(key, i); pos.push(...q); col.push(...[0, 1, 2].map((e) => Q[t + o + e] / 255)); } return i; }); if (id[0] !== id[1] && id[1] !== id[2] && id[0] !== id[2]) idx.push(...id); }
  const p = new Float32Array(pos), cc = new Float32Array(col); let ix = new Uint32Array(idx); if (ix.length / 3 > target) [ix] = MS.simplifyWithAttributes(ix, p, 3, cc, 3, [0.35, 0.35, 0.35], null, target * 3, 0.012, []);
  const used = new Map(); for (const i of ix) { let q = used.get(i); if (q === undefined) { q = V.length / 3; used.set(i, q); V.push(p[i * 3], p[i * 3 + 1] - SEA, p[i * 3 + 2]); K.push(...[0, 1, 2].map((e) => Math.round(cc[i * 3 + e] * 255)), 255); } I.push(q); } console.log(n, idx.length / 3, '→', ix.length / 3, used.size); }
const M = 257, hh = new Int16Array(M * M); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) hh[j * M + i] = Math.round((height(C.x + (i / (M - 1) - 0.5) * SPAN, C.z + (j / (M - 1) - 0.5) * SPAN) - SEA) * 200);
const list = (a, s, off = 0) => new Int16Array(a.map((v, i) => Math.round((v + (i % 3 ? 0 : off)) * s)));
const trees = new Int16Array(extra.trees.flatMap((t) => [Math.round((t[0] + 100) * 100), Math.round((t[1] - SEA) * 100), Math.round(t[2] * 100), Math.round(t[3] * 1000), Math.round(t[4] * 1000), [0x4f6b33, 0x5d7a3a, 0x6e8a42, 0x47612f].reduce((b, c, i, a) => (Math.abs(c - t[5]) < Math.abs(a[b] - t[5]) ? i : b), 0)]));
const tint = (k) => Uint8Array.from(k.flatMap((_, i) => (i % 3 ? [] : [enc(k[i]), enc(k[i + 1]), enc(k[i + 2]), 255])));
// The light the cars throw on the road is see-through in the game: left out.
const body = ({ P, K }) => { const p = [], k = []; for (let t = 0; t < P.length; t += 9) if (P[t + 1] !== 0.04 || P[t + 4] !== 0.04 || P[t + 7] !== 0.04) { p.push(...P.slice(t, t + 9)); k.push(...K.slice(t, t + 9)); } return { P: p, K: k }; };
const soup = [...[0, 1, 2, 3, 4].map((i) => body(extra.cars[i])), ...extra.flora];
const parts = [new Uint32Array([M, V.length / 3, I.length, extra.trees.length, soup.length, ...soup.flatMap((s) => [s.P.length / 3, s.at?.length || 0])]), new Int16Array(edge.map((v) => Math.round(v * 100))), hh, list(V, 100, 100), trees, V.length / 3 > 65535 ? (() => { throw 'many'; })() : new Uint16Array(I), Uint8Array.from(K), ...soup.flatMap((s) => [list(s.P, 1000), tint(s.K), ...(s.at ? [new Float32Array(s.at.flatMap((m) => m.map((v, i) => (i === 13 ? v - SEA : v))))] : [])])];
const pad = []; for (const a of parts) { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); pad.push(b, Buffer.alloc((4 - (b.length % 4)) % 4)); } fs.writeFileSync(OUT, Buffer.concat(pad)); console.log('bin', fs.statSync(OUT).size, 'verts', V.length / 3);

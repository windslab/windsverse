// Shrinks a GLB from the workbench: every vertex and index list through meshopt (the café's own
// models are packed the same way), so Luna loads quickly on a phone. Pictures stay as they are.
//   node scripts/luna/pack.mjs in.glb out.glb
import fs from 'node:fs';
import { MeshoptEncoder as M } from 'meshoptimizer';
await M.ready;
const [, , from, to] = process.argv;
const file = fs.readFileSync(from),
  length = file.readUInt32LE(12),
  json = JSON.parse(file.subarray(20, 20 + length)),
  bin = file.subarray(28 + length);
const chunks = [];
let size = 0,
  virtual = 0;
const push = (bytes) => {
  const at = size;
  chunks.push(bytes);
  size += bytes.length;
  const pad = (4 - (size % 4)) % 4;
  if (pad) chunks.push(Buffer.alloc(pad));
  size += pad;
  return at;
};
const views = json.bufferViews.map((v, i) => {
  const source = Buffer.from(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)),
    accessors = json.accessors.filter((a) => a.bufferView === i);
  if (accessors.length !== 1) return { buffer: 0, byteOffset: push(source), byteLength: source.length };
  const a = accessors[0],
    index = v.target === 34963,
    width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type],
    each = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[a.componentType],
    stride = index ? each : (v.byteStride ?? Math.ceil((width * each) / 4) * 4);
  let data = new Uint8Array(source.subarray(0, a.count * stride)),
    filter;
  if (!index && a.componentType === 5126) {
    // 14 bits of a number are plenty at her size.
    const values = new Float32Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.length));
    data = M.encodeFilterExp(values, a.count, stride, 14);
    filter = 'EXPONENTIAL';
  }
  const packed = Buffer.from(M.encodeGltfBuffer(data, a.count, stride, index ? 'TRIANGLES' : 'ATTRIBUTES'));
  const byteOffset = virtual;
  virtual += Math.ceil((a.count * stride) / 4) * 4;
  return {
    buffer: 1,
    byteOffset,
    byteLength: a.count * stride,
    ...(index ? {} : { byteStride: stride }),
    target: v.target,
    extensions: {
      EXT_meshopt_compression: { buffer: 0, byteOffset: push(packed), byteLength: packed.length, byteStride: stride, count: a.count, mode: index ? 'TRIANGLES' : 'ATTRIBUTES', ...(filter ? { filter } : {}) },
    },
  };
});
json.bufferViews = views;
json.buffers = [{ byteLength: size }, { byteLength: virtual, extensions: { EXT_meshopt_compression: { fallback: true } } }];
for (const key of ['extensionsUsed', 'extensionsRequired']) json[key] = [...new Set([...(json[key] ?? []), 'EXT_meshopt_compression'])];
let text = Buffer.from(JSON.stringify(json));
text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)]);
const head = Buffer.alloc(20),
  mid = Buffer.alloc(8);
head.write('glTF');
head.writeUInt32LE(2, 4);
head.writeUInt32LE(28 + text.length + size, 8);
head.writeUInt32LE(text.length, 12);
head.write('JSON', 16);
mid.writeUInt32LE(size, 0);
mid.write('BIN\0', 4);
fs.writeFileSync(to, Buffer.concat([head, text, mid, ...chunks]));
console.log(to, file.length, '→', 28 + text.length + size);

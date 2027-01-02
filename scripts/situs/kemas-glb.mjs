// Packs a plain .glb small again (meshopt): node kemas-glb.mjs in.glb out.glb
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptEncoder } from 'meshoptimizer';

const [from, to] = process.argv.slice(2),
  file = readFileSync(from),
  size = file.readUInt32LE(12),
  json = JSON.parse(file.subarray(20, 20 + size).toString()),
  bin = file.subarray(28 + size);
await MeshoptEncoder.ready;
const normals = new Set(),
  floats = new Set(),
  indices = new Set();
for (const mesh of json.meshes)
  for (const p of mesh.primitives) {
    if (p.indices !== undefined) indices.add(p.indices);
    for (const [name, a] of Object.entries(p.attributes))
      (name === 'NORMAL' ? normals : floats).add(a);
  }
const views = [],
  parts = [];
let at = 0,
  plain = 0;
const put = (data, more = {}) => {
  const pad = (4 - (data.byteLength % 4)) % 4;
  parts.push(data, new Uint8Array(pad));
  views.push({ buffer: 0, byteOffset: at, byteLength: data.byteLength, ...more });
  at += data.byteLength + pad;
  return views.length - 1;
};
const packed = (data, count, stride, mode, filter, target) => {
  const byteLength = count * stride,
    view = put(data);
  const { byteOffset, byteLength: small } = views[view];
  views[view] = {
    buffer: 1,
    byteOffset: plain,
    byteLength,
    ...(mode === 'ATTRIBUTES' ? { byteStride: stride } : {}),
    target,
    extensions: {
      EXT_meshopt_compression: {
        buffer: 0,
        byteOffset,
        byteLength: small,
        byteStride: stride,
        count,
        mode,
        ...(filter ? { filter } : {}),
      },
    },
  };
  plain += byteLength + ((4 - (byteLength % 4)) % 4);
  return view;
};
json.accessors.forEach((a, i) => {
  const v = json.bufferViews[a.bufferView],
    start = (v.byteOffset ?? 0) + (a.byteOffset ?? 0),
    wide = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type],
    bytes = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[a.componentType] * wide,
    raw = new Uint8Array(bin.subarray(start, start + a.count * bytes));
  delete a.byteOffset;
  if (indices.has(i)) {
    a.bufferView = packed(
      MeshoptEncoder.encodeGltfBuffer(raw, a.count, bytes, 'TRIANGLES'),
      a.count,
      bytes,
      'TRIANGLES',
      undefined,
      34963,
    );
  } else if (normals.has(i)) {
    const f = new Float32Array(raw.buffer),
      four = new Float32Array(a.count * 4);
    for (let k = 0; k < a.count; k++) four.set(f.subarray(k * 3, k * 3 + 3), k * 4);
    const oct = MeshoptEncoder.encodeFilterOct(four, a.count, 4, 8);
    a.componentType = 5120;
    a.normalized = true;
    a.bufferView = packed(
      MeshoptEncoder.encodeGltfBuffer(oct, a.count, 4, 'ATTRIBUTES'),
      a.count,
      4,
      'ATTRIBUTES',
      'OCTAHEDRAL',
      34962,
    );
  } else if (floats.has(i) && a.componentType === 5126) {
    const exp = MeshoptEncoder.encodeFilterExp(new Float32Array(raw.buffer), a.count, bytes, 14);
    a.bufferView = packed(
      MeshoptEncoder.encodeGltfBuffer(exp, a.count, bytes, 'ATTRIBUTES'),
      a.count,
      bytes,
      'ATTRIBUTES',
      'EXPONENTIAL',
      34962,
    );
  } else {
    a.bufferView = packed(
      MeshoptEncoder.encodeGltfBuffer(raw, a.count, bytes, 'ATTRIBUTES'),
      a.count,
      bytes,
      'ATTRIBUTES',
      undefined,
      34962,
    );
  }
});
for (const image of json.images ?? []) {
  const v = json.bufferViews[image.bufferView];
  image.bufferView = put(
    new Uint8Array(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)),
  );
}
json.bufferViews = views;
json.buffers = [
  { byteLength: at },
  { byteLength: plain, extensions: { EXT_meshopt_compression: { fallback: true } } },
];
const need = ['EXT_meshopt_compression', 'KHR_mesh_quantization'];
json.extensionsUsed = [...new Set([...(json.extensionsUsed ?? []), ...need])];
json.extensionsRequired = [...new Set([...(json.extensionsRequired ?? []), ...need])];
let text = Buffer.from(JSON.stringify(json));
text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)]);
const head = Buffer.alloc(20),
  next = Buffer.alloc(8);
head.write('glTF');
head.writeUInt32LE(2, 4);
head.writeUInt32LE(28 + text.length + at, 8);
head.writeUInt32LE(text.length, 12);
head.write('JSON', 16);
next.writeUInt32LE(at, 0);
next.write('BIN\0', 4);
writeFileSync(to, Buffer.concat([head, text, next, ...parts]));

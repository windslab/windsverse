// Unpacks a meshopt-compressed .glb so that Blender can open it: node buka-glb.mjs in.glb out.glb
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptDecoder } from 'meshoptimizer';

const [from, to] = process.argv.slice(2),
  file = readFileSync(from),
  size = file.readUInt32LE(12),
  json = JSON.parse(file.subarray(20, 20 + size).toString()),
  bin = file.subarray(28 + size);
await MeshoptDecoder.ready;
const parts = [];
let at = 0;
json.bufferViews = json.bufferViews.map((view) => {
  const packed = view.extensions?.EXT_meshopt_compression;
  let data;
  if (packed) {
    data = new Uint8Array(packed.count * packed.byteStride);
    MeshoptDecoder.decodeGltfBuffer(
      data,
      packed.count,
      packed.byteStride,
      bin.subarray(packed.byteOffset ?? 0, (packed.byteOffset ?? 0) + packed.byteLength),
      packed.mode,
      packed.filter,
    );
  } else data = bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
  const out = { ...view, buffer: 0, byteOffset: at, byteLength: data.byteLength };
  delete out.extensions;
  const pad = (4 - (data.byteLength % 4)) % 4;
  parts.push(data, new Uint8Array(pad));
  at += data.byteLength + pad;
  return out;
});
json.buffers = [{ byteLength: at }];
for (const key of ['extensionsUsed', 'extensionsRequired'])
  json[key] = json[key]?.filter((e) => e !== 'EXT_meshopt_compression');
if (!json.extensionsRequired?.length) delete json.extensionsRequired;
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

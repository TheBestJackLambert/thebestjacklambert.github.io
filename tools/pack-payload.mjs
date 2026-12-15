// Rebuild the assembly preview using meshoptimizer 1.3.0. The site itself needs no build.
// This is specific to the geometry, quantization and material IDs in Project3/model.glb.
// Store vertex count, index count and compressed vertex bytes as three uint32 values,
// followed by the compressed vertex and index streams. Each vertex is 12 bytes:
// xyz (3 x uint16), material and layer (uint8), normal (3 x int8), and one pad byte.
import { readFileSync, writeFileSync } from 'node:fs';
import {
  MeshoptDecoder as decoder,
  MeshoptSimplifier as simplify,
  MeshoptEncoder as encoder
} from 'meshoptimizer';
await Promise.all([decoder.ready, simplify.ready, encoder.ready]);
const glb = readFileSync(new URL('../Project3/model.glb', import.meta.url));
const end = 20 + glb.readUInt32LE(12);
const doc = JSON.parse(glb.toString('utf8', 20, end));
const buffers = doc.bufferViews.map((view) => {
  const { count, byteStride, byteOffset, byteLength, mode, filter } = view.extensions.EXT_meshopt_compression;
  const bytes = new Uint8Array(count * byteStride);
  decoder.decodeGltfBuffer(
    bytes,
    count,
    byteStride,
    glb.subarray(end + 8 + byteOffset, end + 8 + byteOffset + byteLength),
    mode,
    filter
  );
  return bytes;
});
function get(i, type, stride) {
  const a = doc.accessors[i];
  return new type(buffers[a.bufferView].buffer, a.byteOffset, a.count * stride);
}
const v = [],
  idx = [];
for (const mesh of doc.meshes[0].primitives) {
  const m = mesh.material;
  const p = get(mesh.attributes.POSITION, Uint16Array, 4);
  const n = get(mesh.attributes.NORMAL, Int8Array, 4);
  const raw = get(mesh.indices, doc.accessors[mesh.indices].componentType === 5123 ? Uint16Array : Uint32Array, 1);
  let indices = new Uint32Array(raw);
  if (indices.length > 50000) {
    const [small, error] = simplify.simplify(indices, Float32Array.from(p), 4, 36000, 0.005, [
      'Permissive',
      'Prune'
    ]);
    console.log('decimation', m, raw.length / 3, small.length / 3, error);
    indices = small;
  }
  const [remap, count] = encoder.reorderMesh(indices, true, false);
  const base = v.length / 12;
  const bytes = new Uint8Array(count * 12);
  const out = new Uint16Array(bytes.buffer);
  for (let i = 0; i < remap.length; i++) {
    const k = remap[i];
    if (k >= count) continue;
    const off = 4 * i,
      z = p[off + 2];
    // The four layers are the cells, tray, radio, and flight computer.
    const layer = m === 0 || m === 6 ? 0 : m === 11 && z < 7000 ? 1 : m === 1 || m === 11 ? 2 : 3;
    out[k * 6] = p[off];
    out[k * 6 + 1] = p[off + 1];
    out[k * 6 + 2] = z;
    bytes[k * 12 + 6] = m;
    bytes[k * 12 + 7] = layer;
    bytes[k * 12 + 8] = n[off];
    bytes[k * 12 + 9] = n[off + 1];
    bytes[k * 12 + 10] = n[off + 2];
  }
  for (const b of bytes) v.push(b);
  for (const i of indices) idx.push(i + base);
}
const verts = Uint8Array.from(v),
  indices = new Uint32Array(idx);
const vb = encoder.encodeVertexBufferLevel(verts, verts.length / 12, 12, 2, 0);
const ib = encoder.encodeIndexBuffer(new Uint8Array(indices.buffer), indices.length, 4);
const header = new Uint32Array([verts.length / 12, indices.length, vb.length]);
writeFileSync(
  new URL('../Project3/payload.bin', import.meta.url),
  Buffer.concat([new Uint8Array(header.buffer), vb, ib])
);
console.log(header, ib.length);

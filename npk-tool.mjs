#!/usr/bin/env node
// NPK Tool — reusable NeuroPack converter/inspector (Sentinel Coder One).
// Wraps a runnable model payload into our self-contained .npk v2 container so the
// extension can pick it from a folder and auto-configure. No Ollama, no external deps.
//
//   node npk-tool.mjs pack    <payloadModel> <out.npk> [--arch qwen2 --name "X" --ctx 32768 --quant Q4_0]
//   node npk-tool.mjs info    <file.npk>
//   node npk-tool.mjs extract <file.npk> <outPayload>
//
// .npk v2 layout:
//   [0:4]  "NPK2"
//   [4:12] uint64 metaLen (LE)
//   [12 : 12+metaLen]  meta JSON (utf8)  -> { arch,name,quant,contextWindow,payloadOffset,payloadLen,createdAt }
//   [payloadOffset : payloadOffset+payloadLen]  payload bytes (the runnable 4-bit model)
import fs from "fs";

function arg(flag, def) { const i = process.argv.indexOf(flag); return i !== -1 ? process.argv[i + 1] : def; }

function pack(payloadPath, outPath) {
  if (!fs.existsSync(payloadPath)) throw new Error("payload not found: " + payloadPath);
  const payloadLen = fs.statSync(payloadPath).size;
  const meta = {
    arch: arg("--arch", "auto"),
    name: arg("--name", payloadPath.replace(/^.*[\\/]/, "").replace(/\.[^.]+$/, "")),
    quant: arg("--quant", "Q4_0"),
    contextWindow: parseInt(arg("--ctx", "32768"), 10),
    payloadOffset: 0,
    payloadLen,
    createdAt: new Date().toISOString(),
    engine: "npk-native",
  };
  // Stabilize payloadOffset: it equals 12 + meta length, but writing the offset
  // can change the meta length (more digits). Iterate until it converges so the
  // stored offset exactly matches where the payload is written.
  meta.payloadOffset = 0;
  let metaStr = JSON.stringify(meta);
  for (let k = 0; k < 8; k++) {
    const off = 12 + Buffer.byteLength(metaStr, "utf8");
    if (meta.payloadOffset === off) break;
    meta.payloadOffset = off;
    metaStr = JSON.stringify(meta);
  }
  const metaBuf = Buffer.from(metaStr, "utf8");
  const head = Buffer.alloc(12);
  head.write("NPK2", 0, "ascii");
  head.writeBigUInt64LE(BigInt(metaBuf.length), 4);
  // Stream the payload (files can be >2GB, beyond Node's Buffer limit).
  const outFd = fs.openSync(outPath, "w");
  fs.writeSync(outFd, head); fs.writeSync(outFd, metaBuf);
  const inFd = fs.openSync(payloadPath, "r");
  const CH = 16 * 1024 * 1024; const buf = Buffer.alloc(CH);
  let pos = 0, rem = payloadLen;
  while (rem > 0) {
    const n = fs.readSync(inFd, buf, 0, Math.min(CH, rem), pos);
    if (n <= 0) break;
    fs.writeSync(outFd, buf, 0, n); pos += n; rem -= n;
  }
  fs.closeSync(inFd); fs.closeSync(outFd);
  const sz = fs.statSync(outPath).size;
  console.log(`packed ${outPath}  ${(sz / 1e9).toFixed(2)}GB  arch=${meta.arch} quant=${meta.quant} ctx=${meta.contextWindow}`);
}

function readMeta(npkPath) {
  const fd = fs.openSync(npkPath, "r");
  const head = Buffer.alloc(12); fs.readSync(fd, head, 0, 12, 0);
  if (head.toString("ascii", 0, 4) !== "NPK2") { fs.closeSync(fd); throw new Error("not an NPK2 file"); }
  const metaLen = Number(head.readBigUInt64LE(4));
  const metaBuf = Buffer.alloc(metaLen); fs.readSync(fd, metaBuf, 0, metaLen, 12);
  fs.closeSync(fd);
  const meta = JSON.parse(metaBuf.toString("utf8"));
  // Payload always follows the 12-byte header + meta; trust the header length.
  meta.payloadOffset = 12 + metaLen;
  return { meta, metaLen };
}

function info(npkPath) {
  const { meta } = readMeta(npkPath);
  const sz = fs.statSync(npkPath).size;
  console.log(JSON.stringify({ file: npkPath, fileSizeBytes: sz, ...meta }, null, 2));
}

function extract(npkPath, outPath) {
  const { meta } = readMeta(npkPath);
  const inFd = fs.openSync(npkPath, "r");
  const outFd = fs.openSync(outPath, "w");
  const CH = 8 * 1024 * 1024; const buf = Buffer.alloc(CH);
  let pos = meta.payloadOffset, remaining = meta.payloadLen;
  while (remaining > 0) {
    const n = fs.readSync(inFd, buf, 0, Math.min(CH, remaining), pos);
    if (n <= 0) break;
    fs.writeSync(outFd, buf, 0, n); pos += n; remaining -= n;
  }
  fs.closeSync(inFd); fs.closeSync(outFd);
  console.log(`extracted payload -> ${outPath} (${(meta.payloadLen / 1e9).toFixed(2)}GB)`);
}

const cmd = process.argv[2];
try {
  if (cmd === "pack") pack(process.argv[3], process.argv[4]);
  else if (cmd === "info") info(process.argv[3]);
  else if (cmd === "extract") extract(process.argv[3], process.argv[4]);
  else { console.log("usage: npk-tool.mjs pack|info|extract ..."); process.exit(1); }
} catch (e) { console.error("ERROR:", e.message); process.exit(1); }

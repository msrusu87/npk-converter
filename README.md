# NPK Converter — NeuroPack `.npk` model packer for Sentinel Coder One

`npk-tool.mjs` is a tiny, dependency‑free Node.js CLI that wraps a runnable model
payload into the self‑contained **`.npk` (NeuroPack v2)** container used by the
[**Sentinel Coder One Studio**](https://marketplace.visualstudio.com/items?itemName=Qubitpage.sentinel-coder)
VS Code extension.

Once a model is packed to `.npk`, you can drop the file in a folder, point the
extension at it, and it runs **natively on your GPU inside VS Code** — **no Ollama,
no separate server, no extra installs**. The extension auto‑detects the model's
settings (architecture, quant, context window) from the container metadata.

> Only Node.js is required. There are **no npm dependencies** — the tool uses the
> built‑in `fs` module and streams files so models larger than 2 GB pack fine.

---

## Install

```bash
git clone https://github.com/msrusu87/npk-converter.git
cd npk-converter
node --version   # needs Node 18+
```

That's it — no `npm install`.

## Usage

```bash
# Pack a runnable model payload into a .npk container
node npk-tool.mjs pack <payloadModel> <out.npk> \
  [--arch qwen2] [--name "Ornith 9B"] [--ctx 40960] [--quant Q8_0]

# Inspect a .npk container's metadata
node npk-tool.mjs info <file.npk>

# Extract the raw payload back out
node npk-tool.mjs extract <file.npk> <outPayload>
```

### Example — pack an Ornith 9B Q8 model

```bash
node npk-tool.mjs pack ornith-9b-q8.gguf ornith9b.npk \
  --arch qwen2 --name "Ornith 9B — Classic" --ctx 40960 --quant Q8_0
```

Then in VS Code: **Sentinel: Add NeuroPack (.npk) Model from Folder** → select the
folder → the model appears at the top of the model picker, ready for agentic /
tools / RAG use, GPU‑only, fully private.

> **GPU note:** one ~9 GB model fits a 12 GB GPU (e.g. RTX 3060) at a time. The
> extension checks free VRAM **and** free system RAM before loading and refuses
> with a clear message rather than crashing the editor. A larger GPU lets you run
> larger models or higher context.

## `.npk` v2 container layout

```
[0:4]    "NPK2"  magic
[4:12]   uint64  metaLen (little‑endian)
[12 : 12+metaLen]   meta JSON (utf8)
[payloadOffset : payloadOffset+payloadLen]   payload bytes (the runnable model)
```

`meta` = `{ arch, name, quant, contextWindow, payloadOffset, payloadLen, createdAt, engine }`.

---

## Setting up the free Ornith local agent

Download the model from Hugging Face:
**<https://huggingface.co/qubitpage/ornith-9b-classic-gguf>**

See **[docs/ORNITH_SETUP.md](docs/ORNITH_SETUP.md)** for the complete guide to
running **Ornith 9B** as your free, local, default coding agent in Sentinel Coder
One — both the **Ollama** path (easiest) and the **native NPK** path (no external
apps).

## License

MIT — see [LICENSE](LICENSE).

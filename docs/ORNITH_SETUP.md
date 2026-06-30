# Ornith 9B — free local coding agent for Sentinel Coder One

Ornith 9B is a free, on‑device coding agent: **agentic, tool‑calling, coding,
reasoning, and RAG‑grounded** at a real **40K‑token context**, running **GPU‑only**
on a 12 GB card. There are two ways to run it in
[Sentinel Coder One Studio](https://marketplace.visualstudio.com/items?itemName=Qubitpage.sentinel-coder).

## Hardware

| Model | Quant | VRAM needed | Fits |
|-------|-------|-------------|------|
| Ornith 9B | Q8_0 | ~10 GB | 12 GB GPU (RTX 3060+) |
| Ornith 9B | Q4_0 | ~6 GB | 8 GB GPU |

Only one ~9 GB local model is resident at a time on a 12 GB GPU; Sentinel
auto‑unloads the previous local model before loading another. CPU‑only is not
recommended for agentic work.

---

## Path A — Ollama (easiest, recommended)

1. **Install Ollama** from <https://ollama.com> and start it. It serves on
   `http://127.0.0.1:11434`.
2. **Get the Ornith 9B GGUF** — download from Hugging Face:
   **<https://huggingface.co/qubitpage/ornith-9b-classic-gguf>**
   (`ornith-9b-classic-q8_0.gguf`, ~8.9 GB, Q8 — fits a 12 GB GPU; use a smaller quant for 8 GB).
3. **Create the model** with the ChatML template + 40K context. Save this as
   `Ornith.Modelfile` and set `FROM` to your GGUF path:

   ```dockerfile
   FROM ./ornith-9b-q8.gguf
   TEMPLATE """{{ if .System }}<|im_start|>system
   {{ .System }}<|im_end|>
   {{ end }}{{ if .Prompt }}<|im_start|>user
   {{ .Prompt }}<|im_end|>
   {{ end }}<|im_start|>assistant
   {{ .Response }}<|im_end|>
   """
   PARAMETER num_ctx 40960
   PARAMETER num_predict 4096
   PARAMETER temperature 0.6
   PARAMETER top_p 0.95
   PARAMETER top_k 20
   PARAMETER stop <|im_start|>
   PARAMETER stop <|im_end|>
   ```

   ```bash
   ollama create ornith-9b-classic -f Ornith.Modelfile
   ```

4. **Use it in VS Code.** Local models are listed at the **top** of the Sentinel
   model picker as **"Ornith 9B — Classic"**. It is the **default** on a fresh
   install and **auto‑loads on startup** when present — so after a reboot you can
   start coding for free immediately.

### Keep VRAM under control
Set Ollama to hold only one model and unload it when idle (recommended on 12 GB):

```bash
setx OLLAMA_MAX_LOADED_MODELS 1
setx OLLAMA_KEEP_ALIVE 5m
```

To free the GPU manually: `ollama stop ornith-9b-classic`.

---

## Path B — Native NPK (no Ollama, no external apps)

Run Ornith entirely inside VS Code on the GPU using the bundled native runtime.

1. **Pack the model** with the converter in this repo:

   ```bash
   node npk-tool.mjs pack ornith-9b-q8.gguf ornith9b.npk \
     --arch qwen2 --name "Ornith 9B — Classic" --ctx 40960 --quant Q8_0
   ```

2. **Add it in VS Code:** run **Sentinel: Add NeuroPack (.npk) Model from Folder**
   and select the folder containing `ornith9b.npk` (or set
   `sentinelCoder.npkModelsDir`).

3. **Select it** in the model picker (top of the list) and chat. It runs GPU‑only
   inside the editor with full agentic / tools / RAG support — **no Ollama, no
   server, no extra installs**.

The native runtime checks free VRAM **and** free system RAM before loading and
refuses with a clear message rather than crashing the editor.

---

## What Ornith can do

- **Agentic** multi‑step tool loop (create/edit files, run commands, read results,
  iterate) — the same robust native loop used for cloud frontier models.
- **Coding + reasoning** at a 40K‑token context.
- **RAG / workspace grounding** — answers from your actual code.
- **$0 tokens, fully private** — nothing leaves your machine.

## Bigger GPUs

On a 12 GB card you are limited to one ~9 GB model at a time. A larger GPU
(16–24 GB+) lets you run higher context, the 14B classic model, or larger future
models. Sentinel manages loading/unloading automatically based on detected VRAM.

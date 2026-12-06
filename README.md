# ✨ Maya Live2D Studio

An interactive, browser-native **GenAI VTuber Studio** powered by **React 19**, **TypeScript**, **PixiJS**, **Live2D Cubism 4**, and real-time **Web Audio API** lip-sync. Talk or type to **Maya**—an expressive Live2D witch character whose facial emotions, accessories, hand poses, and mouth movements react live to AI-generated dialogue and voice synthesis.

---

## 🧠 How It Works (GenAI + Live2D Architecture)

Maya Live2D Studio combines a **structured-output LLM loop** with a **60 FPS Cubism 4 WebGL rendering pipeline** and **real-time audio/speech synthesis**:

1. **Manifest & Asset Optimization (`src/live2d/modelParser.ts`, `src/live2d/textureOptimizer.ts`)**
   - At startup, the studio parses `/models/maya/maya.model3.json`, `maya.cdi3.json` (parameter display info and `ParamMouthOpenY` / `ParamMouthForm` checks), optional `maya.vtube.json`, and all **12 `.exp3.json` expression files**.
   - High-resolution **8192×8192** Cubism textures can be uploaded natively (`8192px Native`) or pre-downscaled on an offscreen 2D canvas (`4096px Safe`) for mobile and low-VRAM GPUs, with mipmapping and linear filtering enabled.

2. **Structured GenAI Emotion Routing (`src/ai/aiClient.ts`)**
   - Every user message (typed or transcribed) is sent to the active AI backend with Maya's customizable persona prompt and the live list of available Live2D expression codes (including any custom labels you edit in the Expression Inspector).
   - Supported providers:
     - **Demo Witch (Offline):** Zero-key keyword-based responder for instant testing.
     - **Google Gemini (`@google/genai`):** Multi-turn `ai.interactions.create` (`previous_interaction_id`) with JSON schema enforcement (`gemini-4-hydrogen`, `gemini-4-neon`, `gemini-3.5-flash-lite`).
     - **OpenAI:** Chat Completions API with `json_object` response format (default `gpt-4o-mini`).
     - **Anthropic Claude:** Messages API (default `claude-sonnet-4-20250514`).
   - Every response returns strict JSON:
     ```json
     {
       "reply": "Spoken dialogue without markdown",
       "expression": "xx",
       "intensity": 1.0
     }
     ```

3. **Real-Time Voice & Web Audio Lip-Sync (`src/voice/VoicePipeline.ts`, `src/audio/LipSyncController.ts`)**
   - **Speech-to-Text (STT):** Uses the browser Web Speech API (`SpeechRecognition`) for **Push-to-Talk** (`Space`) and **Hands-Free VAD** (`Ctrl+M`), automatically pausing recognition while Maya speaks so she doesn't hear her own voice.
   - **Text-to-Speech (TTS):** Speaks replies via **Web Speech** (browser voices), **OpenAI Audio** (`tts-1`), or **ElevenLabs** (`eleven_multilingual_v2` stream).
   - **Lip-Sync Engine:** OpenAI/ElevenLabs audio (and live microphone input in **Mic sync** mode) flows through a Web Audio `AnalyserNode` (`fftSize = 256`), computing RMS amplitude + vocal frequency energy with noise gating and attack/release smoothing to drive `ParamMouthOpenY` and `ParamMouthForm`. Browser `speechSynthesis` falls back to a procedural syllable envelope triggered by speech boundaries.

4. **60 FPS Cubism Stage Loop (`src/live2d/Live2DStage.tsx`)**
   - Hooks into Cubism's `beforeModelUpdate` tick to layer:
     1. Live Cubism physics (`maya.physics3.json`)
     2. Looping idle motion (`Scene1.motion3.json`)
     3. Smooth multi-layer expression weight interpolation (`Add` / `Multiply` / `Overwrite`)
     4. Procedural auto-blinking (including natural double-blinks)
     5. Cursor eye-and-head tracking (`focusController`)
     6. Real-time lip-sync mouth parameters
     7. ~10 Hz telemetry updates (`FPS`, `ParamMouthOpenY`, `ParamMouthForm`, `Eye`, `Head X/Y`, `RMS`, `Zoom`)

---

## 🔄 Project Workflow

```mermaid
flowchart LR
    A["User Input (Text / Hold Space PTT / Hands-Free VAD)"] --> B["VTuberAIClient (Demo Witch / Gemini / OpenAI / Claude)"]
    B --> C["Structured JSON: reply + expression + intensity"]
    C --> D["Expression Router (Smooth Blend + Mouth Smile Bias)"]
    C --> E["VoicePipeline TTS (Web Speech / OpenAI / ElevenLabs)"]
    E --> F["LipSyncController (Web Audio AnalyserNode fftSize=256)"]
    G["Microphone (Mic sync test)"] --> F
    D --> H["Live2DStage (60fps PixiJS + Cubism 4 WebGL)"]
    F --> H
    H --> I["Studio HUD or OBS Clean Mode + Chroma Green"]
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** (v18+ recommended) and **npm**
- A Chromium-based browser (Chrome / Edge) for Web Speech API voice recognition (text chat and OpenAI/ElevenLabs TTS work in all modern browsers)

### Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:5173/` in your browser. Maya works immediately in **Demo Witch** mode with no API keys required.

### Production Build

```bash
npm run build
npm run preview
```

---

## 🎮 How to Use

### 1. Chat & Talk to Maya
- **Type:** Use the **Conversation** dock on the bottom-right, or click any quick prompt chip to trigger an instant demo interaction.
- **Push-to-Talk:** Hold **`Space`** (or hold the **Talk** button) and speak, then release to send.
- **Hands-Free VAD:** Click **VAD** (or press **`Ctrl+M`**) for continuous voice-activated conversation.
- **Interrupt / Mute:** Click **Skip** (or press **`Esc`**) to stop Maya mid-sentence, or press **`M`** to mute/unmute voice output.

### 2. Configure GenAI & Voice (`Ctrl+,`)
Open **Studio → Studio Configuration** (or press **`Ctrl+,`**):
- **AI & Persona:** Pick **Demo Witch**, **Gemini**, **OpenAI**, or **Anthropic**, paste your API key (stored locally in `localStorage`), select a model, and customize Maya's personality prompt.
- **Voice & Lip-Sync:** Choose **Web Speech (Free)**, **OpenAI Audio**, or **ElevenLabs**, adjust speech rate/pitch, and pick your STT language (`en-US`, `ja-JP`, `zh-CN`, `ko-KR`).
- **8K & Physics:** Switch between **8192px Native** and **4096px Safe (Low-VRAM)** textures, and toggle Cubism physics, idle motion, auto-blinking, and cursor tracking.

### 3. Expressions, Props & Poses (`Ctrl+2`)
Open the **Expression Inspector** (`Ctrl+2`) or the top **Expressions** menu to toggle any layer, adjust **Blend intensity** (`0.10`–`1.00`), or **rename expression labels** (hover an expression card and click edit) so the AI routes emotions using your custom descriptions:

| Code | Default Label | Category | Hotkey |
| :--- | :--- | :--- | :---: |
| `x` | Heart Eyes (Love / Affection) | Emotion | `S` |
| `xx` | Star Eyes (Excited / Sparkle) | Emotion | `D` |
| `ku` | Crying (Sad / Tears) | Emotion | `R` |
| `sq` | Angry (Pout / Annoyed) | Emotion | `A` |
| `h` | Dark Face (Gloomy / Embarrassed) | Emotion | `W` |
| `cw` | Little Ghost (Familiar) | Accessory | `Q` |
| `fz` | Magic Wand (Summon Staff) | Accessory | `C` |
| `hdj` | Ribbon Bow Toggle | Accessory | `E` |
| `mz` | Witch Hat Toggle | Accessory | `V` |
| `yj` | Glasses Toggle | Accessory | `F` |
| `zs1` | Gaming Pose (Controller) | Pose | `Z` |
| `zs2` | Microphone Pose (Singing) | Pose | `X` |

### 4. Camera, Backdrops & Shortcuts
- **Pan & Zoom:** Drag anywhere on the canvas to pan, scroll to zoom (`0.55x`–`2.8x`), or use **Camera** framing presets (`Full Body 0.65x`, `Waist Up 1.0x`, `Face Close-Up 1.8x`).
- **Quick Actions (`Ctrl+K`):** Fuzzy-search every command, backdrop, camera preset, and expression.
- **Profiles:** Export or import your setup (`maya-studio-profile.json`) from the **Studio** menu.

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + K` | Open Command Palette |
| `Ctrl + ,` | Open Studio Configuration |
| `Ctrl + 1` | Show / Hide Conversation & Voice Dock |
| `Ctrl + 2` | Open / Close Expression Inspector |
| `Ctrl + M` | Toggle Hands-Free VAD Listening |
| `Space` (hold) | Push-to-Talk |
| `M` | Mute / Unmute TTS Voice |
| `Esc` | Skip current speech / close modal |
| `H` | Toggle **OBS Clean Mode** (hide all HUD) |
| `+` / `-` | Zoom camera in / out |
| `0` | Reset all active expressions |

---

## 🌍 Where This Is Applicable

- **Livestreaming & VTubing (OBS / Streamlabs):** Switch **View → Backdrop theme** to **Chroma green (`#00FF00`)**, frame Maya (`Waist Up` or `Face Close-Up`), and press **`H`** for **OBS Clean Mode** to capture a clean overlay or chroma-keyed avatar.
- **Voice-Driven Avatar Puppetry:** Enable **Mic sync** in the Voice dock to drive Maya's mouth directly from your microphone while triggering expressions and props (`Q`–`V`, `A`–`F`, `Z`–`X`) via hotkeys during live streams or recordings.
- **Interactive AI Co-Host / Assistant:** Connect Gemini, OpenAI, or Claude with a custom persona prompt for Q&A streams, coding companionship, language practice, or interactive storytelling.
- **Live2D Cubism 4 Prototyping & Rig Inspection:** Inspect live `ParamMouthOpenY` / `ParamMouthForm` curves, head rotation (`AngleX`/`AngleY`), eye blink cadence, physics behavior, and 8K vs. 4K VRAM scaling right in the browser.

> **Security Note:** Provider API keys entered in **Studio Configuration** are stored in your browser's `localStorage` for local/personal studio usage. If you deploy this app publicly for multiple users, route LLM and TTS requests through a server-side proxy instead of browser-stored keys.

---

## 🎉 Fun Ways to Enjoy Maya Live2D Studio

- **Cozy Late-Night Witch Stream:** Switch the backdrop to **Cozy room**, summon the **Little Ghost (`Q`)** and **Magic Wand (`C`)**, and chat with Maya in **Demo Witch** or **Gemini** mode—watch her swap between heart eyes, star sparkles, and pouts based on what you say.
- **Instant Karaoke or Gaming Mode:** Tap **`X`** to hand Maya a microphone for karaoke roleplay, or **`Z`** for her gaming controller pose, then drop a message in chat to see her react.
- **Custom AI Choreography:** Rename expression labels inside the **Expression Inspector (`Ctrl+2`)** (for example, tying `cw` or `fz` to specific trigger moods or story cues), and watch the LLM naturally weave those cues into conversation.
- **One-Click Puppet Mode:** Turn on **Mic sync**, hit **`H`** for **OBS Clean Mode**, and bring Maya to life with your own voice in seconds.

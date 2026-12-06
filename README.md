# Maya Live2D Studio

Maya is a witch VTuber you can talk to in your browser. Type a message or use your mic and watch her react with expressions, props, and lip-sync. **Demo Witch** is ready to go with zero API keys.

## Watch the walkthrough

[![Play the Maya Studio Chrome walkthrough](docs/maya-studio-walkthrough.jpg)](docs/maya-studio-walkthrough.mp4)

[Watch or download the 30-second Chrome walkthrough (MP4)](docs/maya-studio-walkthrough.mp4). The captions show what to click for demo chat, expressions, camera framing, OBS Clean Mode, Settings, and Quick action.

## Get it running

Install Node.js **20.19+ on Node 20 or 22.12+**, then run these commands from the project folder.

```bash
npm install
npm run dev
```

Open [localhost:5173](http://localhost:5173/) or the URL Vite prints. Use a WebGL-capable browser. Chrome or Edge is the best starting point if you want browser speech recognition.

## Your first session

| Want to… | Do this |
| --- | --- |
| Chat with Maya | Click **Show me some magic** or type in **Message Maya** and press **Enter**. The reply shows which expression Maya picked. |
| Talk hands-free | Hold **Talk** or **Space** to speak, then release to send. Click **VAD** for hands-free listening or **Mic sync** to test mouth movement from your mic. Chrome or Edge may ask for mic access. |
| Change Maya’s look | Open **Expressions** to try star eyes, a little ghost, or the microphone pose. Open **Expression Inspector** to adjust the next activation’s blend or rename a label. |
| Set up a stream shot | Pick a preset under **Camera**, then drag to pan or scroll to zoom. Choose **View → Chroma green** and hit **H** for a clean OBS capture. Hit **H** again to bring the controls back. |
| Change AI, voice, or performance | Open **Studio → Studio Configuration**. Keep **Demo Witch** for a quick start or enter your own Gemini, OpenAI, or Anthropic key. Choose browser speech, OpenAI Audio, or ElevenLabs under **Voice & Lip-Sync**. Switch to **4096px Safe** if the stage struggles with 8K textures. |
| Save your setup | Use **Studio → Export Studio Profile** and import the JSON when you want that setup back. API keys stay out of the profile and are stored in your current browser. |

**Handy keys** · `Ctrl+K` search commands · `Ctrl+1` chat dock · `Ctrl+2` expression inspector · `Ctrl+M` hands-free · `M` mute · `Esc` skip speech or close a dialog · `0` reset expressions

## What’s under the hood

**React 19 + TypeScript** handle the UI. **Vite + Tailwind CSS** handle the build and styles. **PixiJS + Live2D Cubism 4** render Maya and her 12 expression layers. **Web Speech + Web Audio** handle transcription, browser voice, and lip-sync.

A typed or spoken message goes to [the demo responder or selected AI provider](src/ai/aiClient.ts). Its reply carries an expression and an intensity. The [Live2D stage](src/live2d/Live2DStage.tsx) blends the expression while the [voice pipeline](src/voice/VoicePipeline.ts) speaks the reply. The demo’s text replies work without provider credentials. Browser voice and recognition depend on the device and available browser services.

## Build and check

```bash
npm run build
npm run preview
npm run lint
```

For a quick browser check, send a demo prompt, toggle a prop, pick a camera preset, enter and exit Clean Mode, and export and re-import a profile.

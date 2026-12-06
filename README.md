# Maya Live2D Studio

A witch VTuber who talks back. Give Maya a line and watch her eyes, expressions, and voice change with the conversation. Then frame the shot, summon a prop, or set up a green screen for OBS. It all runs in your browser.

![Maya Live2D Studio showing Maya with heart-shaped eyes, a glowing magic staff, and a microphone](docs/maya-studio-preview.png)

## Get started

Use **Node.js 20.19+ on the 20.x line or Node.js 22.12+** and a browser with WebGL. Chrome or Edge is a good starting point for voice controls.

```bash
npm install
npm run dev
```

Open [localhost:5173](http://localhost:5173/) or the address Vite prints. Choose **Show me some magic** in the chat to see Maya reply and react. **Demo Witch** works without an API key.

## Make the studio yours

| Try this | Where to go |
| --- | --- |
| **Chat or talk** | Type into **Message Maya** or hold **Talk** while you speak. Use **VAD** for hands-free listening, or **Mic sync** to see how Maya’s mouth responds to your microphone. |
| **Give Maya a look** | Open **Expressions** for star eyes, the magic staff, a little ghost, and more. Use the **Expression Inspector** to change the blend intensity or rename a label for the AI. |
| **Frame the scene** | Pick a **Camera** preset, then drag to pan or scroll to zoom. For OBS, choose **View → Chroma green** and click **Clean**. Click **Show HUD** to bring the controls back. |
| **Pick a voice or AI** | In **Studio → Studio Configuration**, choose Gemini, OpenAI, or Anthropic with your own API key. **Voice & Lip-Sync** offers browser speech, OpenAI Audio, and ElevenLabs. Try **4096px Safe** in **8K & Physics** if 8K textures make the stage sluggish. |
| **Save your setup** | Export a JSON profile from the **Studio** menu and import it later to bring back your preferences. Provider keys stay in your browser and are excluded from exports. |

**Shortcuts** · `Ctrl+K` quick actions · `Ctrl+2` expression inspector · `M` mute · `Esc` skip speech · `H` toggle Clean Mode

## How it works

React and TypeScript power the studio UI, with Vite and Tailwind CSS for the build and styles. PixiJS and Live2D Cubism 4 render Maya and her 12 expression layers. Web Speech and Web Audio handle browser voice features and lip-sync.

A typed message or voice transcript goes to the [demo responder or selected AI provider](src/ai/aiClient.ts). Maya’s reply includes an expression and its intensity so the [Live2D stage](src/live2d/Live2DStage.tsx) can react while the [voice pipeline](src/voice/VoicePipeline.ts) plays the response.

## Build and check

```bash
npm run build
npm run preview
npm run lint
```

For a quick check, send a demo prompt, toggle a prop, choose a camera preset, and try Clean Mode. Export and re-import a studio profile to confirm your preferences come back.

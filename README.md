# Maya Live2D Studio

Maya is a browser-based Live2D witch VTuber. Start a conversation and watch her react with expressive eyes, props, and lip-sync. When you’re ready to stream, frame the shot, switch to a green screen, and hide the studio controls for OBS.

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
| **Chat or talk** | Type into **Message Maya**, or hold **Talk** while you speak and release to send. Use **VAD** for hands-free listening or **Mic sync** to test mouth movement with your microphone. |
| **Give Maya a look** | Open **Expressions** for star eyes, the magic staff, a little ghost, and more. Use the **Expression Inspector** to change the blend intensity or rename a label for the AI. |
| **Frame the scene** | Pick a **Camera** preset, then drag to pan or scroll to zoom. For OBS, choose **View → Chroma green** and click **Clean**. Click **Show HUD** to bring the controls back. |
| **Pick a voice or AI** | In **Studio → Studio Configuration**, choose Gemini, OpenAI, or Anthropic with your own API key. **Voice & Lip-Sync** offers browser speech, OpenAI Audio, and ElevenLabs. Try **4096px Safe** in **8K & Physics** if 8K textures make the stage sluggish. |
| **Save your setup** | Export a JSON profile from the **Studio** menu and import it later to bring back your preferences. Provider keys stay in your browser and are excluded from exports. |

**Shortcuts** · `Ctrl+K` quick actions · `Ctrl+1` conversation dock · `Ctrl+2` expression inspector · `Ctrl+M` hands-free listening · `M` mute · `Esc` skip speech · `H` toggle Clean Mode

### Voice, providers, and privacy

Demo Witch generates text replies locally and needs no API key. Browser speech recognition depends on microphone permission, browser support, and the browser’s speech service. If voice input is unavailable, use the chat box.

For cloud AI or cloud text-to-speech, your browser sends the relevant text and credentials directly to the provider you selected. Provider keys are saved in this browser’s local storage and excluded from studio profile exports.

## How it works

React and TypeScript power the studio UI, with Vite and Tailwind CSS for the build and styles. PixiJS and Live2D Cubism 4 render the [bundled Maya model](public/models/maya/maya.model3.json) and its 12 expression layers. Web Speech and Web Audio handle voice features and lip-sync. The studio runs in the browser without a separate application server.

A typed message or voice transcript goes to the [demo responder or selected AI provider](src/ai/aiClient.ts). Maya’s reply includes an expression and its intensity so the [Live2D stage](src/live2d/Live2DStage.tsx) can react while the [voice pipeline](src/voice/VoicePipeline.ts) plays the response.

## Build and check

```bash
npm run build
npm run preview
npm run lint
```

For a quick check, send a demo prompt, toggle a prop, choose a camera preset, and try Clean Mode. Export and re-import a studio profile to confirm your preferences come back.

See the [QA report](docs/QA-REPORT.md) for browser results, fixes verified in the local working copy, and the checks still open.

# Maya Virtual Assistant

Maya is a browser-based AI assistant you can talk to or type to. Try a conversation without an API key, or connect your preferred AI provider and choose a voice. The animated model is included as a demo so you can see how the assistant’s replies drive expressions and lip-sync.

![The Maya Virtual Assistant demo avatar, shown with heart-shaped eyes, a glowing staff, and a microphone](docs/maya-studio-preview.png)

[Download the preview as a JPEG](https://raw.githubusercontent.com/YogendraChukka01/Maya-virtual-Assistant/main/docs/maya-studio-preview.jpg). If the image opens in your browser, right-click it and choose **Save image as**. It’s a still screenshot you can use as a visual reference. The interactive demo avatar comes with the project files.

## Download and run Maya

1. [Download the project ZIP](https://github.com/YogendraChukka01/Maya-virtual-Assistant/archive/refs/heads/main.zip), or choose **Code → Download ZIP** on GitHub. Unzip the file and open a terminal in the extracted folder containing `package.json`.
2. Use **Node.js 20.19+ on the 20.x line or Node.js 22.12+**. Run the commands below to install dependencies and start the local server.

   ```bash
   npm install
   npm run dev
   ```

3. Open [localhost:5173](http://localhost:5173/) or the address shown in the terminal. Keep the terminal running while you use Maya. Use Chrome or Edge for the browser voice controls.

## Use the assistant

1. **Try a reply.** In **Conversation**, click **Show me some magic** or type a message in **Message Maya** and press **Enter**. **Demo Witch** uses preset reactions and works without an API key. Try “Let us play a game together” to see the demo avatar switch poses.
2. **Talk instead of typing.** Hold **Talk**, speak, and release. Allow microphone access if the browser asks. Click **VAD** to keep listening hands-free. Click **Mute** to silence replies or **Skip** to stop the current one.
3. **Connect an AI provider.** Open **Studio → Studio Configuration → AI & Persona**, choose **Gemini**, **OpenAI**, or **Anthropic**, and enter a key for that provider. Under **Voice & Lip-Sync**, pick browser speech, OpenAI Audio, or ElevenLabs.

### Explore the preview controls

| Try this | Where to go |
| --- | --- |
| **Explore the demo avatar** | Open **Expressions** to try different reactions and props. Use the **Expression Inspector** to change the blend intensity or rename a label for the AI. |
| **Frame the preview** | Pick a **Camera** preset, drag to pan, or scroll to zoom. For an optional OBS capture, choose **View → Chroma green** and click **Clean**. Click **Show HUD** to restore the controls. |
| **Test lip-sync** | Click **Mic sync** in the Conversation dock and speak to test how the demo avatar’s mouth moves. Click it again to stop the test. |
| **Lighten the graphics load** | If the avatar is sluggish, open **Studio Configuration → 8K & Physics** and enable **4K texture downscale**. |
| **Save your setup** | Export a JSON profile from the **Studio** menu and import it later to bring back your preferences. Exported profiles exclude API keys. |

**Shortcuts** · `Ctrl+K` quick actions · `Ctrl+1` conversation dock · `Ctrl+2` expression inspector · `Ctrl+M` hands-free listening · `M` mute · `Esc` skip speech · `H` toggle Clean Mode

### Voice, providers, and privacy

Demo Witch generates text replies locally and needs no API key. Browser speech recognition depends on microphone permission, browser support, and the browser’s speech service. If voice input is unavailable, use the chat box.

For cloud AI or cloud text-to-speech, your browser sends the relevant text and credentials directly to the provider you selected. Provider keys are saved in this browser’s local storage and excluded from studio profile exports.

## How it works

React and TypeScript power the interface, with Vite and Tailwind CSS for the build and styles. PixiJS and Live2D Cubism 4 render the [demo model](public/models/maya/maya.model3.json) and its 12 expression layers. Web Speech and Web Audio handle voice features and lip-sync. The app runs in the browser without a separate application server.

A typed message or voice transcript goes to the [demo responder or selected AI provider](src/ai/aiClient.ts). Maya’s reply includes an expression and its intensity so the [Live2D stage](src/live2d/Live2DStage.tsx) can react while the [voice pipeline](src/voice/VoicePipeline.ts) plays the response.

## Build and check

```bash
npm run build
npm run preview
npm run lint
```

For a quick check, send a demo prompt, toggle a prop, choose a camera preset, and try Clean Mode. Export and re-import a studio profile to confirm your preferences come back.

See the [QA report](docs/QA-REPORT.md) for browser results, fixes verified in the local working copy, and the checks still open.

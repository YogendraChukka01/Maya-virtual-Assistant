# Maya Live2D Studio

Real-time interactive AI VTuber web application built with React, TypeScript, Tailwind CSS, PixiJS, and Live2D Cubism 4.

## Features

- **Live2D Cubism 4 Stage:** Full-bleed WebGL canvas with Cubism physics, looping idle animation, procedural eye blinking, cursor eye-and-head tracking, pan/zoom camera presets, and an optional 4096px texture downscale mode for lower-VRAM devices.
- **Real-Time Audio Lip-Sync:** Web Audio API AnalyserNode (ftSize = 256) driving ParamMouthOpenY and ParamMouthForm in real time, including live microphone lip-sync testing (Mic sync).
- **Voice & Text Chat:** Text chat, Push-to-Talk (Space), and hands-free VAD speech recognition (Web Speech API), paired with Web Speech, OpenAI Audio, or ElevenLabs TTS and a **Skip** control.
- **AI Emotion Routing & Expression Inspector:** Includes an offline **Demo Witch** mode plus **Google Gemini**, **OpenAI**, and **Anthropic** integrations returning structured JSON (eply, expression, intensity) mapped across 12 expressions, props, and poses.
- **Studio Controls:** Top menu bar, Ctrl + K Command Palette, export/import .json studio profiles, backdrop themes (Studio dark, Cozy room, Chroma green), and one-key **OBS Clean Mode** (H).

## Getting Started

`ash
npm install
npm run dev
`

Open http://localhost:5173/ in your browser.

## Production Build

`ash
npm run build
`

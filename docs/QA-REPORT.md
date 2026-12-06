# Maya Virtual Assistant QA report

**Reviewed December 6, 2026.** The browser results below come from the local production preview tested in Chrome on Windows. The build and automated tests were rerun in the local working copy with Node.js 26.13.1. GitHub’s `main` contains the English guide, screenshot, and this report. The application changes and regression test file described below are still local.

## Browser results

| Area | Observed result |
| --- | --- |
| Live2D rendering | Maya rendered in both 8192px Native and 4096px Safe modes. The production console was clear during the final check. FPS varied during testing. Performance benchmarking remains open. |
| Demo chat and dock | All four quick prompts, text submission with Send and Enter, clearing the conversation, and collapsing, expanding, or hiding the dock worked. |
| Expressions | All 12 layers activated. Mutually exclusive eye expressions and hand poses switched as expected. Reset, label editing, and keyboard activation worked. |
| Camera and OBS | Full Body, Waist Up, Face Close-Up, zoom, reset, drag and scroll, backdrop selection, and entering and exiting OBS Clean Mode worked. Verification covered the browser’s clean view. An OBS recording was outside the test. |
| Configuration and layout | The three Settings tabs opened. The provider and voice settings displayed their expected controls. Physics, idle motion, blinking, tracking, and telemetry toggles changed state. The mobile menu and command palette worked at 375 px in Chrome. |
| Studio profiles | Export produced JSON with no API keys. A valid import restored the expected label, intensity, and mute setting. An invalid import showed an error and preserved the existing settings in the corrected local build. |
| Voice controls | Skip and Mute stopped active browser speech. Mic Sync and VAD could be turned on and off. This check covered control state and speech interruption. |
| Cloud configuration | Gemini, OpenAI, and Anthropic displayed their specific missing-key messages. OpenAI Audio and ElevenLabs exposed their configuration fields. |

## Findings and local fixes

- **Renderer compatibility.** The Live2D adapter expects PixiJS 6. The local build uses PixiJS 6 and rendered without the earlier renderer warning. Splitting the production bundle reduced its largest minified JavaScript chunk from about 1,539 kB to 499 kB. Those figures are individual chunk sizes.
- **Chat and shortcuts.** Collapsing the dock now hides the composer. Clearing the conversation prevents an older in-flight reply from reappearing. Demo keyword matching and the singing prompt were corrected.
- **Voice lifecycle.** Push-to-talk collects one transcript for release. Cancelling playback leaves the next response’s speech state intact. VAD stops retrying after a fatal recognition error, and mic analysis is separate from audio playback.
- **Profiles and accessibility.** Import validates the complete file before applying settings and ignores credential fields. Expression toggles and mobile menu controls have accessible names or states.

## Build and verification gaps

| Check | Status |
| --- | --- |
| Local production build | `npm run build` passed. |
| Local automated regression tests | **5 passed** using `node --experimental-strip-types --test tests/studio.test.mjs`. Coverage includes profile validation, demo routing, push-to-talk assembly, VAD denial, and speech cancellation. |
| Lint | Blocked by Windows Application Control when Oxlint tried to load its native binding. |
| End-to-end microphone and capture | Speech recognition accuracy, live microphone lip-sync quality, an OBS capture, and voice behavior on physical mobile devices still need verification. |
| Authenticated cloud AI and speech | Successful calls with real credentials to Gemini, OpenAI, Anthropic, OpenAI Audio, and ElevenLabs still need verification. |
| Published application code | The Chrome results and fix list apply to the corrected local working copy. The published application still needs a fresh verification when those changes reach GitHub. |

GitHub lists no hosted demo or repository license. The README directs readers to run the studio locally. Licensing terms for the code and bundled assets have yet to be documented.

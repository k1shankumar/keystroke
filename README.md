# Keystroke

Practice typing on a 3D mechanical typewriter. Watch the keys depress and the carriage advance as you type, then review your speed, accuracy and mistakes.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="previews/night.png">
  <img src="previews/desktop.png" alt="Keystroke typing test with a vintage typewriter, a three-line prompt and adjustable desk lighting" width="100%">
</picture>

[Daylight](previews/desktop.png) · [Lamplight](previews/night.png) · [Mobile daylight](previews/phone.png) · [Mobile lamplight](previews/night-phone.png) · [Typing sound sample](previews/typing.wav)

The [Blood engine](engine/lib.blood) runs in the browser through WebAssembly. Three.js renders the typewriter, and Web Audio synthesizes each keystroke locally.

## Run locally

Use Node.js 22.12 or later with npm. From this folder, run

```sh
npm ci
npm run dev
```

Open the address Vite prints. The prebuilt `public/engine.wasm` is included, so the browser app can run without installing a compiler. For a production build, run `npm run build` and serve `dist/` at the site root over HTTP. Use `npm run preview` to try that build locally.

## Practice

- Select a duration, a word count, an English quote, or a custom passage. Timed and word-count tests offer English, Spanish, French and German word lists, plus punctuation and numbers.
- Type the first character to begin. On touch devices, tap the prompt to show the system keyboard. With WebGL 2 you can also press the typewriter keys. Browsers without WebGL 2 display a still rendered from the same model.
- Backspace erases a character. Ctrl or Option with Backspace erases a word. Tab followed by Enter restarts the test.
- Escape pauses a running test or opens settings when idle. Clicking the timer also pauses the test.
- Results show word speed, raw speed, accuracy and an error breakdown. Five characters count as one word. A word with an uncorrected error earns no speed credit. Raw speed counts input still present. Accuracy records all attempts, including corrected mistakes and skipped letters. Speed uses a one-second minimum to avoid spikes on the first keystroke.
- This browser stores preferences and the latest 100 completed results. Personal bests compare results with the same test label in that history. Custom passages and typed characters stay in memory for the session. No account or network service is required.

## Desk and lighting

Use the moon or sun in the toolbar to switch between the same desk in [daylight](previews/desktop.png) and [lamplight](previews/night.png). Choose a typewriter finish in Settings. Day and night remember separate finishes, starting with Vermilion and Onyx respectively.

The sliders beneath the typewriter adjust the brightness, beam angle and color of the light on the page. The lamp button switches it on or off. The sliders support arrow keys, Home and End.

With WebGL 2, keys depress while held. A metal typebar strikes the platen and the carriage advances. Spaces move the carriage without striking the paper. The ribbon reels turn as letters print. The system's reduced motion preference disables the spring animation.

[Desk artwork and image prompts](previews/artwork.md)

## Develop and verify

[Blood](https://github.com/anomalyco/blood) 0.0.25 is pinned in `engine/package.blood`. Rebuilding the module requires Blood on PATH, a Clang toolchain with the wasm32 target and wasm-ld. On Apple Silicon the build script picks up Homebrew's llvm and lld automatically.

| Command | What it does |
| --- | --- |
| `npm test` | Runs native Blood tests, checks and lint |
| `npm run wasm` | Rebuilds the browser module from `engine/lib.blood` |
| `npm run build` | Type-checks the app and bundles the existing module with Vite |
| `npm run e2e` | Runs Playwright against the production build in local Chrome |
| `npm run verify` | Runs all four steps in order |

After changing the 3D model, run `node scripts/posters.mjs` with Vite listening at http://localhost:5173/ to regenerate the loading and fallback images.

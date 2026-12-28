# Cuemark

Ask a film for its best moments. Your own AI reads the script, looks at the frames, marks the clips on the timeline, and cuts them to MP4.

![Cuemark playing a vertical clip, with three clips cued on the film strip](docs/cuemark.jpg)

There is no server. The chat is [AI Connect](https://github.com/tensorpass/aiconnect), so answers run on the visitor's own ChatGPT, Claude or Gemini plan, and the tools it calls run in the page. The video never leaves the browser: the AI receives the script and the stills it asks to see.

## Try it

```bash
npm install
npm run dev
```

The sample is *Tears of Steel*. **Open your own film** takes any MP4, MOV, WebM or MKV, with an `.srt` beside it if you have one. To chat, add [AI Wallet](https://chromewebstore.google.com/detail/ai-wallet/gkmgamdkmlidbjfmheeghkcjdofdafge) or sign in with OpenRouter. With a [site key](https://github.com/tensorpass/aiconnect#the-site-key) in `.env.local`, visitors get free answers with no sign in:

```
VITE_TENSORPASS_SITE_KEY=tpk_...
```

No AI at hand? Click a line of the script, shift click another, and mark the clip yourself.

## How it works

| File | What it does |
| --- | --- |
| `src/tools.ts` | The seven tools, as a `ToolSource` that runs in the page. |
| `src/clips/clips.ts` | What a clip is, and the rule for cuts. |
| `src/clips/clipStore.ts` | The clips. The buttons and the AI change them through the same functions. |
| `src/clips/render.ts` | Cuts, crops and captions a clip with WebCodecs, through [Mediabunny](https://mediabunny.dev). |
| `src/film/frames.ts` | Decodes stills for the AI and the timeline without touching the player. |
| `src/ui/BenchView.tsx` | The page, and the `AiChatInline` module with its approval rules. |

Four decisions worth knowing:

1. **Tools in the page, no MCP server.** They act on what the visitor is looking at, and `ToolSource` takes any object with `listTools` and `callTool`.
2. **A cut never lands inside a spoken line.** Models pick rough times. `snap` moves a cut to the edge of the line, and the tool's result tells the model where it landed.
3. **The AI can see.** `look_at_frames` returns images in the tool result, so it can find a scene with no dialogue and aim a vertical crop. A model that reads no images gets the stretches without speech instead, and the visitor aims the crop with a slider.
4. **Marking runs at once, saving asks.** A mark is undone with a click. Removing clips and downloading files wait on an approval card.

## Limits

- Export needs a browser that encodes H.264 with WebCodecs, such as current Chrome, Edge or Safari.
- A vertical crop holds still for the whole clip. It does not follow someone who walks across the frame.
- A turn runs six steps at most, the default of `useAiChat`, so the tools take lists instead of one clip or frame at a time.

## Tests

```bash
npm test        # the cutting rule, the subtitle reader and the tools
npm run build
npm run e2e     # the whole page in Chrome, up to a real MP4 checked with ffprobe
```

The browser tests replace AI Wallet with a played one, so they cover the page, the SDK's tool loop and the approval cards. They do not cover how well a real model chooses.

## Credits

*Tears of Steel* is (CC) Blender Foundation, [mango.blender.org](https://mango.blender.org), under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). It is re-encoded here at a smaller size. The code is MIT.

AI models used: Claude Opus 5.6 wrote code, tests and text.

<div align="center">

# ✦ NOVA AI

**Your intelligence, amplified.**

A responsive, dark futuristic assistant workspace.

![Next.js](https://img.shields.io/badge/Next.js-14-000000?logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![Status](https://img.shields.io/badge/status-frontend_demo-e2af6c)

![NOVA AI welcome screen](docs/screenshot.png)

</div>

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Current scope

- Chat workspace with local conversation history, search, copy and delete
- Command palette (`Ctrl` / `Cmd` + `K`)
- Prompt library with 12 starting points
- Image and code studios that help you write a prompt
- Four accent colors, compact layout, and settings that are remembered
- Status screen for future Windows computer access

**This is a frontend demo, not an AI integration.** Conversations and settings are stored only in your browser's local storage. The UI does not fabricate assistant responses, generate images, run code, capture your screen, or control your computer. Features that need a provider are marked as unavailable.

## Connecting a real AI provider

Add a server-side Next.js route (for example, `app/api/chat/route.ts`) that validates requests, applies rate limits and authorization, and calls the selected provider from the server. Keep credentials in server-only environment variables (for example, `AI_PROVIDER_API_KEY`) and never prefix secrets with `NEXT_PUBLIC_` or send them to client components. Configure local secrets in `.env.local` and exclude that file from version control. The frontend should only call your own server route; do not call a provider directly from the browser.

Before enabling image generation, code execution, or computer access, implement separate server-side integrations with explicit consent, permissions, abuse controls, and clear user-facing status.

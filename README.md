# FrontMK Mail

Frontend do webmail de recebimento FrontMK, com migração gradual para React + TypeScript + Vite.

## Segurança e migração

O Worker ativo, o recebimento de mensagens, D1, R2, regras de e-mail e domínio devem permanecer intactos até a nova interface ser integrada e validada. Este repositório começa pelo frontend; não substitui nem migra o backend automaticamente.

## Stack planejada

- React, TypeScript e Vite
- Tailwind CSS, Sass e CSS moderno: Grid, Flexbox e Container Queries
- Framer Motion, GSAP e Web Animations API
- Web Components para componentes independentes
- Canvas 2D/WebGL para efeitos opcionais com fallback
- Web Workers para processamento pesado
- Service Worker e IndexedDB para offline limitado
- Web Crypto API para criptografia no navegador
- SSE/WebSocket conforme suporte real do backend Cloudflare

## Segurança

Não guardar tokens em `localStorage`. Preferir cookies `HttpOnly`, `Secure` e `SameSite` emitidos pelo backend. Não colocar conteúdo de e-mail sensível em cache offline sem proteção explícita. Segredos ficam somente em Cloudflare Secrets/Bindings.

## Desenvolvimento

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

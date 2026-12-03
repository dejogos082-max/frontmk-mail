# FrontMK Mail — production architecture

Webmail de recebimento com frontend React + TypeScript + Vite e backend Cloudflare Workers, D1 e R2. O layout parte do protótipo `caixa-postal-demo.zip`: sidebar, pastas, lista, estrelas, leitura e painel de rascunho. A aplicação real usa API autenticada, não dados de demonstração.

## Stack integrada

- React + TypeScript + Vite (SPA e build otimizado)
- Tailwind CSS + Sass; Grid, Flexbox e Container Queries
- Framer Motion, GSAP e Web Animations API
- Canvas 2D e WebGL para efeitos visuais leves
- Web Component `mail-nav`
- Web Worker para busca local
- Service Worker para cache do shell e IndexedDB para metadados offline cifrados
- Web Crypto API (AES-GCM local; tokens de sessão com hash no D1)
- SSE autenticado para avisos de atualização; polling de fallback
- Cloudflare Worker API, D1, R2 e handler de Email Routing via PostalMime

## Estado atual

O código está no branch `production-implementation` e em um Pull Request **draft**. Ainda não foi publicado no domínio e não substitui o Worker atual. A configuração D1/R2 é intencionalmente de staging. Não aponte o Email Routing atual para este Worker antes de testes de aceitação.

## Preparar staging

1. Use Node.js 22.
2. Crie um D1 `frontmk-mail-staging` e um bucket R2 `frontmk-mail-staging`.
3. Substitua `REPLACE_WITH_STAGING_D1_ID` em `wrangler.toml` pelo ID do D1 de staging.
4. Configure `APP_ORIGIN` para a URL do Worker de staging.
5. Instale dependências e aplique `migrations/0001_initial.sql` no D1 de staging.
6. Provisione a conta de teste pelo script `scripts/create-user.mjs` (requer Wrangler autenticado).
7. Execute `npm run typecheck` e `npm run build`; depois teste login, receber mensagem, MIME, anexos, estrela, lixeira, SSE e modo offline.

## Comandos

```bash
npm install
npm run dev
npm run typecheck
npm run build
npm run deploy
```

## Segurança

- Cookie `HttpOnly; Secure; SameSite=Lax`; token aleatório de 256 bits, armazenado no D1 somente como SHA-256.
- Senhas com PBKDF2-SHA-256, 310.000 iterações e salt aleatório.
- Origem verificada em mutações; API não habilita envio externo.
- Corpo MIME original e anexos ficam no R2; API verifica ownership antes de servir anexos.
- Cache offline não guarda corpo de e-mail: somente metadados cifrados com AES-GCM e chave não exportável local.
- Para produção pública, habilitar rate limiting por IP/conta e proteção contra abuso antes de provisionar usuários.
- Segredos não devem ser commitados. Não use o banco/bucket ativos como staging.

## Limitações ainda a validar

A interpretação MIME e compatibilidade do handler Email Routing devem ser verificadas em staging com e-mails reais, incluindo multipart, HTML e anexos. SSE em Cloudflare pode encerrar conexões longas; o cliente reconecta e usa polling de fallback. A UI de anexos e recuperação de senha ainda precisam ser completadas antes de abrir o serviço a usuários finais.

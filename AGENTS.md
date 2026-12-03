# Regras obrigatórias para o Google AI Studio — FrontMK Mail

Antes de editar qualquer arquivo, leia este documento por completo. O objetivo autorizado é **modernizar o layout e a experiência visual do frontend**, mantendo o backend e todas as funcionalidades atuais intactos.

## Regra principal
Trabalhe como designer/engenheiro de frontend. Não faça refatoração de backend nem mudanças de arquitetura. Se uma melhoria visual exigir alterar backend, API, banco, autenticação, infraestrutura ou contrato de dados, **pare e peça autorização**. Não improvise uma solução que possa quebrar o serviço.

## Arquivos e áreas que não pode modificar
Sem autorização explícita do proprietário, não edite, mova, renomeie, apague ou reescreva:

- `worker/**` — Cloudflare Worker, rotas, lógica de recebimento e processamento de e-mails, APIs e handlers.
- `migrations/**` — migrações e estrutura do D1.
- `wrangler.toml` e `wrangler.production.toml` — bindings, configuração Cloudflare, cron, ambientes e deploy.
- `.github/workflows/**` — CI/CD, deploy, migrações e smoke tests.
- Configurações de produção, DNS, domínios, regras de Email Routing, D1, R2, secrets ou variáveis de ambiente.
- Qualquer código que processe e-mails recebidos, autenticação, sessão, autorização, upload/download de anexos, armazenamento ou limpeza/expiração de arquivos.

Não altere `package.json`, lockfiles, scripts de build, Vite, TypeScript, Tailwind ou dependências apenas para facilitar o design. Se uma dependência for realmente indispensável, explique e peça autorização antes.

## Contratos e comportamentos que devem permanecer iguais
- Preserve todas as URLs/rotas da API, métodos HTTP, headers, payloads, respostas, nomes de campos e códigos de erro.
- Preserve login, cadastro, sessão, logout, permissões e proteção de rotas.
- Preserve a conexão atual com o backend, D1 e R2. Não substitua por Firebase, Supabase, outro serviço ou backend novo.
- Preserve recebimento e atualização da caixa de entrada, abertura de mensagens, marcar como lida, exclusão/ações existentes, anexos e seus links.
- Preserve visualização segura e download de anexos, incluindo imagens, áudio, vídeo, PDF e arquivos genéricos.
- Preserve refresh/SSE/polling existente e seu comportamento; não aumente intervalos nem remova atualização em tempo real.
- Não remova telas, botões, menus, estados, validações ou funcionalidades existentes. Não substitua fluxos funcionais por protótipos.
- Não introduza dados falsos, mensagens fictícias, mocks, placeholders que pareçam conteúdo real, nem handlers vazios em funcionalidades conectadas ao backend.
- Não altere limites, regras de retenção, expiração de anexos ou lógica de limpeza.
- Não exponha tokens, secrets, cookies, credenciais ou dados privados no frontend, logs, commits ou documentação.

## O que pode modificar
Priorize mudanças visuais e de apresentação no frontend existente:
- CSS, estilos, classes, espaçamento, tipografia, cores, bordas, sombras, ícones e responsividade.
- Layout de páginas, cabeçalho, navegação, sidebar, lista de e-mails, painel de leitura e cartões de anexos.
- Componentes visuais React existentes, mantendo suas props, estado, eventos e integração com as funções/serviços atuais.
- Estados de carregamento, vazio, erro e seleção, desde que continuem representando os estados reais do app.
- Melhorias de acessibilidade visual e interação sem alterar o contrato funcional.

Se precisar criar componentes, mantenha-os presentacionais e reutilize os dados e callbacks existentes. Não duplique lógica de API em componentes de UI.

## Processo obrigatório
1. Inspecione o frontend e identifique como cada tela se conecta aos serviços existentes antes de alterar.
2. Faça mudanças pequenas e focadas em UI; não reescreva o aplicativo inteiro nem substitua arquivos grandes sem necessidade.
3. Mantenha o diff restrito ao frontend visual. Se tocar em arquivo com lógica de API, altere somente o necessário para apresentação e preserve integralmente as chamadas e contratos.
4. Não altere o branch de produção, não faça deploy e não execute migrações.
5. Ao terminar, execute os scripts de validação já existentes no projeto, especialmente typecheck e build. Não modifique scripts para esconder erros.
6. Informe quais arquivos foram alterados e confirme que backend, API, banco, Worker, Cloudflare config e workflows não foram modificados.
7. Se encontrar erro preexistente ou uma mudança fora do escopo necessária, pare, explique e solicite autorização.

## Critério de conclusão
O layout deve ficar visualmente melhor e responsivo, mas login, recebimento de e-mails, atualização da inbox, leitura de mensagens e anexos devem continuar funcionando exatamente como antes. **A aparência pode mudar; o comportamento e a infraestrutura não.**

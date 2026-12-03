# FrontMK Mail

Webmail próprio de recebimento, hospedado em Cloudflare Workers, D1 e R2. O serviço não é um cliente Gmail e não envia e-mails externos.

## Produção

- Webmail: https://mail.frontmk.online
- Worker de produção: \`frontmk-mail-web\`
- Banco de dados: D1 \`frontmk-mail\`
- Armazenamento: R2 \`frontmk-mail-storage\`
- Domínios habilitados: \`cysmk.online\`, \`frontmk.online\`, \`expressbeauty.online\`, \`ironvalecraft.shop\`

## Cadastro e login

O usuário cria a própria conta na tela **Criar conta**:

1. Escolhe um alias e um domínio habilitado.
2. Informa um e-mail secundário e uma senha (mínimo 10 caracteres).
3. Envia uma mensagem do e-mail secundário para \`verify@dominio\`, usando o assunto exato \`FrontMK Verify CODIGO\` mostrado na tela.
4. Após a mensagem ser recebida e validada, clica em **Já enviei — verificar** e entra com o endereço FrontMK e a senha.

A confirmação é feita por mensagem recebida no Cloudflare Email Routing; o serviço não depende de envio SMTP externo. O código expira em 15 minutos e possui limite de tentativas.

## Desenvolvimento e staging

Use Node.js 22.

\`\`\`bash
npm install
npm run typecheck
npm run build
\`\`\`

Staging: https://frontmk-mail-next.frontmk-rafael.workers.dev

O workflow \`.github/workflows/deploy-staging.yml\` aplica as migrações de staging, publica os assets e testa health/domínios/cadastro. O staging usa D1 e R2 separados.

## Produção

O workflow \`.github/workflows/deploy-production.yml\` publica somente a branch \`production\` ou pode ser iniciado manualmente. Ele aplica migrações aditivas em \`migrations/production\`, preserva as tabelas antigas para rollback, copia as contas/domínios/sessões/mensagens/anexos existentes e publica o Worker de produção.

Não remova as tabelas legadas nem o bucket R2 de produção: os objetos de mensagens existentes são reutilizados pelos registros migrados.

## Segurança e limitações

- Senhas são derivadas com PBKDF2-SHA-256; sessões usam token aleatório em cookie HttpOnly, Secure e SameSite=Lax.
- A senha nunca é exibida nem armazenada em texto simples.
- A verificação do e-mail secundário é realizada pelo remetente real da mensagem recebida.
- O webmail é somente de recebimento; composição salva rascunhos, mas envio externo permanece desativado.

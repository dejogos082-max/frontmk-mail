import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { gsap } from 'gsap';
import { api, type MailDomain, type RegisterResult } from '../lib/api';
import {
  AlertCircleIcon,
  CheckIcon,
  CopyIcon,
  LockIcon,
  MailIcon,
  MoonIcon,
  RefreshIcon,
  ShieldCheckIcon,
  SunIcon,
} from './Icons';
import { AmbientCanvas, WebGLAccent } from './MailEffects';
import { pulseFeedback } from './MessageTools';

type Mode = 'login' | 'register' | 'pending';

interface LoginProps {
  onLogin: (email: string, password: string) => Promise<void>;
  onCancel?: () => void;
  dark?: boolean;
  onToggleTheme?: () => void;
}

export default function Login({ onLogin, onCancel, dark = true, onToggleTheme }: LoginProps) {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [alias, setAlias] = useState('');
  const [domain, setDomain] = useState('');
  const [secondary, setSecondary] = useState('');
  const [confirm, setConfirm] = useState('');
  const [domains, setDomains] = useState<MailDomain[]>([]);
  const [domainsLoading, setDomainsLoading] = useState(false);
  const [domainsErr, setDomainsErr] = useState('');
  const [pending, setPending] = useState<RegisterResult | null>(null);
  const [pendingPassword, setPendingPassword] = useState('');
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const cardRef = useRef<HTMLElement>(null);

  const loadDomains = useCallback(async () => {
    setDomainsLoading(true);
    setDomainsErr('');
    try {
      const r = await api.domains();
      setDomains(r.domains);
      if (r.domains.length) {
        setDomain((prev) => prev || r.domains[0].domain);
      }
    } catch (e) {
      setDomainsErr(e instanceof Error ? e.message : 'Não foi possível carregar os domínios disponíveis.');
    } finally {
      setDomainsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDomains();
  }, [loadDomains]);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.fromTo(
      card,
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.24, ease: 'power2.out', clearProps: 'transform' }
    );
  }, []);

  function switchMode(next: Mode) {
    setMode(next);
    setErr('');
    setNotice('');
    if (next === 'register' && !domains.length && !domainsLoading) {
      void loadDomains();
    }
  }

  async function copyValue(field: string, value: string, target: HTMLElement) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      pulseFeedback(target);
      window.setTimeout(() => {
        setCopiedField((curr) => (curr === field ? null : curr));
      }, 1800);
    } catch {
      /* fallback: input remains selectable */
    }
  }

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    setErr('');
    setNotice('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await onLogin(email.trim(), password);
        return;
      }
      if (password !== confirm) {
        throw new Error('As senhas não coincidem.');
      }
      const r = await api.register(alias, domain, secondary, password);
      setPending(r);
      setPendingPassword(password);
      setEmail(r.email);
      setMode('pending');
      setNotice('Cadastro criado. Confirme o e-mail secundário para ativar a conta.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Falha na solicitação.');
    } finally {
      setBusy(false);
    }
  }

  async function checkVerification() {
    if (!pending) return;
    setErr('');
    setNotice('');
    setBusy(true);
    try {
      const r = await api.verificationStatus(pending.email, pendingPassword);
      if (r.active) {
        setEmail(r.email);
        setPassword(pendingPassword);
        setMode('login');
        setPending(null);
        setNotice('E-mail secundário confirmado. Agora entre na sua caixa de entrada.');
      } else {
        setErr(
          'Ainda não recebemos a mensagem de confirmação. Envie do e-mail secundário e tente novamente.'
        );
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Falha ao verificar.');
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (!pending) return;
    setErr('');
    setNotice('');
    setBusy(true);
    try {
      const r = await api.resendVerification(pending.email, pendingPassword);
      setPending({ ...pending, ...r });
      setNotice('Código renovado. O código anterior foi invalidado.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Falha ao gerar código.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <AmbientCanvas />
      <WebGLAccent />

      <main className="login-layout">
        <section className="login-showcase" aria-label="Sobre o FrontMK Mail">
          <div className="brand-lockup">
            <span className="brand-mark" aria-hidden="true">
              FM
            </span>
            <span className="brand-wordmark">
              FrontMK <b>Mail</b>
            </span>
          </div>

          <div className="showcase-copy">
            <h2>Recebimento direto, leitura focada.</h2>
            <p>
              Caixa postal própria para receber mensagens e anexos com clareza, pesquisa instantânea
              e controle total da sua conta.
            </p>
          </div>

          <ul className="showcase-points">
            <li>
              <span className="point-icon" aria-hidden="true">
                <MailIcon size={17} />
              </span>
              <div>
                <strong>Caixa de recebimento dedicada</strong>
                <span>Atualização contínua da entrada com suporte a rascunhos locais.</span>
              </div>
            </li>
            <li>
              <span className="point-icon" aria-hidden="true">
                <ShieldCheckIcon size={17} />
              </span>
              <div>
                <strong>Verificação por remetente real</strong>
                <span>Ativação de conta validada diretamente pelo endereço secundário.</span>
              </div>
            </li>
            <li>
              <span className="point-icon" aria-hidden="true">
                <LockIcon size={17} />
              </span>
              <div>
                <strong>Sessão protegida e anexos seguros</strong>
                <span>Visualização integrada para imagens, mídia, PDF e download direto.</span>
              </div>
            </li>
          </ul>
        </section>

        <section className="login-card" ref={cardRef} aria-label="Autenticação FrontMK Mail">
          <div className="login-card-top">
            <div className="login-brand-mobile">
              <span className="brand-mark" aria-hidden="true">
                FM
              </span>
              <span className="brand-wordmark">
                FrontMK <b>Mail</b>
              </span>
            </div>

            {onToggleTheme && (
              <button
                type="button"
                className="theme-toggle-btn"
                onClick={onToggleTheme}
                aria-label={dark ? 'Ativar tema claro' : 'Ativar tema escuro'}
              >
                {dark ? <SunIcon size={16} /> : <MoonIcon size={16} />}
                <span>{dark ? 'Claro' : 'Escuro'}</span>
              </button>
            )}
          </div>

          <div className="login-heading">
            <h1>
              {mode === 'pending'
                ? 'Confirme seu e-mail'
                : mode === 'register'
                  ? 'Criar endereço FrontMK'
                  : 'Entrar na sua conta'}
            </h1>
            <p className="muted">
              {mode === 'pending'
                ? 'Validação de propriedade pelo endereço secundário'
                : mode === 'register'
                  ? 'Escolha seu alias e um domínio habilitado para começar'
                  : 'Acesse sua caixa de entrada do FrontMK Mail'}
            </p>
          </div>

          {mode !== 'pending' && (
            <div className="tabs" role="tablist" aria-label="Modo de acesso">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                className={mode === 'login' ? 'active' : ''}
                onClick={() => switchMode('login')}
              >
                Entrar
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                className={mode === 'register' ? 'active' : ''}
                onClick={() => switchMode('register')}
              >
                Criar conta
              </button>
            </div>
          )}

          {err && (
            <div className="feedback-banner error" role="alert">
              <AlertCircleIcon size={16} />
              <span>{err}</span>
            </div>
          )}

          {mode === 'register' && domainsErr && !err && (
            <div className="feedback-banner error" role="alert">
              <AlertCircleIcon size={16} />
              <div className="feedback-banner-body">
                <span>{domainsErr}</span>
                <button
                  type="button"
                  className="inline-retry-btn"
                  disabled={domainsLoading}
                  onClick={() => void loadDomains()}
                >
                  <RefreshIcon size={13} />
                  <span>{domainsLoading ? 'Carregando…' : 'Tentar novamente'}</span>
                </button>
              </div>
            </div>
          )}

          {notice && (
            <div className="feedback-banner success" role="status">
              <CheckIcon size={16} />
              <span>{notice}</span>
            </div>
          )}

          {mode === 'pending' && pending ? (
            <div className="verification">
              <p>
                Envie uma mensagem do endereço secundário <strong>{pending.secondaryEmail}</strong>{' '}
                para confirmar a propriedade da conta.
              </p>

              <div className="copy-field">
                <label htmlFor="verify-to">Enviar para</label>
                <div className="copy-input-row">
                  <input id="verify-to" readOnly value={pending.verifyAddress} />
                  <button
                    type="button"
                    className="copy-btn"
                    onClick={(e) => void copyValue('to', pending.verifyAddress, e.currentTarget)}
                    aria-label="Copiar endereço de verificação"
                  >
                    {copiedField === 'to' ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
                    <span>{copiedField === 'to' ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>
              </div>

              <div className="copy-field">
                <label htmlFor="verify-subject">Assunto exato</label>
                <div className="copy-input-row">
                  <input id="verify-subject" readOnly value={pending.subject} />
                  <button
                    type="button"
                    className="copy-btn"
                    onClick={(e) => void copyValue('subject', pending.subject, e.currentTarget)}
                    aria-label="Copiar assunto exato"
                  >
                    {copiedField === 'subject' ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
                    <span>{copiedField === 'subject' ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>
              </div>

              <div className="codebox-wrap">
                <span className="codebox-label">Código de confirmação</span>
                <div className="codebox-row">
                  <div className="codebox">{pending.code}</div>
                  <button
                    type="button"
                    className="copy-btn"
                    onClick={(e) => void copyValue('code', pending.code, e.currentTarget)}
                    aria-label="Copiar código de confirmação"
                  >
                    {copiedField === 'code' ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
                    <span>{copiedField === 'code' ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>
              </div>

              <ol className="steps">
                <li>Abra o e-mail secundário que você informou no cadastro.</li>
                <li>Envie uma mensagem para o endereço acima com o assunto exato mostrado.</li>
                <li>Depois que a mensagem chegar, toque em “Já enviei — verificar”.</li>
              </ol>

              <div className="verification-actions">
                <button
                  type="button"
                  className="primary"
                  disabled={busy}
                  onClick={() => void checkVerification()}
                >
                  {busy ? 'Verificando…' : 'Já enviei — verificar'}
                </button>
                <div className="verification-secondary-row">
                  <button
                    type="button"
                    className="toolbtn"
                    disabled={busy}
                    onClick={() => void resend()}
                  >
                    Gerar novo código
                  </button>
                  <button
                    type="button"
                    className="toolbtn"
                    onClick={() => switchMode('login')}
                  >
                    Voltar ao login
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} className="auth-form">
              {mode === 'register' ? (
                <>
                  <div className="field-row-split">
                    <div className="field-group">
                      <label htmlFor="register-alias">Alias</label>
                      <input
                        id="register-alias"
                        required
                        minLength={3}
                        maxLength={30}
                        pattern="[a-zA-Z0-9._-]{3,30}"
                        autoComplete="username"
                        placeholder="seu.nome"
                        value={alias}
                        onChange={(e) => setAlias(e.target.value)}
                      />
                    </div>
                    <div className="field-group">
                      <label htmlFor="register-domain">Domínio</label>
                      <select
                        id="register-domain"
                        required
                        value={domain}
                        disabled={!domains.length}
                        onChange={(e) => setDomain(e.target.value)}
                      >
                        {domains.length ? (
                          domains.map((d) => (
                            <option key={d.domain} value={d.domain}>
                              @{d.domain}
                            </option>
                          ))
                        ) : (
                          <option value="">
                            {domainsLoading ? 'Carregando…' : 'Sem domínios'}
                          </option>
                        )}
                      </select>
                    </div>
                  </div>

                  <div className="field-group">
                    <label htmlFor="register-secondary">E-mail secundário (para verificação)</label>
                    <input
                      id="register-secondary"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="voce@dominio.com"
                      value={secondary}
                      onChange={(e) => setSecondary(e.target.value)}
                    />
                  </div>

                  <div className="field-group">
                    <label htmlFor="register-password">Senha (mínimo 10 caracteres)</label>
                    <input
                      id="register-password"
                      type="password"
                      required
                      minLength={10}
                      maxLength={1024}
                      autoComplete="new-password"
                      placeholder="Digite uma senha forte"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>

                  <div className="field-group">
                    <label htmlFor="register-confirm">Confirmar senha</label>
                    <input
                      id="register-confirm"
                      type="password"
                      required
                      minLength={10}
                      maxLength={1024}
                      autoComplete="new-password"
                      placeholder="Repita sua senha"
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="field-group">
                    <label htmlFor="login-email">Endereço FrontMK</label>
                    <input
                      id="login-email"
                      type="email"
                      required
                      autoComplete="username"
                      placeholder="seu.nome@frontmk.online"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>

                  <div className="field-group">
                    <label htmlFor="login-password">Senha</label>
                    <input
                      id="login-password"
                      type="password"
                      required
                      autoComplete="current-password"
                      placeholder="Sua senha"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                className="primary"
                disabled={busy || (mode === 'register' && !domains.length)}
              >
                {busy
                  ? mode === 'login'
                    ? 'Entrando…'
                    : 'Criando conta…'
                  : mode === 'login'
                    ? 'Entrar'
                    : 'Criar conta'}
              </button>

              {mode === 'login' && (
                <p className="auth-footnote">
                  Webmail próprio de recebimento. O envio de mensagens externas permanece desativado.
                </p>
                {onCancel && <button type="button" className="inline-retry-btn" onClick={onCancel}>Voltar para a conta ativa</button>}
              )}
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
import { createElement, useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { gsap } from 'gsap';
import { api } from './lib/api';
import type { Folder, MailMessage, User } from './types';
import InboxList from './components/InboxList';
import Compose from './components/Compose';
import Login from './components/Login';
import MessageReader, { type SelectedMessageState } from './components/MessageReader';
import AccountSwitcher, { type SavedMailAccount } from './components/AccountSwitcher';
import { AmbientCanvas, WebGLAccent } from './components/MailEffects';
import './components/mail-nav';
import { cacheMetadata, readCachedMetadata } from './lib/offline';
import { useWorkerSearch } from './lib/useWorkerSearch';
import { animateElement } from './components/MessageTools';
import {
  AlertCircleIcon,
  CloseIcon,
  ComposeIcon,
  DraftsIcon,
  InboxIcon,
  LogoutIcon,
  MailIcon,
  MenuIcon,
  MoonIcon,
  RefreshIcon,
  SearchIcon,
  SendIcon,
  SpamIcon,
  StarIcon,
  SunIcon,
  TrashIcon,
} from './components/Icons';

const folders: { id: Folder; label: string; icon: ReactNode }[] = [
  { id: 'inbox', label: 'Caixa de entrada', icon: <InboxIcon size={17} /> },
  { id: 'starred', label: 'Com estrela', icon: <StarIcon size={17} /> },
  { id: 'sent', label: 'Enviados', icon: <SendIcon size={17} /> },
  { id: 'drafts', label: 'Rascunhos', icon: <DraftsIcon size={17} /> },
  { id: 'spam', label: 'Spam', icon: <SpamIcon size={17} /> },
  { id: 'trash', label: 'Lixeira', icon: <TrashIcon size={17} /> },
];

const messageReadCache = new Map<string, SelectedMessageState>();
const messagePrefetchPending = new Map<string, Promise<SelectedMessageState>>();
const ACCOUNT_STORAGE_KEY = 'frontmk-mail-saved-accounts-v1';

function loadSavedAccounts(): SavedMailAccount[] {
  try {
    const value = JSON.parse(localStorage.getItem(ACCOUNT_STORAGE_KEY) || '[]');
    return Array.isArray(value) ? value.filter((x) => x && typeof x.email === 'string' && typeof x.slot === 'string') : [];
  } catch {
    return [];
  }
}

function persistAccount(account: SavedMailAccount): SavedMailAccount[] {
  const current = loadSavedAccounts().filter((x) => x.email.toLowerCase() !== account.email.toLowerCase());
  const next = [account, ...current].slice(0, 8);
  try { localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(next)); } catch {}
  return next;
}

function MailApp() {
  const [user, setUser] = useState<User | null>(null);
  const [activeSlot, setActiveSlot] = useState<string | null>(null);
  const [savedAccounts, setSavedAccounts] = useState<SavedMailAccount[]>(() => loadSavedAccounts());
  const [addingAccount, setAddingAccount] = useState(false);
  const [accountToReturn, setAccountToReturn] = useState<User | null>(null);
  const [folder, setFolder] = useState<Folder>('inbox');
  const [messages, setMessages] = useState<MailMessage[]>([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<SelectedMessageState | null>(null);
  const [readingExpanded, setReadingExpanded] = useState(false);
  const [compose, setCompose] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mobile, setMobile] = useState(false);
  const [dark, setDark] = useState(true);

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const r = await api.messages(folder, query);
      setMessages(r.messages);
      void cacheMetadata(r.messages);
      setError('');
    } catch (e) {
      const cached = await readCachedMetadata();
      if (cached.length) setMessages(cached);
      setError(e instanceof Error ? e.message : 'Falha ao carregar mensagens.');
    } finally {
      setLoading(false);
    }
  }, [user, folder, query]);

  useEffect(() => {
    api.session().then((r) => {
      if (!r.user) { setUser(null); return; }
      setUser(r.user);
      void (async () => {
        let saved = loadSavedAccounts().find((x) => x.email.toLowerCase() === r.user!.email.toLowerCase());
        let slot = saved?.slot || '';
        if (!slot) {
          try { slot = (await api.accountSlot()).accountSlot; } catch { slot = ''; }
        }
        if (slot) {
          const account = { email: r.user!.email, displayName: r.user!.display_name, slot };
          setActiveSlot(slot);
          setSavedAccounts(persistAccount(account));
        }
      })();
    }).catch(() => setUser(null));
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!user) return;
    const es = new EventSource('/api/events');
    es.addEventListener('refresh', () => void refresh());
    const timer = setInterval(() => {
      if (es.readyState !== EventSource.OPEN) void refresh();
    }, 45000);
    return () => {
      es.close();
      clearInterval(timer);
    };
  }, [user, refresh]);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        document.getElementById('search')?.focus();
      }
      if (e.key === 'Escape') {
        if (compose) {
          setCompose(false);
        } else if (mobile) {
          setMobile(false);
        } else if (selected) {
          setSelected(null);
          setReadingExpanded(false);
        }
      }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [compose, mobile, selected]);

  async function login(email: string, password: string) {
    const r = await api.login(email, password);
    const account = { email: r.user.email, displayName: r.user.display_name, slot: r.accountSlot };
    setActiveSlot(r.accountSlot);
    setSavedAccounts(persistAccount(account));
    setUser(r.user);
    setAddingAccount(false);
    setAccountToReturn(null);
  }

  async function prefetch(m: MailMessage) {
    if (!user) return;
    const key = user.id + ':' + m.id;
    if (messageReadCache.has(key)) return;
    const existing = messagePrefetchPending.get(key);
    if (existing) { await existing.catch(() => undefined); return; }
    const task = api.read(m.id, true).then((r) => {
      const state: SelectedMessageState = { message: r.message, body: r.body, bodyHtml: r.bodyHtml, attachments: r.attachments };
      messageReadCache.set(key, state);
      return state;
    }).finally(() => messagePrefetchPending.delete(key));
    messagePrefetchPending.set(key, task);
    try { await task; } catch { /* prefetch is opportunistic; opening the message handles errors */ }
  }

  async function open(m: MailMessage) {
    try {
      const key = user!.id + ':' + m.id;
      const cached = messageReadCache.get(key) || await messagePrefetchPending.get(key)?.catch(() => undefined);
      if (cached) {
        const readState = { ...cached, message: { ...cached.message, is_read: 1 } };
        setSelected(readState);
        messageReadCache.set(key, readState);
        void api.markRead(m.id).catch(() => {});
      } else {
        const r = await api.read(m.id);
        const state: SelectedMessageState = { message: r.message, body: r.body, bodyHtml: r.bodyHtml, attachments: r.attachments };
        messageReadCache.set(key, state);
        setSelected(state);
      }
      setMessages((x) => x.map((v) => (v.id === m.id ? { ...v, is_read: 1 } : v)));
      setError('');
      requestAnimationFrame(() => {
        const el = document.querySelector('.message-view') as HTMLElement | null;
        if (el) {
          animateElement(el);
          if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            gsap.fromTo(
              el,
              { opacity: 0, y: 8 },
              { opacity: 1, y: 0, duration: 0.22, ease: 'power2.out', clearProps: 'transform' }
            );
          }
        }
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível abrir a mensagem.');
    }
  }

  async function switchAccount(account: SavedMailAccount) {
    try {
      const r = await api.switchAccount(account.slot);
      setUser(r.user);
      setActiveSlot(account.slot);
      setSavedAccounts(persistAccount({ ...account, email: r.user.email, displayName: r.user.display_name }));
      setSelected(null);
      setReadingExpanded(false);
      setMessages([]);
      setFolder('inbox');
      setQuery('');
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível trocar de conta.');
    }
  }

  async function addAccount() {
    if (!user) return;
    let slot = activeSlot;
    if (!slot) {
      try {
        slot = (await api.accountSlot()).accountSlot;
        setActiveSlot(slot);
        setSavedAccounts(persistAccount({ email: user.email, displayName: user.display_name, slot }));
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Não foi possível salvar a sessão da conta atual.');
        return;
      }
    }
    setAccountToReturn(user);
    setAddingAccount(true);
    setSelected(null);
    setUser(null);
  }

  function cancelAddAccount() {
    if (accountToReturn) setUser(accountToReturn);
    setAccountToReturn(null);
    setAddingAccount(false);
  }

  async function logoutCurrentAccount() {
    try {
      await api.logout();
      setSavedAccounts((current) => {
        const next = current.filter((x) => x.slot !== activeSlot);
        try { localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(next)); } catch {}
        return next;
      });
      setActiveSlot(null);
      setUser(null);
      setSelected(null);
      setReadingExpanded(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível sair da conta.');
    }
  }

  async function star(m: MailMessage) {
    const nextStarred = !m.is_starred;
    try {
      await api.star(m.id, nextStarred);
      setMessages((x) =>
        x.map((v) => (v.id === m.id ? { ...v, is_starred: nextStarred ? 1 : 0 } : v))
      );
      setSelected((prev) =>
        prev && prev.message.id === m.id
          ? { ...prev, message: { ...prev.message, is_starred: nextStarred ? 1 : 0 } }
          : prev
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível atualizar a estrela.');
    }
  }

  async function move(m: MailMessage, to: string) {
    try {
      await api.move(m.id, to);
      setSelected(null);
      setReadingExpanded(false);
      void refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível mover a mensagem.');
    }
  }

  async function draft(to: string, subject: string, body: string) {
    await api.saveDraft(crypto.randomUUID(), to, subject, body);
  }

  const filtered = useWorkerSearch(messages, query);

  if (!user) {
    return <Login onLogin={login} onCancel={addingAccount ? cancelAddAccount : undefined} dark={dark} onToggleTheme={() => setDark((x) => !x)} />;
  }

  const title = folders.find((x) => x.id === folder)?.label || folder;
  const unreadCount = messages.filter((m) => !m.is_read).length;

  return (
    <div className="app-shell">
      <AmbientCanvas />
      <WebGLAccent />

      <AnimatePresence>
        {mobile && (
          <motion.div
            className="sidebar-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setMobile(false)}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      <aside className={`sidebar${mobile ? ' open' : ''}`} aria-label="Menu lateral">
        <div className="sidebar-top">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              FM
            </span>
            <span className="brand-wordmark">
              FrontMK <b>Mail</b>
            </span>
          </div>
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={() => setMobile(false)}
            aria-label="Fechar menu"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <button type="button" className="compose-button" onClick={() => setCompose(true)}>
          <ComposeIcon size={16} />
          <span>Nova mensagem</span>
        </button>

        {createElement(
          'mail-nav' as any,
          { className: 'mail-nav-host' },
          <nav>
            {folders.map((f) => {
              const active = folder === f.id;
              return (
                <button
                  type="button"
                  key={f.id}
                  className={active ? 'active' : ''}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    setFolder(f.id);
                    setSelected(null);
                    setReadingExpanded(false);
                    setMobile(false);
                  }}
                >
                  {active && (
                    <motion.span
                      layoutId="active-nav-indicator"
                      className="nav-active-bg"
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    />
                  )}
                  <span className="nav-item-content">
                    <span className="nav-icon">{f.icon}</span>
                    <span className="nav-label">{f.label}</span>
                  </span>
                </button>
              );
            })}
          </nav>
        )}

        <div className="sidebar-bottom">
          <div className="sidebar-utility-actions">
            <button type="button" onClick={() => setDark((x) => !x)}>
              {dark ? <SunIcon size={16} /> : <MoonIcon size={16} />}
              <span>{dark ? 'Tema claro' : 'Tema escuro'}</span>
            </button>
            <button type="button" onClick={() => void logoutCurrentAccount()}>
              <LogoutIcon size={16} />
              <span>Sair</span>
            </button>
          </div>

          <AccountSwitcher user={user} accounts={savedAccounts} activeSlot={activeSlot} onSwitch={(account) => void switchAccount(account)} onAdd={addAccount} />
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu"
              onClick={() => setMobile((x) => !x)}
              aria-label="Abrir menu de pastas"
            >
              <MenuIcon size={18} />
            </button>
            <h1>{title}</h1>
          </div>

          <div className="search-wrap">
            <SearchIcon size={15} className="search-icon" />
            <input
              id="search"
              type="search"
              aria-label="Buscar mensagens"
              placeholder="Buscar remetente, assunto ou conteúdo"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query ? (
              <button
                type="button"
                className="search-clear"
                onClick={() => setQuery('')}
                aria-label="Limpar busca"
              >
                <CloseIcon size={13} />
              </button>
            ) : (
              <kbd aria-hidden="true">⌘ K</kbd>
            )}
          </div>

          <button
            type="button"
            className={`icon-button refresh-btn${loading ? ' is-spinning' : ''}`}
            onClick={() => void refresh()}
            aria-label="Atualizar mensagens"
            title="Atualizar mensagens"
          >
            <RefreshIcon size={16} />
          </button>
        </header>

        {error && (
          <div className="notice" role="alert">
            <div className="notice-content">
              <AlertCircleIcon size={16} />
              <span>{error}</span>
            </div>
            <button
              type="button"
              className="notice-dismiss"
              onClick={() => setError('')}
              aria-label="Fechar aviso"
            >
              <CloseIcon size={14} />
            </button>
          </div>
        )}

        <section
          className={`workspace${selected ? ' has-selection' : ''}${readingExpanded && selected ? ' reading-expanded' : ''}`}
        >
          <div className="mail-list-pane">
            <div className="pane-header">
              <div className="pane-heading-meta">
                <h2>{title}</h2>
                <p>
                  <span className="tabular-val">
                    {filtered.length} {filtered.length === 1 ? 'mensagem' : 'mensagens'}
                  </span>
                  {unreadCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="unread-counter tabular-val">
                        {unreadCount} {unreadCount === 1 ? 'não lida' : 'não lidas'}
                      </span>
                    </>
                  )}
                </p>
              </div>

              {query && (
                <button
                  type="button"
                  className="filter-button"
                  onClick={() => setQuery('')}
                >
                  Limpar busca
                </button>
              )}
            </div>

            <div className="mail-list-scroll">
              {loading && !messages.length ? (
                <div className="skeleton-list" aria-label="Carregando mensagens">
                  {[0, 1, 2, 3, 4].map((idx) => (
                    <div className="skeleton-row" key={idx}>
                      <span className="skeleton-avatar" />
                      <div className="skeleton-lines">
                        <span className="skeleton-line short" />
                        <span className="skeleton-line medium" />
                        <span className="skeleton-line long" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : filtered.length ? (
                <InboxList
                  messages={filtered}
                  selectedId={selected?.message.id ?? null}
                  onOpen={open}
                  onPrefetch={prefetch}
                  onStar={star}
                />
              ) : (
                <div className="empty-state">
                  <div className="empty-state-icon" aria-hidden="true">
                    <MailIcon size={26} />
                  </div>
                  <h3>{query ? 'Nenhum resultado encontrado' : 'Esta caixa está vazia'}</h3>
                  <p>
                    {query
                      ? 'Tente outro termo ou limpe o filtro de busca.'
                      : 'As novas mensagens recebidas aparecerão aqui automaticamente.'}
                  </p>
                  {query && (
                    <button
                      type="button"
                      className="filter-button"
                      onClick={() => setQuery('')}
                    >
                      Limpar busca
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="reader-pane">
            <MessageReader
              selected={selected}
              folderLabel={title}
              totalCount={filtered.length}
              expanded={readingExpanded}
              onToggleExpand={() => setReadingExpanded((x) => !x)}
              onClose={() => {
                setSelected(null);
                setReadingExpanded(false);
              }}
              onStar={(m) => void star(m)}
              onTrash={(m) => void move(m, 'trash')}
            />
          </div>
        </section>

        <footer className="statusbar">
          <span>FrontMK Mail</span>
          <span>Caixa de recebimento · atualização automática</span>
        </footer>
      </main>

      <AnimatePresence>
        {compose && <Compose onSave={draft} onClose={() => setCompose(false)} />}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return <MailApp />;
}
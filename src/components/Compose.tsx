import { useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircleIcon, CloseIcon, DraftsIcon } from './Icons';

interface ComposeProps {
  onSave: (to: string, subject: string, body: string) => Promise<void>;
  onClose: () => void;
}

export default function Compose({ onSave, onClose }: ComposeProps) {
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function save() {
    setErr('');
    setBusy(true);
    try {
      await onSave(to, subject, body);
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Não foi possível salvar o rascunho.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.div
      className="modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <motion.section
        className="compose-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="compose-title"
        initial={{ opacity: 0, y: 12, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.985 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      >
        <header className="compose-header">
          <div className="compose-title-wrap">
            <DraftsIcon size={18} />
            <h2 id="compose-title">Novo rascunho</h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Fechar rascunho"
          >
            <CloseIcon size={16} />
          </button>
        </header>

        {err && (
          <div className="feedback-banner error" role="alert">
            <AlertCircleIcon size={16} />
            <span>{err}</span>
          </div>
        )}

        <div className="compose-fields">
          <div className="field-group">
            <label htmlFor="compose-to">Para</label>
            <input
              id="compose-to"
              type="email"
              placeholder="destinatario@dominio.com"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label htmlFor="compose-subject">Assunto</label>
            <input
              id="compose-subject"
              placeholder="Assunto do rascunho"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label htmlFor="compose-body">Mensagem</label>
            <textarea
              id="compose-body"
              rows={9}
              placeholder="Escreva suas anotações ou rascunho…"
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </div>
        </div>

        <footer className="compose-footer">
          <small>Envio externo desativado · salvo apenas em Rascunhos.</small>
          <div className="compose-actions">
            <button type="button" className="secondary-btn" disabled={busy} onClick={onClose}>
              Cancelar
            </button>
            <button type="button" className="primary" disabled={busy} onClick={() => void save()}>
              {busy ? 'Salvando…' : 'Salvar rascunho'}
            </button>
          </div>
        </footer>
      </motion.section>
    </motion.div>
  );
}
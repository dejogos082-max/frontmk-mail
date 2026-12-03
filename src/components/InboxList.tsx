import { motion } from 'framer-motion';
import type { MailMessage } from '../types';
import { PaperclipIcon, StarIcon } from './Icons';

interface InboxListProps {
  messages: MailMessage[];
  selectedId?: string | null;
  onOpen: (m: MailMessage) => void;
  onPrefetch?: (m: MailMessage) => void;
  onStar: (m: MailMessage) => void;
}

function formatMessageDate(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (sameDay) {
    return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}

export default function InboxList({ messages, selectedId, onOpen, onPrefetch, onStar }: InboxListProps) {
  return (
    <div className="mail-list" role="list" aria-label="Lista de mensagens">
      {messages.map((m) => {
        const sender = m.from_name || m.from_email || 'Desconhecido';
        const subject = m.subject || '(sem assunto)';
        const isUnread = !m.is_read;
        const isSelected = selectedId === m.id;
        const attachmentCount = m.attachment_count || 0;

        return (
          <motion.article
            layout="position"
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            key={m.id}
            className={`mail-row${isUnread ? ' unread' : ''}${isSelected ? ' is-selected' : ''}`}
            role="listitem"
          >
            <button
              type="button"
              className="mail-main"
              onClick={() => onOpen(m)}
              onPointerEnter={() => onPrefetch?.(m)}
              onFocus={() => onPrefetch?.(m)}
              aria-current={isSelected ? 'true' : undefined}
            >
              <span className="avatar" aria-hidden="true">
                {sender[0]?.toUpperCase() || '?'}
              </span>

              <span className="mail-summary">
                <span className="mail-top-line">
                  <span className="mail-sender-wrap">
                    {isUnread && <span className="unread-dot" aria-label="Mensagem não lida" />}
                    <strong className="mail-sender">{sender}</strong>
                  </span>
                  <time className="mail-date" dateTime={new Date(m.received_at).toISOString()}>
                    {formatMessageDate(m.received_at)}
                  </time>
                </span>

                <span className="mail-subject">{subject}</span>

                <span className="mail-bottom-line">
                  <span className="mail-preview">{m.preview || 'Sem prévia disponível'}</span>
                  {attachmentCount > 0 && (
                    <span className="attachment-meta">
                      <span aria-hidden="true">·</span>
                      <PaperclipIcon size={12} />
                      <span>
                        {attachmentCount} {attachmentCount === 1 ? 'anexo' : 'anexos'}
                      </span>
                    </span>
                  )}
                </span>
              </span>
            </button>

            <button
              type="button"
              className={`star-btn${m.is_starred ? ' selected' : ''}`}
              onClick={() => onStar(m)}
              aria-pressed={Boolean(m.is_starred)}
              aria-label={
                m.is_starred
                  ? `Remover estrela de ${subject}`
                  : `Marcar ${subject} com estrela`
              }
            >
              <StarIcon size={16} filled={Boolean(m.is_starred)} />
            </button>
          </motion.article>
        );
      })}
    </div>
  );
}
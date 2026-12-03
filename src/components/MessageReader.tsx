import type { MailAttachment, MailMessage } from '../types';
import AttachmentList from './AttachmentList';
import EmailBody from './EmailBody';
import VerificationCode from './VerificationCode';
import {
  ArrowLeftIcon,
  CollapseIcon,
  ExpandIcon,
  MailIcon,
  StarIcon,
  TrashIcon,
} from './Icons';

export interface SelectedMessageState {
  message: MailMessage;
  body: string;
  bodyHtml?: string | null;
  attachments?: MailAttachment[];
}

interface MessageReaderProps {
  selected: SelectedMessageState | null;
  folderLabel: string;
  totalCount: number;
  expanded: boolean;
  onToggleExpand: () => void;
  onClose: () => void;
  onStar: (m: MailMessage) => void;
  onTrash: (m: MailMessage) => void;
}

export default function MessageReader({
  selected,
  folderLabel,
  totalCount,
  expanded,
  onToggleExpand,
  onClose,
  onStar,
  onTrash,
}: MessageReaderProps) {
  if (!selected) {
    return (
      <div className="reader-empty" aria-label="Painel de leitura">
        <div className="reader-empty-inner">
          <div className="reader-empty-icon" aria-hidden="true">
            <MailIcon size={28} />
          </div>
          <h3>Selecione uma mensagem</h3>
          <p>
            Escolha um e-mail na coluna ao lado para visualizar o conteúdo completo e os anexos.
          </p>
          <div className="reader-empty-meta">
            <span>{folderLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-val">
              {totalCount} {totalCount === 1 ? 'mensagem' : 'mensagens'}
            </span>
          </div>
          <div className="reader-shortcuts">
            <span>
              <kbd>Ctrl K</kbd> Buscar
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <kbd>Esc</kbd> Limpar seleção
            </span>
          </div>
        </div>
      </div>
    );
  }

  const { message, body, bodyHtml, attachments } = selected;
  const senderName = message.from_name || message.from_email || 'Remetente';
  const subject = message.subject || '(sem assunto)';

  return (
    <article className="message-view" aria-label={`Mensagem: ${subject}`}>
      <div className="message-toolbar">
        <div className="message-toolbar-left">
          <button
            type="button"
            className="toolbar-btn back-btn"
            onClick={onClose}
            aria-label="Fechar mensagem e voltar à lista"
          >
            <ArrowLeftIcon size={15} />
            <span>Voltar</span>
          </button>

          <button
            type="button"
            className="toolbar-btn expand-btn"
            onClick={onToggleExpand}
            aria-pressed={expanded}
            aria-label={expanded ? 'Restaurar painel dividido' : 'Expandir leitura'}
          >
            {expanded ? <CollapseIcon size={15} /> : <ExpandIcon size={15} />}
            <span>{expanded ? 'Painel dividido' : 'Expandir leitura'}</span>
          </button>
        </div>

        <div className="message-toolbar-right">
          <button
            type="button"
            className={`toolbar-btn${message.is_starred ? ' is-starred' : ''}`}
            onClick={() => onStar(message)}
            aria-pressed={Boolean(message.is_starred)}
            aria-label={message.is_starred ? 'Remover estrela' : 'Marcar com estrela'}
          >
            <StarIcon size={15} filled={Boolean(message.is_starred)} />
            <span>{message.is_starred ? 'Com estrela' : 'Estrela'}</span>
          </button>

          <button
            type="button"
            className="toolbar-btn danger"
            onClick={() => onTrash(message)}
            aria-label="Mover mensagem para a lixeira"
          >
            <TrashIcon size={15} />
            <span>Lixeira</span>
          </button>
        </div>
      </div>

      <div className="message-scroll">
        <div className="message-sheet">
          <header className="message-header">
            <h2>{subject}</h2>

            <div className="message-meta">
              <span className="avatar large" aria-hidden="true">
                {senderName[0]?.toUpperCase() || '?'}
              </span>

              <div className="message-meta-sender">
                <div className="message-sender-line">
                  <strong>{senderName}</strong>
                  {message.from_email && message.from_email !== senderName && (
                    <span className="message-address">&lt;{message.from_email}&gt;</span>
                  )}
                </div>
                <small className="message-recipient">
                  Para {message.to_email || 'sua caixa'}
                </small>
              </div>

              <time
                className="message-timestamp"
                dateTime={new Date(message.received_at).toISOString()}
              >
                {new Date(message.received_at).toLocaleString('pt-BR', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </time>
            </div>
          </header>

          <VerificationCode subject={subject} text={body || message.preview || ''} html={bodyHtml} />
          <EmailBody text={body || message.preview || ''} html={bodyHtml} />

          <AttachmentList attachments={attachments || []} />
        </div>
      </div>
    </article>
  );
}

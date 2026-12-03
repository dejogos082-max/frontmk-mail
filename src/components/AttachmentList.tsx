import type { MailAttachment } from '../types';
import {
  AudioIcon,
  ClockIcon,
  DownloadIcon,
  ExternalLinkIcon,
  FileIcon,
  PaperclipIcon,
} from './Icons';

function formatSize(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index++;
  }
  return (index === 0 ? Math.round(value) : value.toFixed(value >= 100 ? 0 : 1)) + ' ' + units[index];
}

function getFileExtension(filename: string, isPdf: boolean): string {
  if (isPdf) return 'PDF';
  const parts = filename.split('.');
  if (parts.length > 1) {
    const ext = parts[parts.length - 1].trim().toUpperCase();
    if (ext.length <= 5) return ext;
  }
  return 'ARQUIVO';
}

function url(id: string, inline = false) {
  return '/api/attachments/' + encodeURIComponent(id) + (inline ? '?inline=1' : '');
}

export default function AttachmentList({ attachments }: { attachments: MailAttachment[] }) {
  if (!attachments?.length) return null;

  return (
    <section className="attachments" aria-label="Anexos da mensagem">
      <header className="attachments-header">
        <h3>
          <PaperclipIcon size={15} />
          <span>Anexos</span>
        </h3>
        <span className="attachments-summary">
          {attachments.length} {attachments.length === 1 ? 'arquivo' : 'arquivos'}
        </span>
      </header>

      <div className="attachment-grid">
        {attachments.map((a) => {
          const expired = !!a.expires_at && a.expires_at <= Math.floor(Date.now() / 1000);
          const image = /^image\/(jpeg|png|gif|webp|avif|bmp)$/i.test(a.mime_type);
          const video = /^video\//i.test(a.mime_type);
          const audio = /^audio\//i.test(a.mime_type);
          const pdf = a.mime_type === 'application/pdf';
          const extLabel = getFileExtension(a.filename, pdf);

          return (
            <article className="attachment-card" key={a.id}>
              {expired ? (
                <div className="attachment-expired">
                  <ClockIcon size={18} />
                  <span>Arquivo expirado</span>
                </div>
              ) : image ? (
                <a
                  className="attachment-preview"
                  href={url(a.id, true)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Abrir imagem ${a.filename} em nova aba`}
                >
                  <img
                    src={url(a.id, true)}
                    alt={a.filename}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                </a>
              ) : video ? (
                <video
                  className="attachment-preview"
                  controls
                  preload="metadata"
                  src={url(a.id, true)}
                />
              ) : audio ? (
                <div className="attachment-audio-wrap">
                  <div className="attachment-audio-icon" aria-hidden="true">
                    <AudioIcon size={20} />
                  </div>
                  <audio controls preload="metadata" src={url(a.id, true)} />
                </div>
              ) : (
                <div className="attachment-file-icon" aria-hidden="true">
                  <FileIcon size={24} />
                  <span>{extLabel}</span>
                </div>
              )}

              <div className="attachment-info">
                <strong title={a.filename}>{a.filename}</strong>
                <small className="attachment-meta-text">
                  <span className="tabular-val">{formatSize(a.size_bytes)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{a.mime_type || 'arquivo'}</span>
                </small>
                {a.expires_at && !expired && (
                  <small className="attachment-retention">
                    <ClockIcon size={12} />
                    <span>Armazenado na nuvem por até 2 dias</span>
                  </small>
                )}
              </div>

              {!expired && (
                <div className="attachment-actions">
                  {(pdf || image) && (
                    <a
                      href={url(a.id, true)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="attachment-btn secondary"
                    >
                      <ExternalLinkIcon size={14} />
                      <span>Abrir</span>
                    </a>
                  )}
                  <a
                    href={url(a.id)}
                    download={a.filename}
                    className="attachment-btn primary-link"
                  >
                    <DownloadIcon size={14} />
                    <span>Baixar</span>
                  </a>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

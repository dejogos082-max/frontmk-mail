import { useMemo, useState } from 'react';
import { CopyIcon, CheckIcon } from './Icons';

function plainFromHtml(html: string) {
  if (typeof DOMParser === 'undefined') return html.replace(/<[^>]*>/g, ' ');
  return new DOMParser().parseFromString(html, 'text/html').body.textContent || '';
}

function findCode(subject: string, text: string, html?: string | null): string | null {
  const content = (subject + '\n' + text + '\n' + (html ? plainFromHtml(html) : '')).replace(/\s+/g, ' ');
  const keyword = /(?:verification|verify|security|one[ -]?time|otp|authentication|login|sign[ -]?in|access|c[oó]digo|verifica[cç][aã]o|seguran[cç]a|acesso)/i;
  const code = /(?:^|[^A-Z0-9])([A-Z0-9]{4,8})(?![A-Z0-9])/i;
  const codeBefore = /(?:^|[^A-Z0-9])([A-Z0-9]{4,8})(?![A-Z0-9])[^.!?]{0,45}(?:verification|verify|security|otp|login|c[oó]digo|verifica[cç][aã]o|seguran[cç]a)/i;
  const after = content.match(/(?:verification|verify|security|one[ -]?time|otp|authentication|login|sign[ -]?in|access|c[oó]digo|verifica[cç][aã]o|seguran[cç]a|acesso)[^.!?]{0,60}/i);
  if (after) {
    const found = after[0].match(code);
    if (found && !/^\d{4}$/.test(found[1]) === false) return found[1];
    if (found) return found[1];
  }
  const before = content.match(codeBefore);
  if (before) return before[1];
  if (keyword.test(subject)) {
    const candidates = content.match(/(?:^|[^A-Z0-9])([0-9]{4,8})(?![A-Z0-9])/g) || [];
    const candidate = candidates.map((x) => x.match(/[0-9]{4,8}/)?.[0]).find(Boolean);
    if (candidate) return candidate;
  }
  return null;
}

interface VerificationCodeProps {
  subject: string;
  text: string;
  html?: string | null;
}

export default function VerificationCode({ subject, text, html }: VerificationCodeProps) {
  const [copied, setCopied] = useState(false);
  const value = useMemo(() => findCode(subject, text, html), [subject, text, html]);
  if (!value) return null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      const input = document.createElement('textarea');
      input.value = value;
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.appendChild(input);
      input.select();
      const ok = document.execCommand('copy');
      input.remove();
      setCopied(ok);
      window.setTimeout(() => setCopied(false), 1600);
    }
  }

  return (
    <div className="verification-code-card" aria-label="Código de verificação detectado">
      <span className="verification-code-label">Código de verificação</span>
      <strong className="verification-code-value">{value}</strong>
      <button type="button" className="verification-code-copy" onClick={() => void copy()}>
        {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
        <span>{copied ? 'Copiado' : 'Copiar código'}</span>
      </button>
    </div>
  );
}

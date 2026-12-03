import { useMemo, useState } from 'react';
import { CopyIcon, CheckIcon } from './Icons';

function plainFromHtml(html: string) {
  if (typeof DOMParser === 'undefined') return html.replace(/<[^>]*>/g, ' ');
  return new DOMParser().parseFromString(html, 'text/html').body.textContent || '';
}

function findCode(subject: string, text: string, html?: string | null): string | null {
  const content = (subject + '\n' + text + '\n' + (html ? plainFromHtml(html) : '')).replace(/\s+/g, ' ');
  const keyword = /(?:verification|verify|security|one[ -]?time|otp|authentication|login|sign[ -]?in|access|c[oó]digo|verifica[cç][aã]o|seguran[cç]a|acesso)/i;
  const numeric = /(?:^|[^A-Z0-9])(\d{4,8})(?![A-Z0-9])/i;
  const candidates = (segment: string) => (segment.match(/(?:^|[^A-Z0-9])([A-Z0-9]{4,8})(?![A-Z0-9])/gi) || [])
    .map((item) => item.match(/[A-Z0-9]{4,8}/i)?.[0] || '')
    .filter((item) => /\d/.test(item) && !/^(?:code|codigo|código|your|the|is|for|here|login|verify|otp|test|http)$/i.test(item));
  const after = content.match(/(?:verification|verify|security|one[ -]?time|otp|authentication|login|sign[ -]?in|access|c[oó]digo|verifica[cç][aã]o|seguran[cç]a|acesso)[^.!?]{0,85}/i);
  if (after) {
    const digits = after[0].match(numeric);
    if (digits && !/^20(?:19|20|21|22|23|24|25|26|27|28|29|30)$/.test(digits[1])) return digits[1];
    const list = candidates(after[0]);
    if (list.length) return list[list.length - 1];
  }
  const before = content.match(/(?:^|[^A-Z0-9])([A-Z0-9]{4,8})(?![A-Z0-9])[^.!?]{0,55}(?:verification|verify|security|otp|login|c[oó]digo|verifica[cç][aã]o|seguran[cç]a)/i);
  if (before && !/^(?:code|codigo|código|your|the|is|for|here|login|verify|otp)$/i.test(before[1])) return before[1];
  if (keyword.test(subject)) {
    const list = candidates(content);
    const candidate = list.find((item) => !/^20(?:19|20|21|22|23|24|25|26|27|28|29|30)$/.test(item));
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
  const code: string = value ?? '';
  if (!code) return null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      const input = document.createElement('textarea');
      input.value = code;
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
      <strong className="verification-code-value">{code}</strong>
      <button type="button" className="verification-code-copy" onClick={() => void copy()}>
        {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
        <span>{copied ? 'Copiado' : 'Copiar código'}</span>
      </button>
    </div>
  );
}

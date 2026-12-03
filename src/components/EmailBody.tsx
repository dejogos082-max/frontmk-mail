import { useMemo } from 'react';

interface EmailBodyProps {
  text: string;
  html?: string | null;
}

const URL_PATTERN = /https?:\/\/[^\s<>"']+/gi;

function safeUrl(value: string, image = false): string | null {
  const raw = value.trim();
  if (image && /^data:image\/(?:png|gif|jpe?g|webp|avif);base64,/i.test(raw)) return raw;
  try {
    const url = new URL(raw);
    if (url.protocol === 'https:' || url.protocol === 'http:' || (!image && ['mailto:', 'tel:'].includes(url.protocol))) {
      return url.href;
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeHtml(input: string): string {
  if (typeof DOMParser === 'undefined') return '';
  const doc = new DOMParser().parseFromString(input, 'text/html');
  doc.querySelectorAll('script, iframe, frame, frameset, object, embed, form, input, textarea, select, option, base, meta, link, svg, math, video, audio').forEach((node) => node.remove());
  const allowed = new Set(['A','ABBR','B','BLOCKQUOTE','BR','CAPTION','CENTER','CODE','DD','DEL','DIV','DL','DT','EM','FONT','H1','H2','H3','H4','HR','I','IMG','LI','OL','P','PRE','S','SMALL','SPAN','STRONG','SUB','SUP','TABLE','TBODY','TD','TH','THEAD','TR','U','UL']);
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_ELEMENT);
  const nodes: Element[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Element);
  for (const el of nodes) {
    if (!allowed.has(el.tagName)) {
      el.replaceWith(...Array.from(el.childNodes));
      continue;
    }
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on') || name === 'srcset' || name === 'formaction' || name === 'action' || name === 'xmlns' || name === 'id' || name === 'name') {
        el.removeAttribute(attr.name);
        continue;
      }
      if (name === 'href') {
        const value = safeUrl(attr.value);
        if (!value || el.tagName !== 'A') el.removeAttribute(attr.name);
        else el.setAttribute('href', value);
      } else if (name === 'src') {
        const value = safeUrl(attr.value, true);
        if (!value || el.tagName !== 'IMG') el.removeAttribute(attr.name);
        else {
          el.setAttribute('src', value);
          el.setAttribute('loading', 'lazy');
          el.setAttribute('referrerpolicy', 'no-referrer');
        }
      } else if (name === 'style') {
        const value = attr.value.replace(/@import[^;]+;?/gi, '').replace(/expression\s*\([^)]*\)/gi, '').replace(/-moz-binding\s*:[^;]+;?/gi, '').replace(/url\s*\(\s*['"]?javascript:[^)]*\)/gi, '');
        if (value.length > 4000) el.removeAttribute('style');
        else el.setAttribute('style', value);
      } else if (!['alt','title','width','height','align','valign','colspan','rowspan','border','cellpadding','cellspacing','bgcolor','color','face','size','dir','lang','role'].includes(name)) {
        el.removeAttribute(attr.name);
      }
    }
    if (el.tagName === 'A' && el.hasAttribute('href')) {
      el.setAttribute('target', '_blank');
      el.setAttribute('rel', 'noopener noreferrer nofollow');
    }
  }
  return doc.body.innerHTML;
}

function linkify(text: string) {
  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  let index = 0;
  for (const match of text.matchAll(URL_PATTERN)) {
    const raw = match[0];
    const position = match.index ?? 0;
    const trimmed = raw.replace(/[.,!?;:)\\]]+$/, '');
    const suffix = raw.slice(trimmed.length);
    const href = safeUrl(trimmed);
    if (!href) continue;
    if (position > cursor) nodes.push(text.slice(cursor, position));
    nodes.push(<a key={index++} href={href} target="_blank" rel="noopener noreferrer nofollow">{trimmed}</a>);
    if (suffix) nodes.push(suffix);
    cursor = position + raw.length;
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
}

export default function EmailBody({ text, html }: EmailBodyProps) {
  const safeHtml = useMemo(() => (html ? sanitizeHtml(html) : ''), [html]);
  if (safeHtml) {
    return <div className="message-body email-html-body" dangerouslySetInnerHTML={{ __html: safeHtml }} />;
  }
  return <div className="message-body">{linkify(text || '(mensagem sem texto)')}</div>;
}

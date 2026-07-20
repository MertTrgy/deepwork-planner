import React from 'react';

/**
 * A tiny, dependency-free markdown-ish renderer.
 *
 * It builds React elements (so text is always escaped — no dangerouslySetInnerHTML)
 * and tolerates partial input, since it renders tokens as they stream in.
 * Supports: **bold**, *italic*, `code`, "- "/"* " bullet lists, "1." numbered
 * lists, and blank-line-separated paragraphs.
 */

// Inline: **bold**, *italic*, `code`. Unmatched markers render as literal text.
function parseInline(text, keyPrefix) {
  const nodes = [];
  const re = /(\*\*([^*]+)\*\*|\*([^*\n]+)\*|`([^`]+)`)/g;
  let last = 0;
  let m;
  let k = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    if (m[2] != null) nodes.push(<strong key={`${keyPrefix}-b${k}`}>{m[2]}</strong>);
    else if (m[3] != null) nodes.push(<em key={`${keyPrefix}-i${k}`}>{m[3]}</em>);
    else if (m[4] != null) nodes.push(<code key={`${keyPrefix}-c${k}`} className="ai-code">{m[4]}</code>);
    last = re.lastIndex;
    k += 1;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

const BULLET_RE = /^\s*[-*]\s+(.*)$/;
const NUMBER_RE = /^\s*\d+\.\s+(.*)$/;

export default function Markdown({ text }) {
  const lines = (text || '').split('\n');
  const blocks = [];

  let list = null;          // { type: 'ul' | 'ol', items: [] }
  let para = [];            // accumulating paragraph lines

  const flushPara = () => {
    if (!para.length) return;
    const key = `p${blocks.length}`;
    const kids = [];
    para.forEach((ln, i) => {
      if (i > 0) kids.push(<br key={`${key}-br${i}`} />);
      kids.push(...parseInline(ln, `${key}-${i}`));
    });
    blocks.push(<p key={key} className="ai-p">{kids}</p>);
    para = [];
  };

  const flushList = () => {
    if (!list) return;
    const key = `l${blocks.length}`;
    const items = list.items.map((it, i) => (
      <li key={`${key}-${i}`}>{parseInline(it, `${key}-${i}`)}</li>
    ));
    blocks.push(
      list.type === 'ol'
        ? <ol key={key} className="ai-list">{items}</ol>
        : <ul key={key} className="ai-list">{items}</ul>,
    );
    list = null;
  };

  lines.forEach((raw) => {
    const bullet = raw.match(BULLET_RE);
    const number = raw.match(NUMBER_RE);

    if (bullet) {
      flushPara();
      if (!list || list.type !== 'ul') { flushList(); list = { type: 'ul', items: [] }; }
      list.items.push(bullet[1]);
    } else if (number) {
      flushPara();
      if (!list || list.type !== 'ol') { flushList(); list = { type: 'ol', items: [] }; }
      list.items.push(number[1]);
    } else if (raw.trim() === '') {
      flushPara();
      flushList();
    } else {
      flushList();
      para.push(raw);
    }
  });

  flushPara();
  flushList();

  return <>{blocks}</>;
}

import React from 'react';

interface MarkdownPreviewProps {
  content: string;
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Matches **bold**, *italic*, or `code` safely without raw HTML injection
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong
          key={`${keyPrefix}-b-${idx}`}
          className="font-semibold text-zinc-900 dark:text-zinc-50"
        >
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={`${keyPrefix}-i-${idx}`} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${idx}`}
          className="rounded bg-zinc-200/80 px-1.5 py-0.5 font-mono text-[12px] text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + token.length;
    idx += 1;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

export const MarkdownPreview: React.FC<MarkdownPreviewProps> = ({ content }) => {
  if (!content.trim()) {
    return (
      <p className="text-sm italic text-zinc-400 dark:text-zinc-500">
        Nothing to preview yet. Switch to Edit to write Markdown notes.
      </p>
    );
  }

  const lines = content.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trimStart().startsWith('```')) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trimStart().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1; // skip closing fence
      blocks.push(
        <pre
          key={`code-${i}`}
          className="overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-100 p-3 font-mono text-xs leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-200"
        >
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    // Blank line
    if (line.trim() === '') {
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      blocks.push(
        <hr
          key={`hr-${i}`}
          className="my-3 border-zinc-200 dark:border-zinc-800"
        />
      );
      i += 1;
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,3})\s+(.*)$/.exec(line);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      if (level === 1) {
        blocks.push(
          <h1
            key={`h1-${i}`}
            className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-50"
          >
            {renderInline(text, `h1-${i}`)}
          </h1>
        );
      } else if (level === 2) {
        blocks.push(
          <h2
            key={`h2-${i}`}
            className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100"
          >
            {renderInline(text, `h2-${i}`)}
          </h2>
        );
      } else {
        blocks.push(
          <h3
            key={`h3-${i}`}
            className="font-display text-base font-semibold text-zinc-800 dark:text-zinc-200"
          >
            {renderInline(text, `h3-${i}`)}
          </h3>
        );
      }
      i += 1;
      continue;
    }

    // Blockquote
    if (line.trimStart().startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trimStart().startsWith('> ')) {
        quoteLines.push(lines[i].trimStart().slice(2));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`bq-${i}`}
          className="rounded-lg bg-zinc-100/80 px-3.5 py-2 text-sm italic text-zinc-700 dark:bg-zinc-900/80 dark:text-zinc-300"
        >
          {quoteLines.map((q, idx) => (
            <p key={idx}>{renderInline(q, `bq-${i}-${idx}`)}</p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Checklist or unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items: Array<{ text: string; checked?: boolean }> = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const stripped = lines[i].replace(/^\s*[-*]\s+/, '');
        const checkMatch = /^\[( |x|X)\]\s+(.*)$/.exec(stripped);
        if (checkMatch) {
          items.push({
            checked: checkMatch[1].toLowerCase() === 'x',
            text: checkMatch[2],
          });
        } else {
          items.push({ text: stripped });
        }
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="space-y-1.5 pl-4 text-sm text-zinc-700 dark:text-zinc-300">
          {items.map((item, idx) =>
            item.checked !== undefined ? (
              <li key={idx} className="-ml-4 flex items-start gap-2 list-none">
                <input
                  type="checkbox"
                  readOnly
                  checked={item.checked}
                  className="mt-1 h-3.5 w-3.5 accent-teal-600"
                />
                <span className={item.checked ? 'line-through text-zinc-400' : ''}>
                  {renderInline(item.text, `cl-${i}-${idx}`)}
                </span>
              </li>
            ) : (
              <li key={idx} className="list-disc">
                {renderInline(item.text, `li-${i}-${idx}`)}
              </li>
            )
          )}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="list-decimal space-y-1 pl-5 text-sm text-zinc-700 dark:text-zinc-300">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, `ol-${i}-${idx}`)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Regular paragraph (group consecutive plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trimStart().startsWith('```') &&
      !lines[i].trimStart().startsWith('> ') &&
      !/^(#{1,3})\s+/.test(lines[i]) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !/^(-{3,}|\*{3,})$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push(
      <p key={`p-${i}`} className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
        {paraLines.map((pl, idx) => (
          <React.Fragment key={idx}>
            {idx > 0 && <br />}
            {renderInline(pl, `p-${i}-${idx}`)}
          </React.Fragment>
        ))}
      </p>
    );
  }

  return <div className="space-y-3">{blocks}</div>;
};

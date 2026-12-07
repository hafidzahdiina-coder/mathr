import React from 'react';

function readBraced(str: string, startIdx: number): { content: string; nextIdx: number } {
  if (str[startIdx] !== '{') {
    return { content: str[startIdx] ?? '', nextIdx: startIdx + 1 };
  }
  let depth = 0;
  let i = startIdx;
  while (i < str.length) {
    if (str[i] === '{') depth++;
    else if (str[i] === '}') {
      depth--;
      if (depth === 0) {
        return { content: str.slice(startIdx + 1, i), nextIdx: i + 1 };
      }
    }
    i++;
  }
  return { content: str.slice(startIdx + 1), nextIdx: str.length };
}

function renderTokens(input: string, keyPrefix = 'm'): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let i = 0;
  let buffer = '';
  let k = 0;

  const flush = () => {
    if (buffer.length > 0) {
      nodes.push(<React.Fragment key={`${keyPrefix}-t-${k++}`}>{buffer}</React.Fragment>);
      buffer = '';
    }
  };

  while (i < input.length) {
    if (input.startsWith('\\frac', i)) {
      flush();
      const num = readBraced(input, i + 5);
      const den = readBraced(input, num.nextIdx);
      nodes.push(
        <span
          key={`${keyPrefix}-f-${k++}`}
          className="inline-flex flex-col items-center align-middle mx-1 leading-none text-[0.88em]"
        >
          <span className="border-b border-current px-1 pb-0.5">
            {renderTokens(num.content, `${keyPrefix}-fn-${k}`)}
          </span>
          <span className="px-1 pt-0.5">
            {renderTokens(den.content, `${keyPrefix}-fd-${k}`)}
          </span>
        </span>
      );
      i = den.nextIdx;
      continue;
    }

    if (input.startsWith('\\sqrt', i)) {
      flush();
      const arg = readBraced(input, i + 5);
      nodes.push(
        <span key={`${keyPrefix}-sq-${k++}`} className="inline-flex items-center mx-0.5">
          <span className="font-semibold">√</span>
          <span className="border-t border-current pl-0.5 pr-1 leading-tight">
            {renderTokens(arg.content, `${keyPrefix}-sqc-${k}`)}
          </span>
        </span>
      );
      i = arg.nextIdx;
      continue;
    }

    if (input.startsWith('\\times', i)) {
      buffer += '×';
      i += 6;
      continue;
    }
    if (input.startsWith('\\div', i)) {
      buffer += '÷';
      i += 4;
      continue;
    }
    if (input.startsWith('\\le', i)) {
      buffer += '≤';
      i += 3;
      continue;
    }
    if (input.startsWith('\\ge', i)) {
      buffer += '≥';
      i += 3;
      continue;
    }
    if (input.startsWith('\\ne', i)) {
      buffer += '≠';
      i += 3;
      continue;
    }
    if (input.startsWith('\\log', i)) {
      buffer += 'log';
      i += 4;
      continue;
    }

    if (input[i] === '^') {
      flush();
      const sup = readBraced(input, i + 1);
      nodes.push(
        <sup key={`${keyPrefix}-sup-${k++}`} className="text-[0.74em] font-semibold leading-none mx-[1px]">
          {renderTokens(sup.content, `${keyPrefix}-supc-${k}`)}
        </sup>
      );
      i = sup.nextIdx;
      continue;
    }

    if (input[i] === '_') {
      flush();
      const sub = readBraced(input, i + 1);
      nodes.push(
        <sub key={`${keyPrefix}-sub-${k++}`} className="text-[0.74em] leading-none mx-[1px]">
          {renderTokens(sub.content, `${keyPrefix}-subc-${k}`)}
        </sub>
      );
      i = sub.nextIdx;
      continue;
    }

    buffer += input[i];
    i++;
  }

  flush();
  return nodes;
}

export const MathText: React.FC<{ text: string; className?: string }> = ({
  text,
  className = '',
}) => {
  return <span className={className}>{renderTokens(text)}</span>;
};

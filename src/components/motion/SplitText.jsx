import { Children, isValidElement, useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

const EASE = [0.2, 0.8, 0.2, 1];
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
const graphemes = (w) => (seg ? Array.from(seg.segment(w), (s) => s.segment) : Array.from(w));

/** Plain-text version of children, used for the accessible name. */
function textOf(node) {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement(node)) return textOf(node.props.children);
  return '';
}

/**
 * Masked text reveal.
 *  - Words sit in overflow masks and rise into place; delays are grouped by the
 *    rendered line (measured after layout) so each line reads as one sweep.
 *  - mode="chars" staggers per grapheme (Kannada-safe via Intl.Segmenter) for hero type.
 *  - `lines` entries may be strings, nodes, or arrays mixing both (nodes rise as one unit).
 *  - trigger="view" (default) plays on scroll-in, "mount" plays immediately.
 * The element keeps an aria-label with the full sentence; the split spans are aria-hidden.
 */
export default function SplitText({
  as: Tag = 'h2',
  text,
  lines,
  label,
  mode = 'words',
  trigger = 'view',
  delay = 0,
  stagger,
  lineStagger = 0.09,
  className,
  children,
  ...rest
}) {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const [lineOf, setLineOf] = useState(null);
  const source = lines || [text ?? Children.toArray(children).join('')];
  const step = stagger ?? (mode === 'chars' ? 0.018 : 0.035);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const masks = el.querySelectorAll('[data-m]');
      const tops = [];
      const out = [];
      masks.forEach((m) => {
        const top = Math.round(m.offsetTop);
        let li = tops.findIndex((t) => Math.abs(t - top) < 4);
        if (li === -1) li = tops.push(top) - 1;
        out.push(li);
      });
      setLineOf(out);
    };
    measure();
  }, [text, lines]);

  const ariaLabel = label || source.map(textOf).join(' ').replace(/\s+/g, ' ').trim();
  const animateOn = trigger === 'mount' ? { animate: 'show' } : { whileInView: 'show', viewport: { once: true, margin: '0px 0px -12% 0px' } };
  const motionProps = reduce ? {} : { initial: 'hidden', ...(lineOf ? animateOn : {}) };

  // Per-line position counters for staggering.
  let maskIdx = 0;
  const posInLine = {};
  const delayFor = (units) => {
    const li = lineOf?.[maskIdx] ?? 0;
    const start = posInLine[li] ?? 0;
    posInLine[li] = start + units;
    maskIdx++;
    return (i) => delay + li * lineStagger + (start + i) * step;
  };
  const rise = (d) => ({
    hidden: { y: '110%' },
    show: { y: '0%', transition: { duration: mode === 'chars' ? 0.7 : 0.8, ease: EASE, delay: d } },
  });

  const renderWord = (word, key) => {
    const units = mode === 'chars' ? graphemes(word) : [word];
    const d = delayFor(units.length);
    return (
      <span className="split-mask" data-m key={key}>
        {units.map((u, i) => (
          <motion.span key={i} className="split-word" variants={reduce ? undefined : rise(d(i))}>
            {u}
          </motion.span>
        ))}
      </span>
    );
  };

  // Nodes (e.g. the rotating word) manage their own masks, so they fade up unmasked.
  const renderNode = (node, key) => {
    const d = delayFor(3);
    return (
      <motion.span
        className="split-node"
        data-m
        key={key}
        variants={reduce ? undefined : { hidden: { opacity: 0, y: '0.35em' }, show: { opacity: 1, y: 0, transition: { duration: 0.9, ease: EASE, delay: d(0) } } }}
      >
        {node}
      </motion.span>
    );
  };

  return (
    <Tag ref={ref} className={className} {...rest}>
      {ariaLabel && <span className="sr-only">{ariaLabel}</span>}
      <motion.span className="split" aria-hidden="true" {...motionProps}>
        {source.map((line, li) => (
          <span className={lines ? 'split-line' : 'split-inline'} key={li}>
            {(Array.isArray(line) ? line : [line]).map((part, pi, parts) =>
              typeof part === 'string' ? (
                part
                  .split(/\s+/)
                  .filter(Boolean)
                  .map((w, wi, arr) => (
                    <span key={`${pi}-${wi}`}>
                      {renderWord(w, wi)}
                      {wi < arr.length - 1 || pi < parts.length - 1 ? ' ' : ''}
                    </span>
                  ))
              ) : (
                <span key={pi}>{renderNode(part, pi)}</span>
              )
            )}
          </span>
        ))}
      </motion.span>
    </Tag>
  );
}

import { motion, useReducedMotion } from 'motion/react';

/**
 * Word-by-word mask reveal. Each word slides up from behind an overflow mask.
 * `lines` lets callers control line breaks: an array of strings or nodes.
 */
export default function SplitText({ as: Tag = 'h1', lines, className, delay = 0, stagger = 0.06, ...rest }) {
  const reduce = useReducedMotion();
  let i = 0;
  return (
    <Tag className={className} {...rest}>
      {lines.map((line, li) => (
        <span className="split-line" key={li}>
          {typeof line === 'string'
            ? line.split(' ').map((word, wi) => {
                const idx = i++;
                return (
                  <span key={wi}>
                  <span className="split-mask">
                    <motion.span
                      className="split-word"
                      initial={reduce ? false : { y: '115%' }}
                      animate={{ y: 0 }}
                      transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1], delay: delay + idx * stagger }}
                    >
                      {word}
                    </motion.span>
                  </span>
                  {' '}
                  </span>
                );
              })
            : (() => {
                const idx = i++;
                return (
                  <span className="split-mask">
                    <motion.span
                      className="split-word"
                      initial={reduce ? false : { y: '115%' }}
                      animate={{ y: 0 }}
                      transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1], delay: delay + idx * stagger }}
                    >
                      {line}
                    </motion.span>
                  </span>
                );
              })()}
        </span>
      ))}
    </Tag>
  );
}

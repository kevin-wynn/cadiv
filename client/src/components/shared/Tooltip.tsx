import { useState, useRef, useEffect } from "react";
import { GLOSSARY } from "../../lib/glossary";

/**
 * Inline acronym with hover tooltip showing the full name + plain-English explanation.
 * Usage: <Tip term="CTL" /> or <Tip term="FTP">custom label</Tip>
 */
export function Tip({
  term,
  children,
  color,
}: {
  term: string;
  children?: React.ReactNode;
  color?: string;
}) {
  const entry = GLOSSARY[term];
  const [open, setOpen] = useState(false);
  const [above, setAbove] = useState(true);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (open && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      setAbove(rect.top > 180);
    }
  }, [open]);

  if (!entry) return <span>{children || term}</span>;

  return (
    <span
      ref={ref}
      className="tip-wrap"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onClick={() => setOpen((v) => !v)}
    >
      <span className="tip-trigger" style={color ? { color } : undefined}>
        {children || term}
        <span className="tip-dot">?</span>
      </span>
      {open && (
        <span className={`tip-popup ${above ? "tip-popup--above" : "tip-popup--below"}`}>
          <span className="tip-popup-full">{entry.full}</span>
          <span className="tip-popup-desc">{entry.desc}</span>
        </span>
      )}
    </span>
  );
}

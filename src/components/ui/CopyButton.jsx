import React, { useState } from 'react';
import { FiCopy, FiCheck } from 'react-icons/fi';

/**
 * Small clipboard copy button with temporary "Copied" confirmation.
 */
export default function CopyButton({
  value,
  label = 'Copy Membership ID',
  variant = 'light',
  className = '',
}) {
  const [copied, setCopied] = useState(false);

  if (!value) return null;

  const handleCopy = async (e) => {
    e.stopPropagation();
    const text = String(value);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement('textarea');
      el.value = text;
      el.setAttribute('readonly', '');
      el.style.position = 'absolute';
      el.style.left = '-9999px';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const styles =
    variant === 'dark'
      ? copied
        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
        : 'bg-white/10 hover:bg-white/20 text-slate-200 border border-white/15'
      : copied
        ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
        : 'bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200';

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={copied ? 'Copied!' : label}
      aria-label={copied ? 'Copied!' : label}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${styles} ${className}`}
    >
      {copied ? <FiCheck className="text-[11px]" /> : <FiCopy className="text-[11px]" />}
      <span>{copied ? 'Copied' : 'Copy'}</span>
    </button>
  );
}

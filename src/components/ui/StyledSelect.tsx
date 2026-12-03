import React from 'react';
import {ChevronDown} from 'lucide-react';

interface StyledSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  compact?: boolean;
  tone?: 'default' | 'emerald';
  leadingIcon?: React.ReactNode;
  wrapperClassName?: string;
}

export const StyledSelect: React.FC<StyledSelectProps> = ({
  compact = false,
  tone = 'default',
  leadingIcon,
  wrapperClassName = '',
  className = '',
  children,
  disabled,
  ...rest
}) => {
  const heightPadding = compact
    ? `${leadingIcon ? 'pl-8' : 'pl-3'} pr-9 py-1.5 text-xs min-h-[38px]`
    : `${leadingIcon ? 'pl-9' : 'pl-3.5'} pr-10 py-2 text-sm min-h-[42px]`;

  const toneClasses =
    tone === 'emerald'
      ? 'border-emerald-200 bg-emerald-50/60 text-emerald-950 hover:border-emerald-400 focus:border-emerald-700 focus:ring-emerald-600/15'
      : 'border-slate-300/90 bg-white text-slate-800 hover:border-emerald-500/70 focus:border-emerald-700 focus:ring-emerald-600/15';

  const chevronBadge =
    tone === 'emerald'
      ? 'bg-emerald-100/90 text-emerald-800 border-emerald-200/80'
      : 'bg-slate-100/90 text-slate-600 border-slate-200/80 group-hover:bg-emerald-50 group-hover:text-emerald-800 group-hover:border-emerald-200';

  return (
    <div className={`relative group ${wrapperClassName}`}>
      {leadingIcon && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-emerald-700 flex items-center"
        >
          {leadingIcon}
        </span>
      )}
      <select
        disabled={disabled}
        className={`w-full appearance-none rounded-xl border font-medium shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-150 focus:outline-none focus:ring-2 cursor-pointer disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 disabled:border-slate-200 ${heightPadding} ${toneClasses} ${className}`}
        {...rest}
      >
        {children}
      </select>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-lg border transition-colors ${
          disabled ? 'bg-slate-200/70 text-slate-400 border-slate-200' : chevronBadge
        }`}
      >
        <ChevronDown className="w-3.5 h-3.5" />
      </span>
    </div>
  );
};

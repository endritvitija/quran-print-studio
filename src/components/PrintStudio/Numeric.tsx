import { useState, useRef } from 'react';

import { RotateCcw } from 'lucide-react';

import css from './Studio.module.scss';

export default function Numeric({
  id,
  label,
  value,
  step,
  reset,
  low,
  high,
  unit,
  onChange,
  onFocusChange,
}: {
  id: string;
  label: string;
  value: number;
  step: number;
  reset?: number;
  low: number;
  high: number;
  unit: string;
  onChange: (n: number) => void;
  onFocusChange?: (focused: boolean) => void;
}) {
  const decimal = useRef<string>();
  const [draft, set] = useState<string | null>(null);
  return (
    <label htmlFor={id}>
      {label}
      <span
        className={css.input}
        title={
          label === 'Binding gutter' ? 'Additional space reserved for book binding.' : undefined
        }
      >
        <input
          id={id}
          aria-label={label}
          type="number"
          inputMode="decimal"
          onKeyDown={(e) => {
            if (e.key === 'Home' && e.altKey && reset !== undefined) {
              e.preventDefault();
              set(null);
              onChange(reset);
              return;
            }
            if (e.key === ',') {
              e.preventDefault();
              decimal.current = `${(e.currentTarget.value || '0').split('.')[0]}.`;
              return;
            }
            if (decimal.current && /^\d$/.test(e.key)) {
              e.preventDefault();
              decimal.current += e.key;
              set(decimal.current);
              onChange(+decimal.current);
              return;
            }
            decimal.current = undefined;
          }}
          onPaste={(e) => {
            const v = e.clipboardData.getData('text').replace(',', '.');
            if (v.trim() && Number.isFinite(+v)) {
              e.preventDefault();
              set(v);
              onChange(+v);
            }
          }}
          min={low}
          max={high}
          step={step}
          title={`${low} – ${high} ${unit}`}
          value={draft ?? +value.toFixed(3)}
          onFocus={() => onFocusChange?.(true)}
          onBlur={() => {
            decimal.current = undefined;
            set(null);
            onFocusChange?.(false);
          }}
          onChange={(e) => {
            const raw = e.target.value;
            set(raw);
            if (raw !== '' && Number.isFinite(+raw)) onChange(+raw);
          }}
        />
        {unit}
        {reset !== undefined && value !== reset && (
          <button
            type="button"
            tabIndex={-1}
            className={css.revert}
            title={`Reset ${label}`}
            aria-label={`Reset ${label}`}
            onClick={() => {
              set(null);
              onChange(reset);
            }}
          >
            <RotateCcw size={12} />
          </button>
        )}
      </span>
    </label>
  );
}

import { useState } from 'react';

import css from './Studio.module.scss';

export default function Numeric({
  id,
  label,
  value,
  step,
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
  low: number;
  high: number;
  unit: string;
  onChange: (n: number) => void;
  onFocusChange?: (focused: boolean) => void;
}) {
  const [draft, set] = useState<string | null>(null);
  return (
    <label htmlFor={id}>
      {label}
      <span className={css.input}>
        <input
          id={id}
          aria-label={label}
          type="number"
          min={low}
          max={high}
          step={step}
          value={draft ?? +value.toFixed(3)}
          onFocus={() => onFocusChange?.(true)}
          onBlur={() => {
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
      </span>
    </label>
  );
}

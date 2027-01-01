import type { SmartPaginationSettings } from './engine/smartSettings';
import { smartLimits, DEFAULT_SMART_PAGINATION } from './engine/smartSettings';
import Numeric from './Numeric';
import css from './Studio.module.scss';

type Toggle = {
  [K in keyof SmartPaginationSettings]: SmartPaginationSettings[K] extends boolean ? K : never;
}[keyof SmartPaginationSettings];

export default function paginationFields(
  p: SmartPaginationSettings,
  change: (patch: Partial<SmartPaginationSettings>) => void,
) {
  const toggle = (key: Toggle, label: string, hint: string) => (
    <label className={css.check} title={hint} htmlFor={`smart-${key}`}>
      <input
        type="checkbox"
        id={`smart-${key}`}
        checked={p[key]}
        onChange={(e) => change({ [key]: e.target.checked })}
      />
      {label}
    </label>
  );
  const number = (key: keyof typeof smartLimits, label: string, hint: string, unit = '') => {
    const scale = unit === '%' && key !== 'maxPageIncreasePercent' ? 100 : 1;
    const [min, max] = smartLimits[key];
    return (
      <div className={css.smartField} title={hint}>
        <Numeric
          id={`smart-${key}`}
          label={label}
          low={min * scale}
          high={max * scale}
          step={unit === 'mm' ? 0.1 : 1}
          unit={unit}
          value={p[key] * scale}
          reset={DEFAULT_SMART_PAGINATION[key] * scale}
          onChange={(v) =>
            change(
              key === 'maxPageIncreasePercent'
                ? { mode: 'custom', maxPageIncreasePercent: v }
                : { [key]: v / scale },
            )
          }
        />
      </div>
    );
  };
  return { toggle, number };
}

/* eslint-disable max-lines -- Related project menu forms. */
/* eslint-disable i18next/no-literal-string, react-func/max-lines-per-function -- English publishing controls. */
import { useState } from 'react';

import { Copy, Trash2, Pencil, History, Columns2 } from 'lucide-react';

import { upgradeSettings, Settings } from './engine/settings';
import { Version } from './projects';
import { Scope, scopeLabel } from './Scope';
import css from './Studio.module.scss';
import { download, Store } from './usePresets';

interface Props {
  store: Store;
  action: string;
  close: () => void;
  scope: Scope;
  summary: string;
  ready: boolean;
  manage: () => void;
}
const source = 'albanian-wbw.json · print-v2.json';
const show = (v: unknown) => (typeof v === 'object' ? JSON.stringify(v) : String(v));
function changes(a: Settings, b: Settings) {
  return Object.keys(a).flatMap((key) => {
    const before = show(a[key as keyof Settings]);
    const after = show(b[key as keyof Settings]);
    return before === after ? [] : [`${key} · ${before} → ${after}`];
  });
}
export default function Projects({ store, action, scope, summary, ready, close, manage }: Props) {
  const { project, projectAction, versions, versionsChange, projects, s } = store;
  const [name, rename] = useState(() => {
    if (action === 'Rename project') return project;
    return action === 'Version history' ? '' : `${project} copy`;
  });
  const [error, report] = useState('');
  const [selected, compare] = useState('');
  const [editing, edit] = useState('');
  const perform = (fn: () => void) => {
    try {
      report('');
      fn();
    } catch (e) {
      report((e as Error).message);
    }
  };
  const update = (id: string, value?: Version) =>
    versionsChange(
      versions.flatMap((v) => {
        if (v.id !== id) return [v];
        return value ? [value] : [];
      }),
    );
  const create = () => {
    const label = name.trim();
    if (!label || versions.some((v) => v.id !== editing && v.name === label)) {
      throw Error('Use a unique version name.');
    }
    if (editing) {
      update(editing, { ...versions.find((v) => v.id === editing)!, name: label });
      edit('');
    } else {
      versionsChange([
        {
          id: crypto.randomUUID(),
          name: label,
          created: new Date().toISOString(),
          schema: 2,
          source,
          settings: s,
          scope,
          statistics: summary,
        },
        ...versions,
      ]);
    }
    rename('');
  };
  if (action === 'Version history') {
    return (
      <div className={css.info}>
        <p>
          {project} · Local snapshots of settings and source references. Restore keeps your current
          viewing range. Undo reverses a restore.
        </p>
        <form
          className={css.bar}
          onSubmit={(e) => {
            e.preventDefault();
            perform(create);
          }}
        >
          <input
            required
            aria-label="Version name"
            placeholder="Version name"
            value={name}
            onChange={(e) => rename(e.target.value)}
            maxLength={90}
          />
          <button className={css.primary} type="submit" disabled={!ready}>
            {editing ? 'Rename' : 'Create version'}
          </button>
          {editing && (
            <button
              type="button"
              onClick={() => {
                edit('');
                rename('');
              }}
            >
              Cancel
            </button>
          )}
        </form>
        {error && <p role="alert">{error}</p>}
        {!versions.length && <p>No versions yet. Save a snapshot before trying a new layout.</p>}
        {versions.map((v) => (
          <div key={v.id} className={css.version}>
            <strong>{v.name}</strong>
            <p>
              {new Date(v.created).toLocaleString()} · {scopeLabel(v.scope)}
            </p>
            <p>
              {v.statistics} · {v.settings.format} · {v.settings.size} / {v.settings.translation} pt
            </p>
            <div className={css.bar}>
              <button
                type="button"
                title="Compare version"
                onClick={() => compare(v.id === selected ? '' : v.id)}
              >
                <Columns2 size={14} />
                Compare
              </button>
              <button
                type="button"
                title="Restore version"
                onClick={() =>
                  perform(() => {
                    store.edit(upgradeSettings(v.settings));
                    close();
                  })
                }
              >
                <History size={14} />
                Restore
              </button>
              <button
                type="button"
                title="Rename version"
                aria-label="Rename version"
                onClick={() => {
                  rename(v.name);
                  edit(v.id);
                }}
              >
                <Pencil size={14} />
              </button>
              <button
                type="button"
                title="Duplicate version"
                aria-label="Duplicate version"
                onClick={() =>
                  versionsChange([
                    {
                      ...v,
                      id: crypto.randomUUID(),
                      created: new Date().toISOString(),
                      name: `${v.name} copy ${versions.length + 1}`,
                    },
                    ...versions,
                  ])
                }
              >
                <Copy size={14} />
              </button>
              <button
                type="button"
                title="Delete version"
                aria-label="Delete version"
                onClick={() => {
                  if (window.confirm(`Delete version “${v.name}”?`)) {
                    update(v.id);
                    edit('');
                    rename('');
                  }
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
            {selected === v.id && (
              <div>
                <p>
                  {v.source} · Schema {v.schema}
                </p>
                <p>Version → current project</p>
                {changes(upgradeSettings(v.settings), s).join('\n') || 'Identical settings'}
              </div>
            )}
          </div>
        ))}
      </div>
    );
  }
  if (action === 'Manage presets') {
    return (
      <div className={css.info}>
        <p>
          Presets reuse typography and layout settings across projects. Selecting one applies its
          settings to {project}.
        </p>
        {Object.keys(store.list).map((k) => (
          <button
            type="button"
            key={k}
            aria-pressed={k === store.name}
            onClick={() => {
              store.select(k);
              close();
            }}
          >
            {k} · {store.custom[k] ? 'Saved' : 'Built in'}
          </button>
        ))}
        {!Object.keys(store.custom).length && <p>No custom presets saved yet.</p>}
        <button type="button" onClick={() => store.save('Duplicate')}>
          Save a copy as preset
        </button>
        <button
          type="button"
          onClick={() => {
            close();
            manage();
          }}
        >
          Open preset controls
        </button>
      </div>
    );
  }
  if (action === 'Export settings') {
    return (
      <div className={css.info}>
        <p>
          Download typography, labels and layout settings. The JSON backup includes manual changes,
          review records and private notes.
        </p>
        <button
          type="button"
          disabled={!ready}
          onClick={() => {
            download(
              new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' }),
              'print-settings.json',
            );
            close();
          }}
        >
          Download JSON
        </button>
      </div>
    );
  }
  if (action === 'Import settings') {
    return (
      <div className={css.info}>
        <label htmlFor="import-file">
          Choose a Print Studio JSON file
          <input
            id="import-file"
            type="file"
            accept=".json"
            onChange={async (e) => {
              await store.restore(e.target.files?.[0]);
              close();
            }}
          />
        </label>
      </div>
    );
  }
  if (action === 'Open project') {
    return (
      <div className={css.info}>
        {!projects.length && (
          <p>No other projects on this device. Choose Save as to start another edition.</p>
        )}
        {projects.map((key) => (
          <button
            type="button"
            key={key}
            onClick={() =>
              perform(() => {
                projectAction(action, key);
                close();
              })
            }
          >
            {key}
          </button>
        ))}
        {error && <p role="alert">{error}</p>}
      </div>
    );
  }
  if (!['Rename project', 'Save as', 'Duplicate project'].includes(action)) return null;
  return (
    <form
      className={css.info}
      onSubmit={(e) => {
        e.preventDefault();
        perform(() => {
          projectAction(action, name.trim());
          close();
        });
      }}
    >
      <label htmlFor="project-name">
        Project name
        <input
          id="project-name"
          required
          value={name}
          maxLength={90}
          onChange={(e) => rename(e.target.value)}
        />
      </label>
      <p>Projects are stored locally in this browser. Export settings to keep a separate backup.</p>
      {error && <p role="alert">{error}</p>}
      <button className={css.primary} type="submit">
        {action}
      </button>
    </form>
  );
}

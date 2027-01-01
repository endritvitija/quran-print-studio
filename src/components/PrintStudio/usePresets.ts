/* eslint-disable max-lines, react-func/max-lines-per-function -- Single undo and persistence transaction. */
import { useState, useLayoutEffect, useRef } from 'react';

import { checkSettings, upgradeSettings, presets, Settings } from './engine/settings';
import { load, persist, switchProject, initial, Version } from './projects';

export function download(file: Blob, name: string) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function usePresets() {
  const [linked, link] = useState(false);
  const [loaded] = useState(load);
  const [state, set] = useState(loaded.state);
  const [saveStatus, report] = useState(loaded.blocked ? 'Save failed' : 'Unsaved changes');
  const [accepted, accept] = useState<Settings>();
  const [past, back] = useState<Settings[]>([]);
  const [future, ahead] = useState<Settings[]>([]);
  const { name, value: s, custom } = state;
  const list: Record<string, Settings> = { ...presets, ...custom };
  const latest = useRef(state);
  latest.current = state;
  const valid = useRef(false);
  valid.current = accepted === s && !loaded.blocked;
  const write = () => {
    if (!valid.current) return;
    try {
      persist(latest.current);
      report('All changes saved');
    } catch {
      report('Save failed');
    }
  };
  useLayoutEffect(() => {
    if (loaded.blocked) {
      report('Save failed');
      return undefined;
    }
    if (accepted !== state.value) {
      report('Unsaved changes');
      return undefined;
    }
    report('Saving…');
    const timer = setTimeout(write, 350);
    const flush = () => {
      if (document.hidden) write();
    };
    window.addEventListener('pagehide', write);
    document.addEventListener('visibilitychange', flush);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pagehide', write);
      document.removeEventListener('visibilitychange', flush);
    };
  }, [accepted, state, loaded]);
  const saveNow = () => {
    if (accepted !== s) {
      report('Unsaved changes');
      return;
    }
    if (
      loaded.blocked &&
      !window.confirm('Stored settings could not be read. Replace them with this project?')
    ) {
      return;
    }
    loaded.blocked = false;
    const next = { ...state, saved: s };
    try {
      persist(next);
      set(next);
      report('All changes saved');
    } catch {
      report('Save failed');
    }
  };
  const projectAction = (action: string, key: string) => {
    if (!key.trim() || key in Object.prototype || key === state.project) {
      throw Error('Choose a different project name.');
    }
    if (action !== 'Open project' && key in state.projects) {
      throw Error('This project already exists.');
    }
    if (action === 'Rename project') {
      set({ ...state, project: key });
      return;
    }
    if (accepted !== s) throw Error('Wait for a valid layout before switching projects.');
    set(switchProject(state, key, action !== 'Open project'));
    back([]);
    ahead([]);
  };
  const edit = (patch: Partial<Settings>) => {
    back([...past.slice(-49), s]);
    ahead([]);
    const value = { ...s, ...patch };
    set({ ...state, value });
    // A guide edit may fail the asynchronous whole-book layout check.
    return {
      value,
      rollback: () => {
        set(state);
        back(past);
        ahead(future);
      },
    };
  };
  const select = (key: string) => {
    if (!list[key]) return;
    set({ ...state, name: key, value: { ...list[key], manual: s.manual } });
    back([...past.slice(-49), s]);
    ahead([]);
  };
  const undo = () => {
    if (past.length) {
      set({ ...state, value: past[past.length - 1] });
      ahead([s, ...future]);
      back(past.slice(0, -1));
    }
  };
  const redo = () => {
    if (future.length) {
      set({ ...state, value: future[0] });
      ahead(future.slice(1));
      back([...past, s]);
    }
  };
  const save = (action = 'Save') => {
    try {
      checkSettings(s);
      const key =
        action === 'Save' && custom[name]
          ? name
          : window.prompt(`${action} preset`, action === 'Rename' ? name : `${name} copy`)?.trim();
      if (!key || (key === name && action === 'Rename')) return;
      if (key in list && !(key === name && action === 'Save')) {
        throw Error('Please choose a unique preset name.');
      }
      const items = { ...custom, [key]: { ...s, manual: undefined } };
      if (action === 'Rename') delete items[name];
      set({ ...state, custom: items, name: key });
    } catch (e) {
      window.alert((e as Error).message);
    }
  };
  const remove = () => {
    if (!custom[name] || !window.confirm(`Delete ${name}?`)) return;
    const items = { ...custom };
    delete items[name];
    set({ ...state, custom: items, name: initial });
  };
  const restore = async (file?: File) => {
    if (!file) return;
    try {
      const value = JSON.parse(await file.text());
      edit(upgradeSettings(value));
    } catch (e) {
      window.alert((e as Error).message);
    }
  };
  return {
    s,
    list,
    linked,
    link,
    accept,
    saveStatus,
    saveNow,
    projectAction,
    project: state.project,
    projects: Object.keys(state.projects),
    versions: state.versions,
    resetSaved: () => edit({ manual: undefined, ...state.saved }),
    versionsChange: (versions: Version[]) => set({ ...state, versions }),
    name,
    custom,
    edit,
    select,
    save,
    saveCandidate: (value: Settings) => {
      const key = window.prompt('Save as new preset', `${name} optimized`)?.trim();
      if (!key) return;
      if (key in list) {
        window.alert('Please choose a unique preset name.');
        return;
      }
      set({ ...state, custom: { ...custom, [key]: { ...value, manual: undefined } } });
    },
    remove,
    restore,
    undo,
    redo,
    canUndo: !!past.length,
    canRedo: !!future.length,
  };
}
export type Store = ReturnType<typeof usePresets>;

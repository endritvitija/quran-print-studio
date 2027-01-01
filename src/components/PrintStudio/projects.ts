import { defaults, presets, Settings, upgradeSettings, checkSettings } from './engine/settings';
import type { Scope } from './Scope';

export const storageKey = 'quran-print-v1';
export const initial = Object.keys(presets)[0];
export interface Version {
  id: string;
  name: string;
  created: string;
  schema: 2;
  settings: Settings;
  scope: Scope;
  statistics?: string;
  source: string;
}
export interface Project {
  value: Settings;
  name: string;
  versions: Version[];
  saved: Settings;
}
export interface State extends Project {
  project: string;
  custom: Record<string, Settings>;
  projects: Record<string, Project>;
}
const fresh = (): State => ({
  project: initial,
  name: initial,
  value: defaults,
  saved: defaults,
  custom: {},
  projects: {},
  versions: [],
});
export function read(): State {
  const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
  if (!saved) return fresh();
  if (!saved.v2Defaults) {
    Object.assign(saved.value, { arabic: defaults.arabic, latin: defaults.latin });
  }
  if (!saved.simpleHeaders) {
    Object.assign(saved.value, { arabicTitle: false, surahNumber: false, ayahRange: false });
  }
  const custom: Record<string, Settings> = {};
  Object.keys(saved.custom || {}).forEach((key) => {
    custom[key] = upgradeSettings(saved.custom[key]);
  });
  const value = upgradeSettings(saved.value);
  if (!(saved.name in { ...presets, ...custom })) saved.name = initial;
  return {
    ...fresh(),
    ...saved,
    custom,
    project: saved.project || saved.name,
    value,
    saved: saved.saved ? upgradeSettings(saved.saved) : value,
  };
}
export function load() {
  try {
    return { state: read(), blocked: false };
  } catch {
    return { state: fresh(), blocked: true };
  }
}
export function persist(state: State) {
  checkSettings(state.value);
  localStorage.setItem(
    storageKey,
    JSON.stringify({ ...state, v2Defaults: true, simpleHeaders: true, schema: 2 }),
  );
}
export function switchProject(state: State, key: string, duplicate: boolean): State {
  const { value, name, saved, versions, project, projects } = state;
  const target = duplicate ? { value, name, saved: value, versions: [] } : projects[key];
  if (!target || key === project) return state;
  const next = { ...projects, [project]: { value, name, saved, versions } };
  delete next[key];
  return {
    ...state,
    ...target,
    name: target.name in { ...presets, ...state.custom } ? target.name : initial,
    value: upgradeSettings(target.value),
    saved: upgradeSettings(target.saved),
    projects: next,
    project: key,
  };
}

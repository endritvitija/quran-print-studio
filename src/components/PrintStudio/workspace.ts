import { createContext, useContext } from 'react';

import type { Word } from './engine/source';

export interface Picked {
  kind: string;
  page: number;
  word?: Word;
  key?: number;
}
export interface View {
  selection?: Picked;
  pick: (v?: Picked) => void;
  focus: boolean;
  toggleFocus: () => void;
  rulers: boolean;
  toggleRulers: () => void;
  reading: boolean;
  toggleReading: () => void;
  view: string;
  setView: (v: string) => void;
  fit: string;
  setFit: (v: string) => void;
}
export const Workspace = createContext<View | null>(null);
export const useWorkspace = () => useContext(Workspace)!;
export function editable(e: KeyboardEvent) {
  return !!(e.target as HTMLElement)?.closest?.('input,textarea,select,[contenteditable],dialog');
}

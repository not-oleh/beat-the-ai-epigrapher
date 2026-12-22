// localStorage when it works, memory when it doesn't (private mode, blocked cookies).
const KEY = 'beat-the-epigrapher:v1';
let memory = {};
export let persistent = true;
try { localStorage.setItem(KEY + ':probe', '1'); localStorage.removeItem(KEY + ':probe'); }
catch { persistent = false; }

export function load() {
  if (persistent) try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
  return memory;
}
export function save(patch) {
  memory = { ...load(), ...patch };
  if (persistent) try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { persistent = false; }
}

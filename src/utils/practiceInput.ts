export function performanceKey(event: Pick<KeyboardEvent, 'code' | 'key' | 'ctrlKey' | 'altKey' | 'metaKey'>): string | null {
  if (event.ctrlKey || event.altKey || event.metaKey) return null;
  const key = /^Key[A-Z]$/.test(event.code) ? event.code.slice(3) : event.key.toUpperCase();
  return 'QWERTYUASDFGHJZXCVBNM'.includes(key) && key.length === 1 ? key : null;
}

export function bindPracticeInput(studio: HTMLElement, buttons: HTMLButtonElement[], play: (key: string) => void, suspend: () => void) {
  const sources = new Map<string, string>();
  const refresh = () => buttons.forEach(button => button.classList.toggle('pressed', [...sources.values()].includes(button.dataset.key || '')));
  const press = (source: string, key: string) => {
    if (sources.has(source)) return;
    const alreadyHeld = [...sources.values()].includes(key);
    sources.set(source, key); refresh();
    if (!alreadyHeld) play(key);
  };
  const release = (source: string) => { sources.delete(source); refresh(); };
  buttons.forEach(button => {
    button.addEventListener('pointerdown', event => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault(); studio.focus({ preventScroll: true });
      button.setPointerCapture(event.pointerId);
      press('pointer:' + event.pointerId, button.dataset.key || '');
    });
    const up = (event: PointerEvent) => release('pointer:' + event.pointerId);
    button.addEventListener('pointerup', up);
    button.addEventListener('pointercancel', up);
    button.addEventListener('lostpointercapture', up);
    button.addEventListener('click', event => {
      if (event.detail !== 0) return;
      const source='accessible:'+(button.dataset.key || '');
      press(source, button.dataset.key || ''); window.setTimeout(() => release(source), 130);
    });
  });
  window.addEventListener('keydown', event => {
    const target=event.target as HTMLElement;
    if (!studio.contains(target) || target.closest('input,textarea,select,[contenteditable="true"],.custom-select')) return;
    const key=performanceKey(event);
    if (!key || event.repeat) return;
    event.preventDefault(); press('keyboard:'+key,key);
  });
  window.addEventListener('keyup', event => {
    const key=performanceKey({ ...event, code:event.code, key:event.key, ctrlKey:false, altKey:false, metaKey:false });
    if (key) release('keyboard:'+key);
  });
  const reset = () => { sources.clear(); refresh(); suspend(); };
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', () => { if(document.hidden)reset(); });
  return reset;
}

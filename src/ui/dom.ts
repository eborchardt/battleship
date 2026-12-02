type Attrs = Record<string, string | number | boolean | undefined>;

/** Creates an element. `class` and `text` are shorthands; `false` and `undefined` attributes are skipped. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  children: (Node | string)[] = [],
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k === 'text') el.textContent = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  el.append(...children);
  return el;
}

/** A polite live region; every call announces its text once. */
export function createAnnouncer(): { el: HTMLElement; say(text: string): void } {
  const el = h('div', { class: 'visually-hidden', 'aria-live': 'polite', role: 'status' });
  return {
    el,
    say(text: string) {
      el.textContent = '';
      requestAnimationFrame(() => (el.textContent = text));
    },
  };
}

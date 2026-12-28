import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react';

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function focusableIn(node: HTMLElement): HTMLElement[] {
  return Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => el.getClientRects().length > 0 && !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true',
  );
}

/**
 * Move focus into an open dialog, keep Tab and Shift+Tab inside it, and
 * return focus to the element that opened it when the dialog closes.
 */
export function useFocusTrap<T extends HTMLElement>(active = true): RefObject<T | null> {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    if (!active) return undefined;
    const node = ref.current;
    if (!node) return undefined;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // Focus the dialog heading so screen readers name the dialog, then let Tab reach its controls.
    const initialFocus = node.querySelector<HTMLElement>('h1, h2, h3, h4, h5, h6, [role="heading"]') ?? node;
    if (!initialFocus.hasAttribute('tabindex')) {
      initialFocus.setAttribute('tabindex', '-1');
    }
    initialFocus.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const items = focusableIn(node);
      if (items.length === 0) {
        event.preventDefault();
        initialFocus.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const current = document.activeElement;
      if (event.shiftKey) {
        if (current === first || current === initialFocus || !node.contains(current)) {
          event.preventDefault();
          last.focus();
        }
      } else if (current === last || current === initialFocus || !node.contains(current)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (previous && document.contains(previous)) previous.focus({ preventScroll: true });
    };
  }, [active]);
  return ref;
}

/** Arrow, Home and End keys move between the tabs of a role="tablist". */
export function onTabListKeyDown(event: ReactKeyboardEvent<HTMLElement>) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]:not([disabled])'));
  if (tabs.length === 0) return;
  const current = tabs.indexOf(document.activeElement as HTMLElement);
  let next = current;
  if (event.key === 'ArrowRight') next = current < 0 ? 0 : (current + 1) % tabs.length;
  else if (event.key === 'ArrowLeft') next = current <= 0 ? tabs.length - 1 : current - 1;
  else if (event.key === 'Home') next = 0;
  else next = tabs.length - 1;
  event.preventDefault();
  const target = tabs[next];
  target.focus();
  target.click();
}

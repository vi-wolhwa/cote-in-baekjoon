/**
 * 새 소식 read state (#276, ADR-0020), kept in step with other tabs: which release the bell
 * was last opened at, and which releases were opened (their notes or one of their features).
 */
import { useEffect, useState } from 'preact/hooks';
import {
  NEWS_AFTER_KEY,
  NEWS_OPENED_KEY,
  NEWS_SEEN_KEY,
  parseNewsState,
  type NewsState,
} from '@/shared/news';

const KEYS = [NEWS_SEEN_KEY, NEWS_OPENED_KEY, NEWS_AFTER_KEY];

export function useNews() {
  const [state, setState] = useState<NewsState>({ opened: [] });
  // Until storage answers, no dot: never a dot that disappears a moment later.
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let live = true;
    const load = () =>
      browser.storage.local.get(KEYS).then(
        (items) => {
          if (!live) return;
          setState(parseNewsState(items));
          setLoaded(true);
        },
        () => undefined,
      );
    void load();
    const onChanged = (changes: Record<string, unknown>, area: string) => {
      if (area === 'local' && KEYS.some((k) => k in changes)) void load();
    };
    browser.storage.onChanged.addListener(onChanged);
    return () => {
      live = false;
      browser.storage.onChanged.removeListener(onChanged);
    };
  }, []);

  /** The bell was opened: news up to `version` is seen. */
  const markSeen = (version: string) => {
    if (state.seen === version) return;
    setState((s) => ({ ...s, seen: version }));
    browser.storage.local.set({ [NEWS_SEEN_KEY]: version }).catch(() => undefined);
  };

  /** A release's notes or one of its features was opened: its red dot goes away. */
  const markOpened = (version: string) => {
    if (state.opened.includes(version)) return;
    const opened = [...state.opened, version].slice(-100);
    setState((s) => ({ ...s, opened }));
    browser.storage.local.set({ [NEWS_OPENED_KEY]: opened }).catch(() => undefined);
  };

  return { state, loaded, markSeen, markOpened };
}

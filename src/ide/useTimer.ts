/**
 * The sidebar timer's state for one problem: loaded from and saved to `timer:{id}`, kept in
 * step with other tabs showing the same problem, and a clock that ticks only while needed.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import * as store from './storage';
import {
  HEARTBEAT_MS,
  initialTimer,
  markSeen,
  parseTimer,
  pauseForClose,
  resumeOnOpen,
  settle,
  timerKey,
  type TimerState,
} from './timer';

export type TimerAction = (state: TimerState, now: number) => TimerState;

export function useTimer(problemId: number) {
  const [state, setState] = useState<TimerState>(initialTimer);
  const current = useRef(state);
  current.current = state;

  useEffect(() => {
    let live = true;
    setState(initialTimer());
    store.loadTimer(problemId).then(
      (saved) => {
        if (!live || !saved) return;
        // Paused when its IDE closed (or left running by one that went away without saying
        // so): it goes on now that it is open again (#266).
        const now = Date.now();
        const opened = resumeOnOpen(settle(saved, now), now);
        current.current = opened;
        setState(opened);
        if (opened !== saved) store.saveTimer(problemId, opened).catch(() => undefined);
      },
      () => undefined,
    );
    // Another tab with the same problem started or reset it.
    const key = timerKey(problemId);
    const onChanged = (changes: Record<string, { newValue?: unknown }>, area: string) => {
      if (area !== 'local' || problemId <= 0 || !(key in changes)) return;
      const next = parseTimer(changes[key]?.newValue) ?? initialTimer();
      // Another IDE showing it closed: this one is still open, so it keeps going.
      if (next.autoPaused) {
        current.current = next;
        update((s, at) => resumeOnOpen(s, at));
      } else setState(next);
    };
    browser.storage.onChanged.addListener(onChanged);
    return () => {
      live = false;
      browser.storage.onChanged.removeListener(onChanged);
    };
  }, [problemId]);

  const update = (action: TimerAction) => {
    const next = action(current.current, Date.now());
    if (next === current.current) return;
    current.current = next;
    setState(next);
    store.saveTimer(problemId, next).catch(() => undefined);
  };

  // Closing the IDE (돌아가기, closing the tab, leaving the page) pauses it (#266). Switching
  // to another tab does not: the page stays open.
  useEffect(() => {
    const onHide = () => update((s, at) => pauseForClose(s, at));
    window.addEventListener('pagehide', onHide);
    return () => window.removeEventListener('pagehide', onHide);
  }, [problemId]);

  // While it runs, mark it as still shown, for when the browser goes away without pagehide.
  useEffect(() => {
    if (!state.running) return;
    const id = setInterval(() => update((s, at) => markSeen(s, at)), HEARTBEAT_MS);
    return () => clearInterval(id);
  }, [problemId, state.running]);

  const now = useNow(state.running);
  return { state, now, update };
}

/**
 * The current time, refreshed four times a second while `active` so the shown second never
 * lags by much. The time itself always comes from Date.now(), not from counting ticks.
 */
function useNow(active: boolean): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    setNow(Date.now());
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [active]);
  return active ? now : Date.now();
}

/** '제출 코드에 풀이 시간 남기기' (#263): one choice for every problem, kept across tabs. */
export function useTimeComment(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    store.loadTimeComment().then(
      (v) => live && setOn(v),
      () => undefined,
    );
    const onChanged = (changes: Record<string, { newValue?: unknown }>, area: string) => {
      if (area === 'local' && store.TIME_COMMENT_KEY in changes) {
        setOn(changes[store.TIME_COMMENT_KEY]?.newValue === true);
      }
    };
    browser.storage.onChanged.addListener(onChanged);
    return () => {
      live = false;
      browser.storage.onChanged.removeListener(onChanged);
    };
  }, []);
  const change = (next: boolean) => {
    setOn(next);
    store.saveTimeComment(next).catch(() => undefined);
  };
  return [on, change];
}

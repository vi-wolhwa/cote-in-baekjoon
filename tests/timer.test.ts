import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DURATION_MS,
  describeMinutes,
  displayMs,
  durationFrom,
  elapsed,
  formatState,
  formatTime,
  initialTimer,
  isActive,
  isFinished,
  isIdle,
  isValidDuration,
  markSeen,
  overtime,
  pauseForClose,
  resumeOnOpen,
  parseTimer,
  pause,
  remaining,
  reset,
  restart,
  setDuration,
  setMode,
  settle,
  splitDuration,
  STALE_MS,
  start,
  timerKey,
  type TimerState,
} from '@/ide/timer';

const T0 = 1_700_000_000_000;
const MIN = 60_000;

describe('stopwatch', () => {
  it('starts as an idle stopwatch with a 30-minute countdown ready', () => {
    const s = initialTimer();
    expect(s).toEqual({ mode: 'stopwatch', running: false, elapsedMs: 0, durationMs: 30 * MIN });
    expect(isIdle(s)).toBe(true);
    expect(isActive(s)).toBe(false);
    expect(formatState(s, T0)).toBe('00:00');
  });

  it('counts across pause and resume from timestamps', () => {
    let s = start(initialTimer(), T0);
    expect(s).toMatchObject({ running: true, startedAt: T0 });
    expect(elapsed(s, T0 + 5_000)).toBe(5_000);
    s = pause(s, T0 + 5_000);
    expect(s).toEqual({
      mode: 'stopwatch',
      running: false,
      elapsedMs: 5_000,
      durationMs: 30 * MIN,
    });
    // Paused time does not count.
    expect(elapsed(s, T0 + 60_000)).toBe(5_000);
    s = start(s, T0 + 60_000);
    expect(elapsed(s, T0 + 62_500)).toBe(7_500);
    expect(formatState(s, T0 + 62_500)).toBe('00:07');
    expect(isFinished(s, T0 + 10 * 3_600_000)).toBe(false);
  });

  it('ignores start while running and pause while paused', () => {
    const running = start(initialTimer(), T0);
    expect(start(running, T0 + 1_000)).toBe(running);
    const paused = pause(running, T0 + 1_000);
    expect(pause(paused, T0 + 2_000)).toBe(paused);
  });

  it('treats a start time in the future (clock moved back) as now', () => {
    const s = start(initialTimer(), T0);
    expect(elapsed(s, T0 - 10_000)).toBe(0);
  });

  it('resets to zero and keeps the mode and duration', () => {
    const s = reset(pause(start(setMode(initialTimer(), 'timer'), T0), T0 + 3_000));
    expect(s).toEqual({ mode: 'timer', running: false, elapsedMs: 0, durationMs: 30 * MIN });
  });
});

describe('countdown timer', () => {
  const timer = (minutes = 30) => setDuration(setMode(initialTimer(), 'timer'), minutes * MIN);

  it('counts down and rounds the shown second up', () => {
    const s = start(timer(), T0);
    expect(formatState(s, T0)).toBe('30:00');
    expect(formatState(s, T0 + 400)).toBe('30:00');
    expect(formatState(s, T0 + 1_000)).toBe('29:59');
    expect(remaining(s, T0 + 10 * MIN)).toBe(20 * MIN);
    expect(displayMs(s, T0 + 10 * MIN)).toBe(20 * MIN);
  });

  it('finishes at zero, then counts the time over up from zero (#265)', () => {
    const s = start(timer(1), T0);
    expect(isFinished(s, T0 + MIN - 1)).toBe(false);
    expect(formatState(s, T0 + MIN - 1)).toBe('00:01');
    expect(isFinished(s, T0 + MIN)).toBe(true);
    expect(formatState(s, T0 + MIN)).toBe('00:00');
    expect(formatState(s, T0 + MIN + 1_900)).toBe('00:01');
    expect(remaining(s, T0 + 5 * MIN)).toBe(0);
    expect(overtime(s, T0 + 5 * MIN)).toBe(4 * MIN);
    expect(formatState(s, T0 + 5 * MIN)).toBe('04:00');
    // Paused and resumed past the end: the whole time is kept.
    const paused = pause(s, T0 + 5 * MIN);
    expect(paused.elapsedMs).toBe(5 * MIN);
    const resumed = start(paused, T0 + 9 * MIN);
    expect(elapsed(resumed, T0 + 10 * MIN)).toBe(6 * MIN);
    const again = restart(paused, T0 + 6 * MIN);
    expect(again).toMatchObject({ running: true, startedAt: T0 + 6 * MIN, elapsedMs: 0 });
  });

  it('changes the mode and the duration only while idle', () => {
    const running = start(timer(), T0);
    expect(setMode(running, 'stopwatch')).toBe(running);
    expect(setDuration(running, 60 * MIN)).toBe(running);
    const paused = pause(running, T0 + 1_000);
    expect(setMode(paused, 'stopwatch')).toBe(paused);
    expect(setMode(reset(paused), 'stopwatch').mode).toBe('stopwatch');
    expect(setDuration(timer(), 90 * MIN).durationMs).toBe(90 * MIN);
  });
});

describe('durations', () => {
  it('accepts whole minutes from 1분 to 9시간 59분', () => {
    expect(isValidDuration(MIN)).toBe(true);
    expect(isValidDuration(DEFAULT_DURATION_MS)).toBe(true);
    expect(isValidDuration((9 * 60 + 59) * MIN)).toBe(true);
    for (const bad of [0, -MIN, 30_000, 10 * 60 * MIN, MIN + 1, Number.NaN, '60000', undefined]) {
      expect(isValidDuration(bad)).toBe(false);
    }
    expect(setDuration(setMode(initialTimer(), 'timer'), 0).durationMs).toBe(30 * MIN);
  });

  it('reads the hour and minute fields', () => {
    expect(durationFrom(0, 30)).toBe(30 * MIN);
    expect(durationFrom(1, 30)).toBe(90 * MIN);
    expect(durationFrom(0, 0)).toBeUndefined();
    expect(durationFrom(0, 60)).toBeUndefined();
    expect(durationFrom(10, 0)).toBeUndefined();
    expect(durationFrom(1.5, 0)).toBeUndefined();
    expect(splitDuration(150 * MIN)).toEqual({ hours: 2, minutes: 30 });
  });

  it('describes minutes in Korean', () => {
    expect(describeMinutes(30)).toBe('30분');
    expect(describeMinutes(60)).toBe('1시간');
    expect(describeMinutes(90)).toBe('1시간 30분');
  });
});

describe('formatTime', () => {
  it('uses mm:ss under an hour and h:mm:ss from an hour', () => {
    expect(formatTime(0)).toBe('00:00');
    expect(formatTime(5_999)).toBe('00:05');
    expect(formatTime(5_001, 'up')).toBe('00:06');
    expect(formatTime(754_000)).toBe('12:34');
    expect(formatTime(3_600_000)).toBe('1:00:00');
    expect(formatTime(3_723_000)).toBe('1:02:03');
    expect(formatTime(-5)).toBe('00:00');
  });
});

describe('closing the IDE (#266)', () => {
  it('a run starts seen and stays seen while an IDE shows it', () => {
    const s = start(initialTimer(), T0);
    expect(s.seenAt).toBe(T0);
    expect(markSeen(s, T0 + 15_000).seenAt).toBe(T0 + 15_000);
    expect(markSeen(pause(s, T0 + 5_000), T0 + 15_000)).not.toHaveProperty('seenAt');
  });

  it('a run its IDE left without pausing stops when it was last seen', () => {
    const s = markSeen(start(initialTimer(), T0), T0 + 30_000);
    // Opened again soon (another tab still shows it, or a reload): still running.
    expect(settle(s, T0 + 30_000 + STALE_MS)).toBe(s);
    const later = settle(s, T0 + 10 * MIN);
    expect(later).toMatchObject({ running: false, elapsedMs: 30_000, autoPaused: true });
    expect(later).not.toHaveProperty('seenAt');
    // Opened again: it goes on from 30 s by itself.
    const opened = resumeOnOpen(later, T0 + 10 * MIN);
    expect(opened).toMatchObject({ running: true, startedAt: T0 + 10 * MIN, elapsedMs: 30_000 });
    expect(opened).not.toHaveProperty('autoPaused');
  });

  it('closing pauses a run and opening again resumes it; a paused one stays paused', () => {
    const closed = pauseForClose(start(initialTimer(), T0), T0 + 5_000);
    expect(closed).toMatchObject({ running: false, elapsedMs: 5_000, autoPaused: true });
    expect(elapsed(resumeOnOpen(closed, T0 + MIN), T0 + MIN + 1_000)).toBe(6_000);
    const paused = pause(start(initialTimer(), T0), T0 + 5_000);
    expect(pauseForClose(paused, T0 + 9_000)).toBe(paused);
    expect(resumeOnOpen(paused, T0 + MIN)).toBe(paused);
    expect(parseTimer(JSON.parse(JSON.stringify(closed)))).toEqual(closed);
    // The user pausing it themselves clears the mark.
    expect(pause(resumeOnOpen(closed, T0 + MIN), T0 + 2 * MIN)).not.toHaveProperty('autoPaused');
  });

  it('keeps running a run saved before #266 (no seenAt) and paused ones as they are', () => {
    const old: TimerState = { ...start(initialTimer(), T0) };
    delete old.seenAt;
    expect(settle(old, T0 + 10 * MIN)).toBe(old);
    const paused = pause(start(initialTimer(), T0), T0 + 1_000);
    expect(settle(paused, T0 + 10 * MIN)).toBe(paused);
  });
});

describe('stored timer', () => {
  const valid: TimerState = {
    mode: 'timer',
    running: true,
    startedAt: T0,
    elapsedMs: 1_000,
    durationMs: 60 * MIN,
  };

  it('uses timer:{problemId}', () => {
    expect(timerKey(1000)).toBe('timer:1000');
  });

  it('reads a valid state, also after a JSON round trip', () => {
    expect(parseTimer(valid)).toEqual(valid);
    expect(parseTimer({ ...valid, seenAt: T0 + 9 })).toEqual({ ...valid, seenAt: T0 + 9 });
    expect(parseTimer({ ...valid, seenAt: 'x' })).toEqual(valid);
    const paused = pause(valid, T0 + 1_000);
    expect(parseTimer(JSON.parse(JSON.stringify(paused)))).toEqual(paused);
  });

  it('refuses anything else', () => {
    for (const bad of [
      undefined,
      null,
      'timer',
      [],
      { ...valid, mode: 'clock' },
      { ...valid, running: 'yes' },
      { ...valid, elapsedMs: -1 },
      { ...valid, elapsedMs: Number.POSITIVE_INFINITY },
      { ...valid, elapsedMs: 1e15 },
      { ...valid, durationMs: 0 },
      { ...valid, durationMs: 12 * 60 * MIN },
      { ...valid, startedAt: undefined },
      { ...valid, startedAt: 'now' },
      { ...valid, startedAt: -5 },
    ]) {
      expect(parseTimer(bad)).toBeUndefined();
    }
  });

  it('drops a start time on a paused state', () => {
    expect(parseTimer({ ...valid, running: false })).toEqual({
      mode: 'timer',
      running: false,
      elapsedMs: 1_000,
      durationMs: 60 * MIN,
    });
  });
});

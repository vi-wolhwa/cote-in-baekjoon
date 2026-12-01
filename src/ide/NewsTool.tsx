/**
 * 새 소식 at the top of the right sidebar (#276, docs/design/ide-spec.md §10): a bell with a
 * red dot while a newer release is out, and a popover listing the releases, newest first,
 * each with its new features. A release keeps its own red dot until its notes or one of its
 * features is opened. Links open in a new tab.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { bellUnread, isUnread, shownReleases, type ShownRelease } from '@/shared/news';
import { releasesUrl } from '@/shared/update-notice';
import { BellIcon, ExternalIcon } from './icons';
import { useNews } from './useNews';

export function NewsTool() {
  const version = browser.runtime.getManifest().version;
  const releases = shownReleases(version);
  const { state, loaded, markSeen, markOpened } = useNews();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const dot = loaded && bellUnread(releases, state, version);

  // Clicking anywhere else closes the popover (the timer's does the same).
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const onToggle = () => {
    const next = !open;
    setOpen(next);
    // Opening the bell is enough to clear its dot; the releases keep theirs.
    if (next && releases[0]) markSeen(releases[0].version);
  };

  return (
    <div
      class="news-tool"
      ref={root}
      onKeyDown={(e) => {
        if (open && e.key === 'Escape') {
          e.preventDefault();
          setOpen(false);
          toggle.current?.focus();
        }
      }}
    >
      <button
        ref={toggle}
        type="button"
        class={`sidebar-button news-button${open ? ' is-open' : ''}`}
        title="새 소식"
        aria-label={dot ? '새 소식 (읽지 않은 소식 있음)' : '새 소식'}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={onToggle}
      >
        <BellIcon />
        {dot && <span class="news-badge" data-testid="news-badge" aria-hidden="true" />}
      </button>
      {open && (
        <div class="news-pop" role="dialog" aria-label="새 소식">
          <header class="news-head">
            <b>새 소식</b>
            <span>새 버전과 기능</span>
          </header>
          <div class="news-list">
            {releases.map((r) => (
              <Release
                key={r.version}
                release={r}
                unread={loaded && isUnread(r, state, version)}
                onOpen={() => markOpened(r.version)}
              />
            ))}
          </div>
          <footer class="news-foot">
            <a href={releasesUrl()} target="_blank" rel="noopener noreferrer">
              모든 릴리스 보기 <ExternalIcon size={12} />
            </a>
          </footer>
        </div>
      )}
    </div>
  );
}

function Release(props: { release: ShownRelease; unread: boolean; onOpen: () => void }) {
  const { release: r, unread, onOpen } = props;
  // A middle click or Ctrl+click opens the link too: it counts as opened.
  const opened = { onClick: onOpen, onAuxClick: onOpen };
  return (
    <section class="news-group" data-version={r.version} aria-label={`v${r.version}`}>
      <a class="news-version" href={r.link} target="_blank" rel="noopener noreferrer" {...opened}>
        <span class={`news-dot${unread ? ' is-unread' : ''}`} aria-hidden="true" />
        {unread && <span class="visually-hidden">읽지 않음</span>}
        <span class="news-tag">v{r.version}</span>
        <span class="news-date">{r.date ?? ''}</span>
        <span class="news-release">
          릴리스 노트 <ExternalIcon size={12} />
        </span>
      </a>
      {(r.note || r.items.length > 0) && (
        <div class="news-children">
          {r.note && <p class="news-note">{r.note}</p>}
          {r.items.length > 0 && (
            <ul>
              {r.items.map((item) => (
                <li key={item.title}>
                  {item.link ? (
                    <a
                      class="news-item"
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      {...opened}
                    >
                      <ItemText title={item.title} body={item.body} />
                      <ExternalIcon size={12} />
                    </a>
                  ) : (
                    <div class="news-item">
                      <ItemText title={item.title} body={item.body} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

function ItemText({ title, body }: { title: string; body: string }) {
  return (
    <span class="news-text">
      <b>{title}</b>
      <span>{body}</span>
    </span>
  );
}

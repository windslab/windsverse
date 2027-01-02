'use client';
// Everything that moves with the scroll. One loop follows the page a little behind the finger, so
// that it glides, and hands every part a number from 0 to 1. Parts marked `data-move` get it as the
// CSS variable --p (without this script, or for guests who prefer less motion, it stays unset and
// the styles show the part at rest).
import { useEffect, useRef, type RefObject } from 'react';
import { clamp01 } from './day';

/**
 * arrive: coming in from below; pass: from entering at the bottom to leaving at the top;
 * pin: through a tall section whose content stands still; cover: the next one sliding over it.
 */
export type Move = 'arrive' | 'pass' | 'pin' | 'cover';
type Part = { el: HTMLElement; move: Move; draw: (p: number) => void; at?: number };

const parts = new Set<Part>();
let running = 0;

/** Where it stands on the page, leaving out its own transforms. */
function topOf(el: HTMLElement) {
  let y = 0;
  for (let one: HTMLElement | null = el; one; one = one.offsetParent as HTMLElement | null)
    y += one.offsetTop;
  return y;
}
function progress({ el, move }: Part, vh: number, scrolled: number) {
  if (move === 'cover') {
    const next = el.nextElementSibling;
    return next ? clamp01((vh - next.getBoundingClientRect().top) / (vh * 0.85)) : 0;
  }
  const top = topOf(el) - scrolled,
    high = el.offsetHeight;
  if (move === 'arrive') return clamp01((vh - top) / (vh * 0.34));
  if (move === 'pass') return clamp01((vh - top) / (vh + high));
  return clamp01(-top / Math.max(1, high - vh));
}
function frame() {
  const vh = innerHeight,
    scrolled = scrollY,
    list = [...parts],
    goals = list.map((part) => progress(part, vh, scrolled));
  let moving = false;
  list.forEach((part, i) => {
    const from = part.at ?? goals[i];
    let p = from + (goals[i] - from) * 0.16;
    if (Math.abs(goals[i] - p) < 0.0006) p = goals[i];
    else moving = true;
    if (p === part.at) return;
    part.at = p;
    part.draw(p);
  });
  running = moving ? requestAnimationFrame(frame) : 0;
}
const wake = () => {
  running ||= requestAnimationFrame(frame);
};
function follow(part: Part) {
  if (!parts.size) {
    addEventListener('scroll', wake, { passive: true });
    addEventListener('resize', wake);
  }
  parts.add(part);
  wake();
  return () => {
    parts.delete(part);
    if (parts.size) return;
    removeEventListener('scroll', wake);
    removeEventListener('resize', wake);
  };
}
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Gives every `data-move` under `root` its --p, also those that appear later. */
export function useMotion(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const page = root.current;
    if (!page || calm()) return;
    const known = new Map<HTMLElement, () => void>();
    const look = () => {
      for (const [el, leave] of known)
        if (!page.contains(el)) {
          leave();
          known.delete(el);
        }
      page.querySelectorAll<HTMLElement>('[data-move]').forEach((el) => {
        if (known.has(el)) return;
        known.set(
          el,
          follow({
            el,
            move: el.dataset.move as Move,
            draw: (p) => el.style.setProperty('--p', p.toFixed(4)),
          }),
        );
      });
    };
    look();
    const watch = new MutationObserver(look),
      // Pictures and the map change how long the page is.
      size = new ResizeObserver(wake);
    watch.observe(page, { childList: true, subtree: true });
    size.observe(page);
    return () => {
      watch.disconnect();
      size.disconnect();
      known.forEach((leave) => leave());
    };
  }, [root]);
}

/** The same number for a part that draws itself. */
export function useScroll(
  ref: RefObject<HTMLElement | null>,
  move: Move,
  draw: (p: number) => void,
) {
  const last = useRef(draw);
  useEffect(() => {
    last.current = draw;
  });
  useEffect(() => {
    if (ref.current) return follow({ el: ref.current, move, draw: (p) => last.current(p) });
  }, [ref, move]);
}

/**
 * Runs a 3D picture: made when the guest comes near, drawn only while it is on the screen, and
 * taken down with the page. `make` may refuse (no WebGL); then `failed` is called.
 */
export function useStage<
  T extends { draw: (t: number) => void; resize: () => void; dispose: () => void },
>(
  canvas: RefObject<HTMLCanvasElement | null>,
  make: (canvas: HTMLCanvasElement, reduced: boolean) => Promise<T>,
  ready: (stage: T) => void,
  failed: () => void,
) {
  const stage = useRef<T | null>(null),
    calls = useRef({ make, ready, failed });
  useEffect(() => {
    calls.current = { make, ready, failed };
  });
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let gone = false,
      asked = false,
      seen = false,
      loop = 0;
    const tick = (now: number) => {
      loop = 0;
      if (gone || !seen || document.hidden) return;
      stage.current?.draw(now / 1000);
      loop = requestAnimationFrame(tick);
    };
    const go = () => {
      if (!loop && seen && stage.current) loop = requestAnimationFrame(tick);
    };
    const start = async () => {
      asked = true;
      try {
        const made = await calls.current.make(el, calm());
        if (gone) return made.dispose();
        stage.current = made;
        calls.current.ready(made);
        go();
      } catch {
        if (!gone) calls.current.failed();
      }
    };
    const near = new IntersectionObserver(
        ([e]) => {
          if (e.isIntersecting && !asked) void start();
        },
        { rootMargin: '120% 0px' },
      ),
      inView = new IntersectionObserver(([e]) => {
        seen = e.isIntersecting;
        go();
      }),
      size = new ResizeObserver(() => stage.current?.resize());
    near.observe(el);
    inView.observe(el);
    size.observe(el);
    document.addEventListener('visibilitychange', go);
    return () => {
      gone = true;
      cancelAnimationFrame(loop);
      near.disconnect();
      inView.disconnect();
      size.disconnect();
      document.removeEventListener('visibilitychange', go);
      stage.current?.dispose();
      stage.current = null;
    };
  }, [canvas]);
  return stage;
}

import { useEffect, useRef, useState } from 'react';

export function useLandingMotion(count: number) {
  const root = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState(0);
  useEffect(() => {
    const page = root.current!;
    const demo = page.querySelector<HTMLElement>('.demo-track')!;
    const panel = demo.querySelector<HTMLElement>('.warm-demo')!;
    const art = page.querySelector<HTMLElement>('.orbit-parallax')!;
    const hero = page.querySelector<HTMLElement>('.warm-hero')!;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const pointer = matchMedia('(hover: hover) and (pointer: fine)');
    let step = -1;
    let frame = 0;
    let button: HTMLElement | null = null;

    function draw() {
      frame = 0;
      if (reduce.matches) return;
      const box = hero.getBoundingClientRect();
      const distance = demo.offsetHeight - panel.offsetHeight;
      const top = demo.getBoundingClientRect().top;
      if (box.bottom > -100) {
        art.style.transform = 'translateY(' + Math.round(Math.max(0, -box.top) * 0.11) + 'px)';
      }
      if (!demo.hasAttribute('data-pinned') || distance <= 0) return;
      const fraction = Math.min(1, Math.max(0, (innerHeight / 2 - top - panel.offsetHeight / 2) / distance));
      const index = Math.round(fraction * (count - 1));
      if (step !== index) {
        step = index;
        // Never switch a panel under the keyboard user's focus.
        if (!panel.contains(document.activeElement) || top > innerHeight || top + demo.offsetHeight < 0)
          setSelected(index);
      }
    }
    function queue() {
      if (!frame && !reduce.matches) frame = requestAnimationFrame(draw);
    }
    function measure() {
      const pinned = !reduce.matches && innerWidth >= 1000 && panel.offsetHeight + 96 <= innerHeight;
      demo.style.setProperty('--panel-height', panel.offsetHeight + 'px');
      demo.toggleAttribute('data-pinned', pinned);
      if (reduce.matches) {
        resetPointer();
        art.style.removeProperty('transform');
      }
      queue();
    }
    function resetPointer() {
      if (button) {
        button.style.removeProperty('--dx');
        button.style.removeProperty('--dy');
        button = null;
      }
      hero.style.removeProperty('--tilt');
    }
    function move(event: PointerEvent) {
      if (reduce.matches || !pointer.matches || event.pointerType !== 'mouse') return;
      const target =
        event.target instanceof Element ? event.target.closest<HTMLElement>('.warm-button') : null;
      if (target !== button) resetPointer();
      if (target) {
        button = target;
        const rect = target.getBoundingClientRect();
        target.style.setProperty('--dx', ((event.clientX - rect.left) / rect.width - 0.5) * 14 + 'px');
        target.style.setProperty('--dy', ((event.clientY - rect.top) / rect.height - 0.5) * 10 + 'px');
      }
      if (hero.contains(event.target as Node)) {
        hero.style.setProperty('--tilt', (event.clientX / innerWidth - 0.5) * 9 + 'deg');
      }
    }
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    measure();
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', measure);
    reduce.addEventListener('change', measure);
    page.addEventListener('pointermove', move);
    page.addEventListener('pointerleave', resetPointer);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', measure);
      reduce.removeEventListener('change', measure);
      page.removeEventListener('pointermove', move);
      page.removeEventListener('pointerleave', resetPointer);
    };
  }, [count]);

  return { root, selected, setSelected };
}

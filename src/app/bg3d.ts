import { afterNextRender, Component, DestroyRef, ElementRef, inject, viewChild } from '@angular/core';

/** A slowly turning 3D seed of points, like the rings of a cut angelim trunk; it leans toward the pointer. */
@Component({
  selector: 'app-bg3d',
  template: '<canvas #c aria-hidden="true"></canvas>',
  host: { class: 'bg3d' },
})
export class Bg3d {
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('c');

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const cv = this.canvas().nativeElement;
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      // rings on a torus: the growth rings of a trunk, bent into a seed
      const pts: [number, number, number, number][] = [];
      for (let i = 0; i < 26; i++)
        for (let j = 0; j < 14; j++) {
          const u = (i / 26) * Math.PI * 2, v = (j / 14) * Math.PI * 2, R = 1, r = 0.42;
          pts.push([(R + r * Math.cos(v)) * Math.cos(u), r * Math.sin(v), (R + r * Math.cos(v)) * Math.sin(u), j % 3]);
        }
      let w = 0, h = 0, rx = 0.5, ry = 0, tx = 0.5, ty = 0, frame = 0;
      const resize = () => {
        const dpr = Math.min(devicePixelRatio || 1, 2);
        w = innerWidth; h = innerHeight;
        cv.width = w * dpr; cv.height = h * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (still) draw(); // resizing clears the canvas and no frame loop will repaint it
      };
      const css = getComputedStyle(document.documentElement);
      const readColors = () => ['--neon', '--neon2', '--leaf'].map((v) => css.getPropertyValue(v).trim() || '#4a4a4a');
      let colors = readColors(); // read once, not on every frame; refreshed when the theme changes
      const draw = () => {
        ctx.clearRect(0, 0, w, h);
        const s = Math.min(w, h) * 0.34, cx = w * 0.78, cy = h * 0.42;
        const [cxr, sxr, cyr, syr] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry)];
        for (const [x, y, z, k] of pts) {
          const x1 = x * cyr + z * syr, z1 = -x * syr + z * cyr; // turn around y
          const y2 = y * cxr - z1 * sxr, z2 = y * sxr + z1 * cxr; // tilt around x
          const p = 2.6 / (2.6 + z2);
          ctx.globalAlpha = 0.08 + 0.32 * ((1 - z2) / 2) ** 2;
          ctx.fillStyle = colors[k];
          ctx.beginPath();
          ctx.arc(cx + x1 * s * p, cy + y2 * s * p, 1.1 + 1.7 * p, 0, 7);
          ctx.fill();
        }
      };
      let last = 0;
      const loop = (now = performance.now()) => {
        frame = requestAnimationFrame(loop);
        if (now - last < 30) return; // about 30 frames a second: it turns slowly, and every frame redraws the blur of the cards above
        last = now;
        ty += 0.005;
        rx += (tx - rx) * 0.08;
        ry += (ty - ry) * 0.08;
        draw();
      };
      const move = (e: PointerEvent) => {
        tx = 0.5 + (e.clientY / h - 0.5) * 0.8;
        ty += (e.movementX || 0) * 0.002;
      };
      const vis = () => {
        cancelAnimationFrame(frame);
        if (!document.hidden && !still) loop();
      };
      resize();
      addEventListener('resize', resize);
      if (!still) {
        addEventListener('pointermove', move, { passive: true });
        document.addEventListener('visibilitychange', vis);
        loop();
      }
      // theme colours change at runtime
      const mo = new MutationObserver(() => {
        colors = readColors();
        if (still) draw();
      });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      destroy.onDestroy(() => {
        cancelAnimationFrame(frame);
        removeEventListener('resize', resize);
        removeEventListener('pointermove', move);
        document.removeEventListener('visibilitychange', vis);
        mo.disconnect();
      });
    });
  }
}

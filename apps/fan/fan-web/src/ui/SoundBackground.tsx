import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

type Hit = { ring: number; angle: number; spread: number; born: number; power: number };

const RING_GAP = 46; // px between rings
const SPEED = 22; // px per second the rings travel outwards
const HIT_LIFE = 2.6; // seconds a vibration takes to settle

/**
 * Ambient background for the sign-in pages: rings that leave a point like a speaker cone moving air, and bass hits
 * that land on random rings at random places, each a short vibration on that part of the ring that rings out and
 * settles while the ring keeps travelling. Greys just above the page colour, so it reads as texture, not decoration.
 * Static frame when the system asks for reduced motion; paused in hidden tabs.
 */
export function SoundBackground({ origin = { x: 0.5, y: 1.08 } }: { origin?: { x: number; y: number } }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return undefined;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    let raf = 0;
    let hits: Hit[] = [];
    let nextHit = 0;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      w = r.width;
      h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    /** A ring keeps its id while it travels, so a vibration stays on the ring it hit. */
    const ringId = (r: number, t: number) => Math.round((r - t * SPEED) / RING_GAP);

    /** A hit on a random visible ring, at a random angle; sometimes a quick second one, like a bass pattern. */
    const spawn = (t: number, cx: number, cy: number, maxR: number) => {
      const one = () => {
        const r = 90 + Math.random() * Math.max(60, maxR * 0.7 - 90);
        // Aim at the part of the ring that is on screen.
        const angle = Math.atan2(Math.random() * h - cy, Math.random() * w - cx);
        return { ring: ringId(r, t), angle, spread: 0.18 + Math.random() * 0.3, born: t, power: Math.random() < 0.35 ? 1 : 0.5 + Math.random() * 0.35 };
      };
      hits.push(one());
      if (Math.random() < 0.3) hits.push({ ...one(), born: t + 0.16, power: 0.5 });
      nextHit = t + 0.45 + Math.random() * 1.2;
    };

    /** How far a hit pushes the ring at an angle: a bump that oscillates and decays (a damped vibration). */
    const push = (hit: Hit, a: number, t: number) => {
      const age = t - hit.born;
      if (age < 0 || age > HIT_LIFE) return 0;
      let d = a - hit.angle;
      d = Math.atan2(Math.sin(d), Math.cos(d)) / hit.spread;
      return Math.sin(age * 15) * 12 * hit.power * Math.exp(-d * d) * Math.exp(-age * 2);
    };

    const draw = (ms: number) => {
      const t = ms / 1000;
      ctx.clearRect(0, 0, w, h);
      const cx = w * origin.x;
      const cy = h * origin.y;
      const maxR = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) + RING_GAP;
      if (!reduced && t >= nextHit) spawn(t, cx, cy, maxR);
      hits = hits.filter((hit) => t - hit.born < HIT_LIFE);

      // A faint glow at the source.
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.min(w, h) * 0.9);
      glow.addColorStop(0, 'rgba(150, 150, 175, 0.08)');
      glow.addColorStop(1, 'rgba(150, 150, 175, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      const offset = (t * SPEED) % RING_GAP;
      for (let r = offset; r < maxR; r += RING_GAP) {
        const life = r / maxR;
        const alpha = (1 - life) ** 1.4 * 0.15;
        if (alpha < 0.004) continue;
        const id = ringId(r, t);
        const mine = hits.filter((hit) => hit.ring === id);
        const steps = Math.max(90, Math.round(r / 3));
        const radius = (a: number) => {
          let rr = r + Math.sin(a * 5 + t * 0.6 + id) * 1.2;
          for (const hit of mine) rr += push(hit, a, t);
          return rr;
        };

        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const a = (i / steps) * Math.PI * 2;
          const rr = radius(a);
          if (i === 0) ctx.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); else ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
        }
        ctx.strokeStyle = `rgba(170, 170, 195, ${alpha})`;
        ctx.lineWidth = 1;
        ctx.stroke();

        // The part that was hit lights up a little while it shakes.
        for (const hit of mine) {
          const age = t - hit.born;
          if (age < 0) continue;
          const light = Math.exp(-age * 1.6) * hit.power;
          const seg = 28;
          for (let j = 0; j < seg; j++) {
            const a1 = hit.angle + ((j / seg) * 2 - 1) * hit.spread * 2.2;
            const a2 = hit.angle + (((j + 1) / seg) * 2 - 1) * hit.spread * 2.2;
            const mid = ((j + 0.5) / seg) * 2 - 1;
            const strength = Math.exp(-(mid * 2.2) * (mid * 2.2)) * light;
            if (strength < 0.02) continue;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(a1) * radius(a1), cy + Math.sin(a1) * radius(a1));
            ctx.lineTo(cx + Math.cos(a2) * radius(a2), cy + Math.sin(a2) * radius(a2));
            ctx.strokeStyle = `rgba(195, 195, 220, ${0.5 * strength})`;
            ctx.lineWidth = 1.3;
            ctx.stroke();
          }
        }
      }
    };

    const loop = (ms: number) => {
      draw(ms);
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      cancelAnimationFrame(raf);
      if (reduced) draw(600);
      else raf = requestAnimationFrame(loop);
    };
    const onVisibility = () => (document.hidden ? cancelAnimationFrame(raf) : start());

    resize();
    start();
    const ro = new ResizeObserver(() => { resize(); hits = []; if (reduced) draw(600); });
    ro.observe(canvas);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [origin.x, origin.y]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <canvas ref={ref} style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true" />
    </View>
  );
}

import { useEffect, useRef } from 'react';

export function AmbientCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let frame = 0;
    let lastDraw = 0;

    const getColor = () =>
      document.documentElement.dataset.theme === 'light'
        ? 'rgba(13, 148, 136, 0.14)'
        : 'rgba(45, 212, 191, 0.16)';

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      canvas.height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    };

    const renderFrame = (t: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ctx.fillStyle = getColor();

      const count = 18;
      for (let i = 0; i < count; i++) {
        const baseX = ((i * 157 + 43) % 997) / 997;
        const baseY = ((i * 263 + 89) % 991) / 991;
        const driftX = reducedMotion ? 0 : Math.sin(t * 0.00035 + i * 1.3) * 18 * dpr;
        const driftY = reducedMotion ? 0 : Math.cos(t * 0.00028 + i * 0.9) * 14 * dpr;
        const x = (baseX * canvas.width + driftX + canvas.width) % canvas.width;
        const y = (baseY * canvas.height + driftY + canvas.height) % canvas.height;
        const radius = (i % 3 === 0 ? 1.5 : 1) * dpr;

        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    resize();
    renderFrame(0);

    const loop = (now: number) => {
      if (now - lastDraw >= 48) {
        frame += 16;
        lastDraw = now;
        renderFrame(frame);
      }
      raf = requestAnimationFrame(loop);
    };

    if (!reducedMotion) {
      raf = requestAnimationFrame(loop);
    }

    const ro = new ResizeObserver(() => {
      resize();
      renderFrame(frame);
    });
    ro.observe(canvas);

    const mo = new MutationObserver(() => {
      renderFrame(frame);
    });
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      mo.disconnect();
    };
  }, []);

  return <canvas ref={ref} className="ambient-canvas" aria-hidden="true" />;
}

export function WebGLAccent() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      premultipliedAlpha: true,
    });
    if (!gl || gl.isContextLost()) return;

    const paint = () => {
      if (gl.isContextLost()) return;
      const isLight = document.documentElement.dataset.theme === 'light';
      if (isLight) {
        gl.clearColor(0.004, 0.045, 0.042, 0.06);
      } else {
        gl.clearColor(0.004, 0.042, 0.038, 0.12);
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
    };

    paint();

    const mo = new MutationObserver(paint);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    return () => {
      mo.disconnect();
    };
  }, []);

  return <canvas ref={ref} className="webgl-accent" aria-hidden="true" />;
}
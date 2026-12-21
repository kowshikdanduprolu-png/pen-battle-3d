import * as THREE from 'three';

/**
 * Procedural CanvasTextures for the 20 exclusive pens.
 * Zero external image dependencies; all maps use SRGBColorSpace.
 */
export function createExclusivePenTexture(style: string): THREE.CanvasTexture | null {
  const supported = [
    'dragon_fire',
    'galaxy',
    'rainbow',
    'lamborghini',
    'ferrari',
    'superman_hero',
    'spider_hero',
    'samurai',
    'royal_emperor',
    'toxic_green',
    'cyber_x',
    'phoenix',
    'ultimate_dragon',
  ];
  if (!supported.includes(style)) return null;

  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (style === 'dragon_fire') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#450a0a');
    g.addColorStop(0.5, '#b91c1c');
    g.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Dragon scale pattern + molten gold veins
    ctx.strokeStyle = 'rgba(250,204,21,0.55)';
    ctx.lineWidth = 2;
    for (let y = 0; y < h + 20; y += 22) {
      for (let x = 0; x < w + 24; x += 28) {
        const ox = (Math.floor(y / 22) % 2) * 14;
        ctx.beginPath();
        ctx.arc(x + ox, y, 12, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();
      }
    }
  } else if (style === 'ultimate_dragon') {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#09090b');
    g.addColorStop(0.45, '#1f160a');
    g.addColorStop(1, '#050507');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(250,204,21,0.72)';
    ctx.lineWidth = 2.4;
    for (let y = 0; y < h + 20; y += 24) {
      for (let x = 0; x < w + 24; x += 30) {
        const ox = (Math.floor(y / 24) % 2) * 15;
        ctx.beginPath();
        ctx.arc(x + ox, y, 13, 0, Math.PI);
        ctx.stroke();
      }
    }
  } else if (style === 'galaxy') {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#090624');
    g.addColorStop(0.35, '#3b0764');
    g.addColorStop(0.68, '#1e3a8a');
    g.addColorStop(1, '#0c0a2a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Soft nebula clouds
    const clouds = [
      { x: 70, y: 90, r: 85, c: 'rgba(192,132,252,0.45)' },
      { x: 185, y: 165, r: 75, c: 'rgba(56,189,248,0.42)' },
      { x: 128, y: 130, r: 58, c: 'rgba(232,121,249,0.36)' },
    ];
    clouds.forEach((cl) => {
      const rg = ctx.createRadialGradient(cl.x, cl.y, 4, cl.x, cl.y, cl.r);
      rg.addColorStop(0, cl.c);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, h);
    });
    // Crisp starfield
    for (let i = 0; i < 95; i++) {
      const sx = (i * 73) % w;
      const sy = (i * 137 + 19) % h;
      const sr = i % 9 === 0 ? 2.2 : 1.05;
      ctx.fillStyle = i % 5 === 0 ? '#bae6fd' : '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'rainbow') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0.0, '#ef4444');
    g.addColorStop(0.18, '#f97316');
    g.addColorStop(0.36, '#facc15');
    g.addColorStop(0.54, '#22c55e');
    g.addColorStop(0.72, '#06b6d4');
    g.addColorStop(0.86, '#3b82f6');
    g.addColorStop(1.0, '#a855f7');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Shimmer diagonal bands
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 10;
    for (let i = -h; i < w + h; i += 48) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 80, h);
      ctx.stroke();
    }
  } else if (style === 'lamborghini') {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, w, h);
    // Racing carbon center stripe
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 108, w, 40);
    // Golden bull crest emblem
    ctx.fillStyle = '#111114';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(128, 60);
    ctx.lineTo(170, 76);
    ctx.lineTo(158, 146);
    ctx.lineTo(128, 174);
    ctx.lineTo(98, 146);
    ctx.lineTo(86, 76);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Charging golden bull silhouette
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(128, 122, 22, 11, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(140, 110);
    ctx.lineTo(154, 96);
    ctx.lineTo(146, 116);
    ctx.fill();
  } else if (style === 'ferrari') {
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, w, h);
    // Twin carbon stripes
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 26, w, 12);
    ctx.fillRect(0, h - 38, w, 12);
    // Yellow racing shield
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(92, 74);
    ctx.lineTo(164, 74);
    ctx.lineTo(164, 134);
    ctx.quadraticCurveTo(128, 176, 92, 134);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Black prancing emblem
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.moveTo(118, 146);
    ctx.lineTo(122, 108);
    ctx.lineTo(138, 96);
    ctx.lineTo(144, 108);
    ctx.lineTo(134, 122);
    ctx.lineTo(138, 146);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'superman_hero') {
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, w, h);
    // Crimson armored waist & trim
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 186, w, 70);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 176, w, 12);
    // Bold golden-red S shield
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(128, 42);
    ctx.lineTo(186, 74);
    ctx.lineTo(128, 148);
    ctx.lineTo(70, 74);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.font = '900 72px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('S', 128, 92);
  } else if (style === 'spider_hero') {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#991b1b');
    g.addColorStop(0.5, '#dc2626');
    g.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Dark etched webbing
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 3.5;
    for (let x = 0; x <= w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(w / 2, y + 12, w, y);
      ctx.stroke();
    }
    // Silver-rimmed black spider emblem
    ctx.fillStyle = '#111827';
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(128, 128, 16, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Spider legs
    [-1, 1].forEach((dir) => {
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(128 + dir * 12, 112 + i * 10);
        ctx.lineTo(128 + dir * 40, 92 + i * 24);
        ctx.lineTo(128 + dir * 56, 108 + i * 26);
        ctx.stroke();
      }
    });
  } else if (style === 'samurai') {
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, w, h);
    // Crimson inner lacquered silk peeking through diamond tsuka cord wrap
    ctx.fillStyle = '#991b1b';
    for (let y = 16; y < h; y += 44) {
      for (let x = 16; x < w; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, y - 14);
        ctx.lineTo(x + 18, y);
        ctx.lineTo(x, y + 14);
        ctx.lineTo(x - 18, y);
        ctx.closePath();
        ctx.fill();
      }
    }
    // Subtle gold trim lines
    ctx.strokeStyle = 'rgba(250,204,21,0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 8, w - 16, h - 16);
  } else if (style === 'royal_emperor') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#3b0764');
    g.addColorStop(0.5, '#581c87');
    g.addColorStop(1, '#2e1065');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Engraved gold filigree diamonds
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    for (let x = 0; x < w + 64; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 64, h / 2);
      ctx.lineTo(x, h);
      ctx.lineTo(x - 64, h / 2);
      ctx.closePath();
      ctx.stroke();
    }
  } else if (style === 'toxic_green') {
    ctx.fillStyle = '#0f1419';
    ctx.fillRect(0, 0, w, h);
    // Glowing acid-green chamber stripes
    ctx.fillStyle = '#84cc16';
    ctx.fillRect(0, 62, w, 132);
    // Bold black biohazard trefoil
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(128, 128, 22, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(128 + Math.cos(a) * 32, 128 + Math.sin(a) * 32, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#84cc16';
      ctx.beginPath();
      ctx.arc(128 + Math.cos(a) * 34, 128 + Math.sin(a) * 34, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#09090b';
    }
    ctx.fillStyle = '#84cc16';
    ctx.beginPath();
    ctx.arc(128, 128, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'cyber_x') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);
    // Glowing cyan circuit traces
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const y = 24 + i * 40;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(80 + (i % 2) * 30, y);
      ctx.lineTo(110 + (i % 2) * 30, y + 16);
      ctx.lineTo(w, y + 16);
      ctx.stroke();
    }
    // Glowing hexagon core badge
    ctx.fillStyle = '#0891b2';
    ctx.strokeStyle = '#a5f3fc';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = 128 + Math.cos(a) * 34;
      const py = 128 + Math.sin(a) * 34;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'phoenix') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#7f1d1d');
    g.addColorStop(0.5, '#dc2626');
    g.addColorStop(1, '#f97316');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Layered golden feather arcs
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    for (let y = 18; y < h; y += 26) {
      for (let x = 0; x < w; x += 34) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 17, y + 18, x + 34, y);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

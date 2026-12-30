import * as THREE from 'three';

export interface ProceduralTextureSet {
  islandAlbedo: THREE.CanvasTexture;
  islandSketch: THREE.CanvasTexture;
  dummyAlbedo: THREE.CanvasTexture;
  dummySketch: THREE.CanvasTexture;
  toonGradient: THREE.DataTexture;
  oceanBump: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function createIslandGridTexture(maxAniso: number, sketch: boolean): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);

  if (sketch) {
    ctx.fillStyle = '#ece6d9';
    ctx.fillRect(0, 0, size, size);

    // Subtle paper speckles
    ctx.fillStyle = 'rgba(28, 28, 32, 0.05)';
    for (let i = 0; i < 650; i++) {
      const x = (i * 197) % size;
      const y = (i * 353) % size;
      ctx.fillRect(x, y, 2, 1);
    }

    // Diagonal graphite hatching across tile
    ctx.strokeStyle = 'rgba(30, 30, 35, 0.16)';
    ctx.lineWidth = 1;
    for (let i = -size; i < size * 2; i += 14) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size * 0.65, size);
      ctx.stroke();
    }

    // Crisp hand-drawn grid lines
    ctx.strokeStyle = 'rgba(22, 22, 26, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, size - 2, size - 2);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(22, 22, 26, 0.25)';
    for (let g = 1; g < 4; g++) {
      const pos = (size / 4) * g;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, size);
      ctx.moveTo(0, pos);
      ctx.lineTo(size, pos);
      ctx.stroke();
    }
  } else {
    // Clean Godot-style prototype gray-box metric tile with subtle concrete variation
    ctx.fillStyle = '#bfc5ce';
    ctx.fillRect(0, 0, size, size);

    // Gentle mottled surface
    for (let i = 0; i < 420; i++) {
      const x = (i * 131) % size;
      const y = (i * 269) % size;
      const r = 6 + (i % 14);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(25,30,38,0.04)';
      ctx.fillRect(x, y, r, r);
    }

    // Subtle minor grid (0.5m divisions)
    ctx.strokeStyle = 'rgba(54, 62, 74, 0.16)';
    ctx.lineWidth = 2;
    for (let g = 1; g < 4; g++) {
      const pos = (size / 4) * g;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, size);
      ctx.moveTo(0, pos);
      ctx.lineTo(size, pos);
      ctx.stroke();
    }

    // Crisp major tile border (2m meter block)
    ctx.strokeStyle = 'rgba(42, 48, 58, 0.36)';
    ctx.lineWidth = 5;
    ctx.strokeRect(2.5, 2.5, size - 5, size - 5);

    // Corner registration crosshairs
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.42)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(14, 24);
    ctx.lineTo(34, 24);
    ctx.moveTo(24, 14);
    ctx.lineTo(24, 34);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createDummyTexture(maxAniso: number, sketch: boolean): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);

  if (sketch) {
    ctx.fillStyle = '#ddd6c7';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#1b1b1f';
    ctx.lineWidth = 3;
    for (let i = -size; i < size * 2; i += 10) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i - size * 0.5, size);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(236, 230, 217, 0.65)';
    ctx.fillRect(28, 28, size - 56, size - 56);

    ctx.strokeStyle = '#151518';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, size - 20, size - 20);

    // Hand-inked concentric rings
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#151518';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 10, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#d46b42';
    ctx.fillRect(0, 0, size, size);

    // Recessed frame shading
    ctx.strokeStyle = '#8b3e22';
    ctx.lineWidth = 18;
    ctx.strokeRect(9, 9, size - 18, size - 18);

    // Painted bullseye motif
    ctx.fillStyle = '#f3ece2';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 74, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#b94426';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 48, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f3ece2';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#23262f';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createOceanBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const wave =
        Math.sin((x / size) * Math.PI * 8 + (y / size) * Math.PI * 4) * 0.5 +
        Math.cos((y / size) * Math.PI * 10 - (x / size) * Math.PI * 6) * 0.5;
      const v = Math.floor(128 + wave * 42);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 18);
  return tex;
}

function createToonGradient(): THREE.DataTexture {
  // 4-step quantized anime lighting ramp
  const data = new Uint8Array([
    68, 68, 68, 255,
    132, 132, 132, 255,
    205, 205, 205, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAniso: number): ProceduralTextureSet {
  const islandAlbedo = createIslandGridTexture(maxAniso, false);
  const islandSketch = createIslandGridTexture(maxAniso, true);
  const dummyAlbedo = createDummyTexture(maxAniso, false);
  const dummySketch = createDummyTexture(maxAniso, true);
  const toonGradient = createToonGradient();
  const oceanBump = createOceanBumpTexture();

  return {
    islandAlbedo,
    islandSketch,
    dummyAlbedo,
    dummySketch,
    toonGradient,
    oceanBump,
    dispose: () => {
      islandAlbedo.dispose();
      islandSketch.dispose();
      dummyAlbedo.dispose();
      dummySketch.dispose();
      toonGradient.dispose();
      oceanBump.dispose();
    },
  };
}

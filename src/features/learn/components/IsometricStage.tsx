import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  BufferGeometry,
  DoubleSide,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  Vector3,
} from 'three';
import { SVGObject, SVGRenderer } from 'three/addons/renderers/SVGRenderer.js';

const width = 740,
  height = 476;
const svgNS = 'http://www.w3.org/2000/svg';

// The plate is 420 illustration units along each ground axis. At an
// isometric camera angle one ground unit projects to sqrt(2/3) pixels.
const scale = Math.sqrt(3 / 2);
const extent = 210 * scale;
const shots = {
  client: [344, 192, 1.07],
  rp: [562, 116, 1.1],
  usb: [402, 266, 1.13],
  hello: [198, 145, 1.1],
  tpm: [340, 238, 4],
  phone: [468, 279, 1.12],
} as const;

type Focus = keyof typeof shots;
type Shot = { focus: Focus; state: string; transfer: boolean; pinned: number | null };

function createStage(host: SVGGElement, artwork: SVGGElement) {
  const renderer = new SVGRenderer();
  renderer.setSize(width, height);
  renderer.setPrecision(2);
  const svg = renderer.domElement;
  svg.classList.add('iso-three-stage');
  svg.setAttribute('x', '30');
  host.appendChild(svg);

  const scene = new Scene();
  const camera = new OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 1, 3000);
  const eye = new Vector3(800, 800, 800);
  camera.position.copy(eye);
  camera.lookAt(0, 0, 0);
  const right = new Vector3(1, 0, -1).normalize();
  const up = new Vector3(-1, 2, -1).normalize();

  const plate = new Mesh(
    new PlaneGeometry(extent * 2, extent * 2),
    new MeshBasicMaterial({ color: 0x192846, side: DoubleSide, transparent: true, opacity: 0.58 }),
  );
  plate.rotation.x = -Math.PI / 2;
  scene.add(plate);

  const lines: Vector3[] = [];
  for (const n of [-210, -180, -140, -100, -60, -20, 20, 60, 100, 140, 180, 210]) {
    lines.push(
      new Vector3(n * scale, 0, -extent),
      new Vector3(n * scale, 0, extent),
      new Vector3(-extent, 0, n * scale),
      new Vector3(extent, 0, n * scale),
    );
  }
  const grid = new LineSegments(
    new BufferGeometry().setFromPoints(lines),
    new LineBasicMaterial({ color: 0x344967, linewidth: 0.65, transparent: true, opacity: 0.52 }),
  );
  grid.renderOrder = 1;
  scene.add(grid);

  // A single expanding contour marks the station acquiring focus.
  const contour = new LineLoop(
    new BufferGeometry().setFromPoints([
      new Vector3(-1, 0, -1),
      new Vector3(1, 0, -1),
      new Vector3(1, 0, 1),
      new Vector3(-1, 0, 1),
    ]),
    new LineBasicMaterial({ color: 0x84b0ff, transparent: true }),
  );
  contour.visible = false;
  contour.renderOrder = 2;
  scene.add(contour);

  // SVGObject supplies the camera-projected anchor. Its child uses the same
  // magnification as the ground mesh so the illustrated feet stay registered.
  const anchor = document.createElementNS(svgNS, 'g');
  anchor.appendChild(artwork);
  const devices = new SVGObject(anchor);
  devices.renderOrder = 3;
  scene.add(devices);
  let pose = { x: 400, y: 210, zoom: 0.94 };
  function draw() {
    camera.position
      .copy(eye)
      .addScaledVector(right, pose.x - 400)
      .addScaledVector(up, 210 - pose.y);
    camera.zoom = pose.zoom;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    artwork.setAttribute('transform', `scale(${pose.zoom}) translate(-400 -210)`);
    renderer.render(scene, camera);
    svg.style.backgroundColor = 'transparent';
  }

  const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let usbGap = 108; // Distance along the laptop's local +X axis.
  let frame = 0;
  let shot: Shot | undefined;
  function move() {
    cancelAnimationFrame(frame);
    if (!shot) return;
    const [x, y, zoom] = shots[shot.focus];
    const slides = artwork.querySelectorAll<SVGGElement>('.iso-usb-slide');
    const insert = slides.length > 0 && shot.state === 'inserted';
    const targetGap = shot.state === 'idle' ? 108 : 0;
    function placeKey(gap: number) {
      usbGap = gap;
      const translation = `translate(${gap * Math.sqrt(3) / 2} ${gap / 2})`;
      slides.forEach(part => part.setAttribute('transform', translation));
    }
    const amount = !insert && shot.transfer ? 0.16 : 0.3;
    const insideLaptop = shot.focus === 'tpm';
    const target = insideLaptop ? { x, y, zoom } : {
      x: 400 + (x - 400) * amount,
      y: 210 + (y - 210) * 0.1,
      zoom: !insert && shot.transfer ? 1.015 : zoom,
    };
    contour.visible = false;
    if (media?.matches || shot.pinned !== null) {
      const progress = insert && shot.pinned !== null ? Math.min(1, shot.pinned) : 1;
      const eased = progress * progress * (3 - 2 * progress);
      placeKey(108 + (targetGap - 108) * eased);
      pose = insideLaptop ? target : { x: 400, y: 210, zoom: 0.96 };
      draw();
      return;
    }
    if (!host.getClientRects().length || host.closest('dialog:not([open])')) {
      placeKey(targetGap);
      pose = target;
      draw();
      return;
    }
    const feet = {
      rp: [582, 114],
      client: [340, 254],
      usb: [402, 271],
      hello: [156, 148],
      tpm: [340, 243],
      phone: [480, 336],
    }[shot.focus];
    const horizontal = (feet[0] - 400) / Math.sqrt(2);
    const depth = (feet[1] - 210) * scale;
    contour.position.set(depth + horizontal, 0.1, depth - horizontal);
    const radius = shot.focus === 'client' ? 88 : 53;
    const touching = shot.state === 'touch' || shot.state === 'blink';
    contour.material.color.setHex(touching ? 0xf1bd55 : 0x84b0ff);
    const start = pose;
    const initialGap = usbGap;
    const started = performance.now();
    function animate(now: number) {
      const t = Math.min(1, Math.max(0, (now - started) / 1000));
      const f = t * t * (3 - 2 * t);
      placeKey(initialGap + (targetGap - initialGap) * f);
      pose = {
        x: start.x + (target.x - start.x) * f,
        y: start.y + (target.y - start.y) * f,
        zoom: start.zoom + (target.zoom - start.zoom) * f,
      };
      contour.visible = !insideLaptop && t < 1;
      contour.scale.setScalar(radius * (0.85 + 0.55 * f));
      contour.material.opacity = 0.75 * (1 - t);
      draw();
      if (t < 1) frame = requestAnimationFrame(animate);
    }
    animate(started);
  }
  media?.addEventListener('change', move);
  return {
    setShot(next: Shot) {
      shot = next;
      move();
    },
    dispose() {
      cancelAnimationFrame(frame);
      media?.removeEventListener('change', move);
      contour.geometry.dispose();
      contour.material.dispose();
      grid.geometry.dispose();
      grid.material.dispose();
      plate.geometry.dispose();
      plate.material.dispose();
      svg.remove();
    },
  };
}

export function IsometricStage({ focus, state, transfer, pinned, children }: Shot & { children: ReactNode }) {
  const host = useRef<SVGGElement>(null);
  const stage = useRef<ReturnType<typeof createStage> | null>(null);
  const [artwork] = useState(() => document.createElementNS(svgNS, 'g'));
  useLayoutEffect(() => {
    stage.current = createStage(host.current!, artwork);
    return () => {
      stage.current?.dispose();
      stage.current = null;
    };
  }, [artwork]);
  useLayoutEffect(() => {
    stage.current?.setShot({ focus, state, transfer, pinned });
  }, [focus, state, transfer, pinned]);
  return <g ref={host}>{createPortal(children, artwork)}</g>;
}

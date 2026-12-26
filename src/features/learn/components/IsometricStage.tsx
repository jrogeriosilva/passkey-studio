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
import { SVGRenderer } from 'three/addons/renderers/SVGRenderer.js';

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
  usb: [395, 263, 1.13],
  hello: [198, 145, 1.1],
  tpm: [340, 238, 3.4],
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

  // SVGRenderer rebuilds its children every frame. Keep the animated devices
  // in a stable sibling viewport so a camera move cannot restart CSS timelines.
  const overlay = document.createElementNS(svgNS, 'svg');
  overlay.setAttribute('x', '30');
  overlay.classList.add('iso-three-stage');
  overlay.appendChild(artwork);
  host.appendChild(overlay);
  let pose = { x: 400, y: 210, zoom: 0.94 };
  function draw() {
    camera.position
      .copy(eye)
      .addScaledVector(right, pose.x - 400)
      .addScaledVector(up, 210 - pose.y);
    camera.zoom = pose.zoom;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    artwork.setAttribute('transform',
      `translate(${width / 2} ${height / 2}) scale(${pose.zoom}) translate(${-pose.x} ${-pose.y})`);
    renderer.render(scene, camera);
    svg.style.backgroundColor = 'transparent';
  }

  const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let usbGap = 108; // Distance along the laptop's local +X axis.
  let frame = 0;
  let shot: Shot | undefined;
  let pausedAt: number | null = null;
  let started = 0;
  let resume: (() => void) | undefined;
  function easeOutCubic(t: number) {
    return 1 - (1 - t) ** 3;
  }
  function easeInOutCubic(t: number) {
    return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  }
  function easeOutQuart(t: number) {
    return 1 - (1 - t) ** 4;
  }
  function move() {
    cancelAnimationFrame(frame);
    resume = undefined;
    if (!shot) return;
    const [x, y, zoom] = shots[shot.focus];
    const slides = artwork.querySelectorAll<SVGGElement>('.iso-usb-slide');
    const leader = artwork.querySelector<SVGPathElement>('.iso-usb-leader');
    const insert = slides.length > 0 && shot.state === 'inserted';
    const targetGap = shot.state === 'idle' ? 108 : 0;
    function placeKey(gap: number) {
      usbGap = gap;
      const translation = `translate(${gap * Math.sqrt(3) / 2} ${gap / 2})`;
      slides.forEach(part => part.setAttribute('transform', translation));
      if (leader) {
        const ratio = Math.max(0, Math.min(1, gap / 108));
        const ax = (-79 + 91 * ratio).toFixed(1);
        const ay = (-36 + 52 * ratio).toFixed(1);
        leader.setAttribute('d', `M${ax} ${ay}L12 17V33`);
      }
    }
    const amount = shot.transfer ? 0 : 0.16;
    const insideLaptop = shot.focus === 'tpm';
    const target = insideLaptop ? { x, y, zoom } : {
      x: 400 + (x - 400) * amount,
      y: 210 + (y - 210) * amount,
      zoom: shot.transfer ? 1.035 : zoom,
    };
    contour.visible = false;
    if (media?.matches || shot.pinned !== null) {
      const progress = insert && shot.pinned !== null ? Math.min(1, shot.pinned) : 1;
      const eased = easeOutQuart(progress);
      placeKey(108 + (targetGap - 108) * eased);
      pose = insideLaptop ? target : { x: 400, y: 210, zoom: 0.96 };
      draw();
      return;
    }
    if (pausedAt !== null || !host.getClientRects().length || host.closest('dialog:not([open])')) {
      placeKey(targetGap);
      pose = target;
      draw();
      return;
    }
    const feet = {
      rp: [582, 114],
      client: [340, 254],
      usb: [395, 265],
      hello: [156, 148],
      tpm: [340, 243],
      phone: [480, 336],
    }[shot.focus];
    const horizontal = (feet[0] - 400) / Math.sqrt(2);
    const depth = (feet[1] - 210) * scale;
    contour.position.set(depth + horizontal, 0.1, depth - horizontal);
    const radius = shot.focus === 'client' ? 88 : shot.focus === 'usb' ? 25 : 53;
    const touching = shot.state === 'touch' || shot.state === 'blink';
    const verified = shot.state === 'done';
    contour.material.color.setHex(verified ? 0x5ed7a3 : touching ? 0xe2b04c : 0x84b0ff);
    const start = pose;
    const initialGap = usbGap;
    const zoomTransition = insideLaptop || start.zoom > 2;
    started = performance.now();
    const duration = zoomTransition ? 760 : insert ? 620 : 460;
    function animate(now: number) {
      const t = Math.min(1, Math.max(0, (now - started) / duration));
      const cameraEase = zoomTransition ? easeInOutCubic(t) : easeOutCubic(t);
      const keyEase = easeOutQuart(t);
      const magnification = start.zoom * (target.zoom / start.zoom) ** cameraEase;
      placeKey(initialGap + (targetGap - initialGap) * keyEase);
      pose = {
        x: start.x + (target.x - start.x) * cameraEase,
        y: start.y + (target.y - start.y) * cameraEase,
        zoom: magnification,
      };
      contour.visible = !insideLaptop && !shot?.transfer && t < 1;
      const pulseEase = easeOutCubic(t);
      contour.scale.setScalar(radius * (0.88 + 0.56 * pulseEase));
      const fadeIn = Math.min(1, t / 0.16);
      const fadeOut = 1 - Math.max(0, (t - 0.16) / 0.84) ** 1.3;
      contour.material.opacity = 0.78 * fadeIn * fadeOut;
      draw();
      resume = t < 1 ? () => { frame = requestAnimationFrame(animate); } : undefined;
      if (pausedAt === null) resume?.();
      else pausedAt = now;
    }
    animate(started);
  }
  media?.addEventListener('change', move);
  return {
    setPaused(paused: boolean) {
      if (paused && pausedAt === null) {
        cancelAnimationFrame(frame);
        pausedAt = performance.now();
      } else if (!paused && pausedAt !== null) {
        started += performance.now() - pausedAt;
        pausedAt = null;
        resume?.();
      }
    },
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
      overlay.remove();
      svg.remove();
    },
  };
}

export function IsometricStage({ focus, state, transfer, pinned, paused, children }: Shot & { paused: boolean; children: ReactNode }) {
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
    stage.current?.setPaused(paused);
  }, [paused]);
  useLayoutEffect(() => {
    stage.current?.setShot({ focus, state, transfer, pinned });
  }, [focus, state, transfer, pinned]);
  return <g ref={host}>{createPortal(children, artwork)}</g>;
}

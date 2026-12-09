/**
 * 3D view of the weekday × hour heatmap: one tower per hour, as tall as the activity in it.
 * Loaded lazily from charts.tsx so three.js only downloads when someone opens the 3D view.
 * Renders on demand (on drag, hover-free), never in a constant loop.
 */
import * as React from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { fmt } from '../lib/cn';
import { WEEKDAYS, hourLabel } from '../lib/insights/time';
import { readCssColor } from './threeColor';

const GROW_MS = 900;

export default function Skyline3D({ matrix, height = 300 }: { matrix: number[][]; height?: number }) {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = React.useState<string | null>(null);
  // three.js needs WebGL 2.
  const [isSupported] = React.useState(() => !!document.createElement('canvas').getContext('webgl2'));

  React.useEffect(() => {
    const host = hostRef.current;
    if (!host || !isSupported) return;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    host.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = 'none';

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(-8, 16, 10);
    scene.add(sun);

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
    const viewDirection = new THREE.Vector3(13, 15, 22).normalize();
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.2, 0);
    controls.enablePan = false;
    controls.minDistance = 10;
    controls.maxDistance = 70;
    controls.maxPolarAngle = Math.PI * 0.47;

    const materials = [0, 1, 2, 3, 4].map(() => new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.05 }));
    const recolor = () => materials.forEach((m, level) => m.color.copy(readCssColor(`--heat-${level}`)));
    recolor();

    // Unit box with its base at y=0, so scaling y grows a tower upwards.
    // Heights use a square root so one huge spike doesn't flatten every other hour; the readout has exact counts.
    const box = new THREE.BoxGeometry(0.8, 1, 0.8).translate(0, 0.5, 0);
    const max = Math.max(1, ...matrix.flat());
    const towers: { mesh: THREE.Mesh; target: number; delay: number; label: string }[] = [];
    matrix.forEach((row, day) =>
      row.forEach((count, hour) => {
        const level = count === 0 ? 0 : Math.min(4, Math.ceil((count / max) * 4));
        const mesh = new THREE.Mesh(box, materials[level]);
        mesh.position.set(hour - 11.5, 0, day - 3);
        scene.add(mesh);
        towers.push({ mesh, target: count === 0 ? 0.06 : 0.2 + 6 * Math.sqrt(count / max), delay: (day + hour) * 14, label: `${WEEKDAYS[day]} ${hourLabel(hour)}: ${fmt(count)}` });
      }),
    );

    const render = () => renderer.render(scene, camera);
    const resize = () => {
      const width = host.clientWidth;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      // Back the camera off until the 24-hour-wide grid fits the card's width.
      const halfFovX = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
      camera.position.copy(controls.target).addScaledVector(viewDirection, Math.max(18, 13.5 / Math.tan(halfFovX)));
      controls.update();
      render();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    controls.addEventListener('change', render);

    // Grow the towers in a diagonal wave, then stop the loop.
    let frame = 0;
    const isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = performance.now();
    const grow = () => {
      const elapsed = performance.now() - start;
      let isDone = true;
      for (const t of towers) {
        const p = isReduced ? 1 : Math.min(1, Math.max(0, (elapsed - t.delay) / GROW_MS));
        if (p < 1) isDone = false;
        t.mesh.scale.y = Math.max(0.001, t.target * (1 - (1 - p) ** 3));
      }
      render();
      if (!isDone) frame = requestAnimationFrame(grow);
    };
    grow();

    // Hover readout: which hour the pointer is over.
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(towers.map((t) => t.mesh))[0];
      setHovered(hit ? (towers.find((t) => t.mesh === hit.object)?.label ?? null) : null);
    };
    const onPointerLeave = () => setHovered(null);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    // Follow light/dark theme switches.
    const themeObserver = new MutationObserver(() => {
      recolor();
      render();
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] });

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      themeObserver.disconnect();
      controls.dispose();
      box.dispose();
      materials.forEach((m) => m.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [matrix, height, isSupported]);

  if (!isSupported) return <p className="py-10 text-center text-sm text-muted-foreground">3D view isn't supported in this browser.</p>;
  return (
    <div className="relative">
      <div ref={hostRef} className="cursor-grab active:cursor-grabbing" style={{ height }} aria-hidden />
      <div className="pointer-events-none absolute left-2 top-2 rounded-lg bg-card/85 px-2 py-1 text-xs tabular text-muted-foreground shadow-sm">
        {hovered ?? 'Drag to look around'}
      </div>
    </div>
  );
}

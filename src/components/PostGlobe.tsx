/**
 * 3D globe of where the user's posts were taken. Fully offline: coastlines come from the bundled
 * Natural Earth outlines (world-atlas), never from map tiles. Loaded lazily from the Posts page.
 * Renders on demand (intro swoop and dragging only), never in a constant loop.
 */
import * as React from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import land from 'world-atlas/land-110m.json';
import { fmt } from '../lib/cn';
import { readCssColor } from './threeColor';

const RADIUS = 5;
const INTRO_MS = 1400;

export interface GlobePoint {
  lat: number;
  lng: number;
  place?: string;
}

function toVector(lat: number, lng: number, radius: number) {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lng + 180);
  return new THREE.Vector3(-radius * Math.sin(phi) * Math.cos(theta), radius * Math.cos(phi), radius * Math.sin(phi) * Math.sin(theta));
}

export default function PostGlobe({ points, hideNames, height = 340 }: { points: GlobePoint[]; hideNames: boolean; height?: number }) {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = React.useState<{ place?: string; count: number } | null>(null);
  const [isSupported] = React.useState(() => !!document.createElement('canvas').getContext('webgl2'));

  React.useEffect(() => {
    const host = hostRef.current;
    if (!host || !isSupported || !points.length) return;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.style.touchAction = 'none';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x555555, 1.5));
    const sun = new THREE.DirectionalLight(0xffffff, 1.2);
    scene.add(sun);

    const globeMaterial = new THREE.MeshStandardMaterial({ roughness: 0.9 });
    const coastMaterial = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.55 });
    const gridMaterial = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.15 });
    const pinMaterial = new THREE.MeshStandardMaterial({ roughness: 0.4, emissiveIntensity: 0.35 });
    const recolor = () => {
      globeMaterial.color.copy(readCssColor('--muted'));
      coastMaterial.color.copy(readCssColor('--muted-foreground'));
      gridMaterial.color.copy(readCssColor('--muted-foreground'));
      pinMaterial.color.copy(readCssColor('--accent'));
      pinMaterial.emissive.copy(pinMaterial.color);
    };
    recolor();

    const sphere = new THREE.SphereGeometry(RADIUS, 64, 48);
    scene.add(new THREE.Mesh(sphere, globeMaterial));

    // Coastlines and a 30° graticule, lifted a hair above the surface so they don't flicker.
    const segments = (lines: number[][][], radius: number) => {
      const positions: number[] = [];
      for (const line of lines)
        for (let i = 1; i < line.length; i++) positions.push(...toVector(line[i - 1][1], line[i - 1][0], radius).toArray(), ...toVector(line[i][1], line[i][0], radius).toArray());
      return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    };
    const topology = land as unknown as Topology<{ land: GeometryCollection }>;
    const coastGeometry = segments(mesh(topology, topology.objects.land).coordinates, RADIUS * 1.002);
    scene.add(new THREE.LineSegments(coastGeometry, coastMaterial));
    const step = (from: number, to: number, by: number) => Array.from({ length: Math.round((to - from) / by) + 1 }, (_, i) => from + i * by);
    const graticule = [
      ...step(-60, 60, 30).map((lat) => step(-180, 180, 5).map((lng) => [lng, lat])),
      ...step(-180, 150, 30).map((lng) => step(-90, 90, 5).map((lat) => [lng, lat])),
    ];
    const gridGeometry = segments(graticule, RADIUS * 1.001);
    scene.add(new THREE.LineSegments(gridGeometry, gridMaterial));

    // One pin per ~10 km cluster, as tall as the number of posts there.
    const clusters = new Map<string, { lat: number; lng: number; place?: string; count: number }>();
    for (const p of points) {
      const key = `${p.lat.toFixed(1)},${p.lng.toFixed(1)}`;
      const c = clusters.get(key) ?? { lat: p.lat, lng: p.lng, place: p.place, count: 0 };
      c.count++;
      c.place ??= p.place;
      clusters.set(key, c);
    }
    const maxCount = Math.max(...[...clusters.values()].map((c) => c.count));
    const stem = new THREE.CylinderGeometry(0.035, 0.035, 1, 8).translate(0, 0.5, 0);
    const head = new THREE.SphereGeometry(0.11, 16, 12);
    const up = new THREE.Vector3(0, 1, 0);
    const pins: { group: THREE.Group; head: THREE.Mesh; place?: string; count: number }[] = [];
    for (const c of clusters.values()) {
      const length = 0.35 + 1.2 * Math.sqrt(c.count / maxCount);
      const normal = toVector(c.lat, c.lng, 1);
      const group = new THREE.Group();
      group.position.copy(normal.clone().multiplyScalar(RADIUS));
      group.quaternion.setFromUnitVectors(up, normal);
      const stemMesh = new THREE.Mesh(stem, pinMaterial);
      stemMesh.scale.y = length;
      const headMesh = new THREE.Mesh(head, pinMaterial);
      headMesh.position.y = length;
      group.add(stemMesh, headMesh);
      scene.add(group);
      pins.push({ group, head: headMesh, place: c.place, count: c.count });
    }

    // Face the average post location; the light comes from just over the viewer's shoulder.
    const centroid = points.reduce((v, p) => v.add(toVector(p.lat, p.lng, 1)), new THREE.Vector3()).normalize();
    if (centroid.lengthSq() === 0) centroid.set(0, 0, 1);
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.minDistance = 7;
    controls.maxDistance = 30;
    controls.rotateSpeed = 0.6;

    const render = () => {
      sun.position.copy(camera.position).add(new THREE.Vector3(-4, 6, 0));
      renderer.render(scene, camera);
    };
    const resize = () => {
      renderer.setSize(host.clientWidth, height);
      camera.aspect = host.clientWidth / height;
      camera.updateProjectionMatrix();
      render();
    };
    controls.addEventListener('change', render);

    // Intro: swoop in from further east and further out, then stop the loop.
    const finalDistance = 16;
    const startDirection = centroid.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.9).normalize();
    const isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = performance.now();
    let frame = 0;
    const intro = () => {
      const p = isReduced ? 1 : Math.min(1, (performance.now() - start) / INTRO_MS);
      const eased = 1 - (1 - p) ** 3;
      const direction = startDirection.clone().lerp(centroid, eased).normalize();
      camera.position.copy(direction.multiplyScalar(finalDistance + (1 - eased) * 10));
      camera.lookAt(0, 0, 0);
      controls.update();
      render();
      if (p < 1) frame = requestAnimationFrame(intro);
    };
    resize();
    intro();
    const observer = new ResizeObserver(resize);
    observer.observe(host);

    // Hover readout for the pin under the pointer.
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(pins.map((pin) => pin.group))[0];
      const pin = hit && pins.find((x) => x.group === hit.object.parent);
      setHovered(pin ? { place: pin.place, count: pin.count } : null);
    };
    const onPointerLeave = () => setHovered(null);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    const themeObserver = new MutationObserver(() => {
      recolor();
      render();
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      themeObserver.disconnect();
      controls.dispose();
      [sphere, coastGeometry, gridGeometry, stem, head].forEach((g) => g.dispose());
      [globeMaterial, coastMaterial, gridMaterial, pinMaterial].forEach((m) => m.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [points, height, isSupported]);

  if (!isSupported) return <p className="py-10 text-center text-sm text-muted-foreground">3D view isn't supported in this browser.</p>;
  const label = hovered ? `${!hideNames && hovered.place ? `${hovered.place} · ` : ''}${fmt(hovered.count)} ${hovered.count === 1 ? 'post' : 'posts'}` : 'Drag to spin, scroll to zoom';
  return (
    <div className="relative">
      <div ref={hostRef} className="cursor-grab active:cursor-grabbing" style={{ height }} aria-hidden />
      <div className="pointer-events-none absolute left-2 top-2 rounded-lg bg-card/85 px-2 py-1 text-xs tabular text-muted-foreground shadow-sm">{label}</div>
    </div>
  );
}

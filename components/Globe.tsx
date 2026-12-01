'use client';

import { useRef, useEffect, useCallback, useState, type CSSProperties } from 'react';
import AIRPORTS from '@/lib/airports';
import { feature } from 'topojson-client';
import { Detailer, detailerSlug, detailerPlace, detailerCoords as coordsFromDetailer } from '@/lib/detailer';
import {
  CAMERA_DISTANCE,
  GLOBE_RADIUS,
  cameraDistanceForZoom,
  createClusterIndex,
  zoomFromCameraDistance,
  type ClusterPoint,
  type MapCluster,
} from '@/lib/cluster';

const CRM_URL = process.env.NEXT_PUBLIC_CRM_URL || 'https://crm.shinyjets.com';

// Server coords first, then the hardcoded airport table as a fallback for
// older/cached API responses that predate server-side coordinate resolution.
function detailerCoords(d: Detailer): [number, number] | null {
  const server = coordsFromDetailer(d);
  if (server) return server;
  const coords = AIRPORTS[(d.home_airport || '').toUpperCase()];
  return coords || null;
}

const PLAN_TIER: Record<string, number> = { enterprise: 3, business: 2, pro: 1, free: 0 };

function sortByTier(detailers: Detailer[]): Detailer[] {
  return [...detailers].sort((a, b) => (PLAN_TIER[b.plan] || 0) - (PLAN_TIER[a.plan] || 0));
}

function shortestAngle(current: number, target: number): number {
  const tau = Math.PI * 2;
  let diff = ((target - current) % tau + tau) % tau;
  if (diff > Math.PI) diff -= tau;
  return current + diff;
}

function rotationFor(lat: number, lng: number): { x: number; y: number } {
  // three-globe puts lng 0 at +Z. Yaw faces that longitude; a half-pitch keeps
  // the old "not perfectly centered" tilt.
  return {
    y: -lng * (Math.PI / 180),
    x: Math.max(-1.2, Math.min(1.2, lat * (Math.PI / 180) * 0.5)),
  };
}

export interface GlobeFocus {
  lat: number;
  lng: number;
  code?: string;
}

interface GlobeProps {
  detailers: Detailer[];
  focus?: GlobeFocus | null;
  onReady?: () => void;
}

let cachedFeatures: any[] | null = null;

async function loadCountries(): Promise<any[]> {
  if (cachedFeatures) return cachedFeatures;
  try {
    // Self-hosted (was cdn.jsdelivr.net, which the network policy can block).
    const res = await fetch('/countries-110m.json');
    if (!res.ok) return [];
    const topology = await res.json();
    const fc: any = feature(topology, topology.objects.countries);
    cachedFeatures = fc.features || [];
    return cachedFeatures || [];
  } catch (e) {
    console.error('[Globe] Failed to load countries topology:', e);
    return [];
  }
}

function lngLatToXY(lng: number, lat: number, w: number, h: number): [number, number] {
  const x = ((lng + 180) / 360) * w;
  const y = ((90 - lat) / 180) * h;
  return [x, y];
}

function drawRing(ctx: CanvasRenderingContext2D, ring: number[][], w: number, h: number) {
  if (ring.length === 0) return;
  ctx.beginPath();
  for (let i = 0; i < ring.length; i++) {
    const [lng, lat] = ring[i];
    const [x, y] = lngLatToXY(lng, lat, w, h);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawGlobeTexture(features: any[]): HTMLCanvasElement {
  const w = 2048;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#001f3f';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#253545';
  ctx.strokeStyle = 'rgba(100, 180, 255, 0.15)';
  ctx.lineWidth = 1.5;

  for (const f of features) {
    const geom = f.geometry;
    if (!geom) continue;
    if (geom.type === 'Polygon') {
      for (const ring of geom.coordinates) {
        drawRing(ctx, ring, w, h);
        ctx.fill();
        ctx.stroke();
      }
    } else if (geom.type === 'MultiPolygon') {
      for (const polygon of geom.coordinates) {
        for (const ring of polygon) {
          drawRing(ctx, ring, w, h);
          ctx.fill();
          ctx.stroke();
        }
      }
    }
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  for (let x = 0; x < w; x += 22) {
    for (let y = 0; y < h; y += 22) {
      ctx.beginPath();
      ctx.arc(x + (y / 22 % 2 === 0 ? 0 : 11), y, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return canvas;
}

type CardState =
  | { kind: 'single'; detailer: Detailer; sticky: boolean }
  | { kind: 'cluster'; detailers: Detailer[]; area: string; sticky: boolean }
  | null;

function areaLabel(cluster: MapCluster<Detailer>): string {
  const withPlace = cluster.items.find((d) => detailerPlace(d));
  return withPlace ? (detailerPlace(withPlace) as string) : `${cluster.items.length} detailers`;
}

function sameMembers(a: Detailer[], b: Detailer[]): boolean {
  if (a.length !== b.length) return false;
  const ids = new Set(a.map((d) => d.id));
  return b.every((d) => ids.has(d.id));
}

export default function Globe({ detailers, focus, onReady }: GlobeProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<any>(null);
  const detailersRef = useRef(detailers);
  detailersRef.current = detailers;
  const rebuildRef = useRef<(() => void) | null>(null);

  const [card, setCard] = useState<CardState>(null);
  const cardStickyRef = useRef(false);
  cardStickyRef.current = !!card?.sticky;
  const cardStateRef = useRef<CardState>(null);
  cardStateRef.current = card;
  const activeGroupRef = useRef<any>(null);
  const hideTimerRef = useRef<any>(null);
  const readyFiredRef = useRef(false);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  const clearHideTimer = () => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  };
  const scheduleHide = (ms = 150) => {
    clearHideTimer();
    hideTimerRef.current = setTimeout(() => {
      if (!cardStickyRef.current) {
        activeGroupRef.current = null;
        setCard(null);
      }
    }, ms);
  };
  const closeCard = () => {
    clearHideTimer();
    activeGroupRef.current = null;
    setCard(null);
  };

  useEffect(() => {
    if (!mountRef.current) return;
    const el = mountRef.current;
    let frameId = 0;
    let disposed = false;

    (async () => {
      const THREE = await import('three');
      // three-globe reads `window` at import time, so it stays inside this
      // client-only effect (the page also loads Globe with ssr: false).
      const { default: ThreeGlobe } = await import('three-globe');
      if (disposed || !mountRef.current) return;

      const w = el.clientWidth || 800;
      const h = el.clientHeight || 600;
      const isMobile = () => typeof window !== 'undefined' && window.innerWidth < 768;
      const cameraZForViewport = () => (isMobile() ? CAMERA_DISTANCE.mobile : CAMERA_DISTANCE.desktop);

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setClearColor(0x000000, 0);
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 5000);
      camera.position.z = cameraZForViewport();

      scene.add(new THREE.AmbientLight(0xffffff, 2.0));
      const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
      keyLight.position.set(500, 300, 500);
      scene.add(keyLight);
      const fillLight = new THREE.DirectionalLight(0x6699ff, 1.0);
      fillLight.position.set(-500, -300, 500);
      scene.add(fillLight);
      const pointLight = new THREE.PointLight(0x4488ff, 0.3);
      pointLight.position.set(0, 0, 1000);
      scene.add(pointLight);

      const features = await loadCountries();
      if (disposed) {
        renderer.dispose();
        if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement);
        return;
      }

      const globe = new ThreeGlobe({ animateIn: false })
        .showAtmosphere(false)
        .showGraticules(false)
        .globeCurvatureResolution(4);

      const canvasTex = drawGlobeTexture(features);
      const canvasTexture = new THREE.CanvasTexture(canvasTex);
      canvasTexture.colorSpace = THREE.SRGBColorSpace;
      canvasTexture.needsUpdate = true;
      const material = globe.globeMaterial() as import('three').MeshPhongMaterial;
      material.map = canvasTexture;
      material.color = new THREE.Color(0xffffff);
      material.shininess = 5;
      material.needsUpdate = true;

      // Same soft halo as the previous globe (two backside shells).
      const addGlow = (radius: number, color: number, opacity: number) => {
        const mesh = new THREE.Mesh(
          new THREE.SphereGeometry(radius, 64, 64),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.BackSide, depthWrite: false }),
        );
        mesh.raycast = () => {};
        globe.add(mesh);
      };
      addGlow(GLOBE_RADIUS * 1.03, 0x0088cc, 0.12);
      addGlow(GLOBE_RADIUS * 1.08, 0x0099dd, 0.06);

      globe.traverse((obj) => {
        const mesh = obj as import('three').Mesh;
        if (mesh.material === material) mesh.userData.isGlobeSurface = true;
        if ((obj as { __globeObjType?: string }).__globeObjType === 'atmosphere') {
          obj.visible = false;
          obj.raycast = () => {};
        }
      });

      // Prime meridian faces +Z in three-globe. Start on the Americas, which is
      // what the previous globe showed at rest.
      globe.rotation.y = Math.PI / 2;
      scene.add(globe);

      const raycaster = new THREE.Raycaster();
      const mouse = new THREE.Vector2();
      const tmpV = new THREE.Vector3();
      const tmpCenter = new THREE.Vector3();
      const tmpCam = new THREE.Vector3();

      let pinGroups: import('three').Object3D[] = [];
      const createdPins: import('three').Object3D[] = [];
      let clusterIndex = createClusterIndex<Detailer>([]);
      let lastZoomFloor = Math.floor(zoomFromCameraDistance(camera.position.z));
      let clusterRebuildTimer: ReturnType<typeof setTimeout> | null = null;
      let pinSync = 0;
      let pinsSynced = false;

      const toPoints = (list: Detailer[]): ClusterPoint<Detailer>[] => {
        const out: ClusterPoint<Detailer>[] = [];
        for (const d of list) {
          const coords = detailerCoords(d);
          if (!coords) continue;
          out.push({ id: String(d.id), lat: coords[0], lng: coords[1], item: d });
        }
        return out;
      };

      const disposePins = (groups: import('three').Object3D[]) => {
        for (const group of groups) {
          group.traverse((obj) => {
            const mesh = obj as import('three').Mesh;
            if (mesh.geometry) mesh.geometry.dispose();
            const mat = mesh.material;
            if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
            else if (mat) mat.dispose();
          });
        }
      };

      const makePin = (cluster: MapCluster<Detailer>) => {
        const count = cluster.items.length;
        const pinRadius = count === 1 ? 1.4 : count <= 3 ? 2.0 : 2.6;
        const pinColor = count === 1 ? 0x0081b8 : 0xeab308;
        const pinEmissive = count === 1 ? 0x004488 : 0x6b4f00;
        const group = new THREE.Group();
        group.userData.isPin = true;
        group.userData.cluster = cluster;

        const sphere = new THREE.Mesh(
          new THREE.SphereGeometry(pinRadius, 16, 16),
          new THREE.MeshPhongMaterial({ color: pinColor, emissive: pinEmissive, emissiveIntensity: 0.3, shininess: 80 }),
        );
        sphere.position.z = pinRadius * 0.65;
        group.add(sphere);

        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(pinRadius * 0.45, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xffffff }),
        );
        dot.position.z = pinRadius * 1.25;
        group.add(dot);

        if (count > 1) {
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(pinRadius * 1.4, pinRadius * 1.7, 24),
            new THREE.MeshBasicMaterial({ color: pinColor, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
          );
          ring.position.z = 0.35;
          group.add(ring);
        }

        const hit = new THREE.Mesh(
          new THREE.SphereGeometry(pinRadius * 3, 10, 10),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
        );
        hit.position.z = pinRadius;
        group.add(hit);
        createdPins.push(group);
        return group;
      };

      const collectPins = () => {
        const found: import('three').Object3D[] = [];
        globe.traverse((obj) => {
          if (obj.userData?.isPin) found.push(obj);
        });
        return found;
      };

      const reanchorCard = () => {
        const c = cardStateRef.current;
        if (!c) {
          activeGroupRef.current = null;
          return;
        }
        const wantId = c.kind === 'single' ? c.detailer.id : c.detailers[0]?.id;
        const match = pinGroups.find((g) =>
          (g.userData.cluster as MapCluster<Detailer>).items.some((d) => d.id === wantId),
        );
        if (!match) {
          activeGroupRef.current = null;
          if (!cardStickyRef.current) closeCard();
          return;
        }
        activeGroupRef.current = match;
        const cluster = match.userData.cluster as MapCluster<Detailer>;
        if (c.kind === 'cluster' && c.sticky && !sameMembers(c.detailers, cluster.items)) {
          if (cluster.items.length === 1) setCard({ kind: 'single', detailer: cluster.items[0], sticky: true });
          else setCard({ kind: 'cluster', detailers: sortByTier(cluster.items), area: areaLabel(cluster), sticky: true });
        }
      };

      // three-globe applies objectsData on a 1ms debounce, so pin meshes exist
      // on the next turn — not when objectsData() returns.
      const syncPins = (generation: number) => {
        if (disposed || generation !== pinSync) return;
        pinGroups = collectPins();
        const live = new Set(pinGroups);
        disposePins(createdPins.filter((group) => !live.has(group)));
        createdPins.length = 0;
        createdPins.push(...pinGroups);
        pinsSynced = true;
        reanchorCard();
        if (!readyFiredRef.current) {
          readyFiredRef.current = true;
          onReadyRef.current?.();
        }
      };

      const rebuildPins = () => {
        const generation = ++pinSync;
        pinsSynced = false;
        const clusters = clusterIndex.atCameraDistance(camera.position.z);
        globe
          .objectLat('lat')
          .objectLng('lng')
          .objectAltitude(0)
          .objectFacesSurface(true)
          .objectThreeObject((d: object) => makePin(d as MapCluster<Detailer>))
          .objectsData(clusters);
        lastZoomFloor = Math.floor(zoomFromCameraDistance(camera.position.z));
        setTimeout(() => syncPins(generation), 32);
      };

      const rebuildIndex = () => {
        clusterIndex = createClusterIndex(toPoints(detailersRef.current));
        rebuildPins();
      };
      rebuildRef.current = rebuildIndex;
      rebuildIndex();

      sceneRef.current = {
        renderer,
        scene,
        camera,
        globe,
        autoRotate: true,
        targetRotation: null as null | { x: number; y: number },
        zoomTarget: null as null | number,
        lastInteraction: Date.now(),
        hoveredGroup: null as any,
        pendingFocus: null as null | GlobeFocus,
        clusterIndex: () => clusterIndex,
        rebuildPins,
      };

      const markInteraction = () => {
        if (!sceneRef.current) return;
        sceneRef.current.autoRotate = false;
        sceneRef.current.lastInteraction = Date.now();
      };

      const pickPin = (clientX: number, clientY: number): { group: import('three').Object3D; cluster: MapCluster<Detailer> } | null => {
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(mouse, camera);
        const hits = raycaster.intersectObject(globe, true);
        for (const hit of hits) {
          let obj: import('three').Object3D | null = hit.object;
          let pin: import('three').Object3D | null = null;
          while (obj) {
            if (obj.userData?.isGlobeSurface) return null;
            if (obj.userData?.isPin) pin = obj;
            obj = obj.parent;
          }
          if (pin) return { group: pin, cluster: pin.userData.cluster as MapCluster<Detailer> };
        }
        return null;
      };

      const openCardForPin = (group: import('three').Object3D, cluster: MapCluster<Detailer>, sticky: boolean) => {
        activeGroupRef.current = group;
        clearHideTimer();
        if (cluster.items.length === 1) setCard({ kind: 'single', detailer: cluster.items[0], sticky });
        else setCard({ kind: 'cluster', detailers: sortByTier(cluster.items), area: areaLabel(cluster), sticky });
      };

      const zoomTowardCluster = (cluster: MapCluster<Detailer>) => {
        if (!sceneRef.current) return;
        const facing = rotationFor(cluster.lat, cluster.lng);
        sceneRef.current.targetRotation = { x: facing.x, y: shortestAngle(globe.rotation.y, facing.y) };
        sceneRef.current.autoRotate = false;
        let target = camera.position.z * 0.7;
        if (cluster.clusterId != null) {
          target = Math.min(target, cameraDistanceForZoom(clusterIndex.expansionZoom(cluster.clusterId)));
        }
        sceneRef.current.zoomTarget = Math.max(CAMERA_DISTANCE.min, Math.min(CAMERA_DISTANCE.max, target));
      };

      if (process.env.NODE_ENV !== 'production') {
        (window as any).__globe = {
          getPins: () =>
            pinGroups.map((group) => {
              const cluster = group.userData.cluster as MapCluster<Detailer>;
              group.getWorldPosition(tmpV);
              globe.getWorldPosition(tmpCenter);
              camera.getWorldPosition(tmpCam);
              const facing = tmpCam.clone().sub(tmpV).dot(tmpV.clone().sub(tmpCenter)) > 0;
              const proj = tmpV.clone().project(camera);
              const rect = el.getBoundingClientRect();
              return {
                count: cluster.count,
                company: cluster.items[0]?.company || '',
                codes: cluster.items.map((d) => d.home_airport),
                front: facing && proj.z <= 1,
                x: rect.left + (proj.x * 0.5 + 0.5) * rect.width,
                y: rect.top + (-proj.y * 0.5 + 0.5) * rect.height,
              };
            }),
          stopRotate: () => {
            if (sceneRef.current) sceneRef.current.autoRotate = false;
          },
          cameraZ: () => camera.position.z,
          setCameraZ: (z: number) => {
            camera.position.z = Math.max(CAMERA_DISTANCE.min, Math.min(CAMERA_DISTANCE.max, z));
            rebuildPins();
          },
          zoomLevel: () => zoomFromCameraDistance(camera.position.z),
        };
      }

      let pointerActive = false;
      let dragMoved = false;
      let pointerStartX = 0;
      let pointerStartY = 0;
      let pointerLastX = 0;
      let pointerLastY = 0;

      const handleMouseDown = (e: MouseEvent) => {
        if (!sceneRef.current) return;
        pointerActive = true;
        dragMoved = false;
        pointerStartX = e.clientX;
        pointerStartY = e.clientY;
        pointerLastX = e.clientX;
        pointerLastY = e.clientY;
        markInteraction();
      };

      const handleMouseMove = (e: MouseEvent) => {
        if (!sceneRef.current) return;
        if (pointerActive) {
          const dx = e.clientX - pointerLastX;
          const dy = e.clientY - pointerLastY;
          if (Math.abs(e.clientX - pointerStartX) > 4 || Math.abs(e.clientY - pointerStartY) > 4) dragMoved = true;
          globe.rotation.y += dx * 0.005;
          globe.rotation.x += dy * 0.005;
          globe.rotation.x = Math.max(-1.2, Math.min(1.2, globe.rotation.x));
          pointerLastX = e.clientX;
          pointerLastY = e.clientY;
          sceneRef.current.lastInteraction = Date.now();
          if (dragMoved && !cardStickyRef.current) closeCard();
        } else {
          const p = pickPin(e.clientX, e.clientY);
          renderer.domElement.style.cursor = p ? 'pointer' : 'grab';
          if (p) {
            sceneRef.current.autoRotate = false;
            sceneRef.current.lastInteraction = Date.now();
            clearHideTimer();
            if (!cardStickyRef.current && sceneRef.current.hoveredGroup !== p.group) openCardForPin(p.group, p.cluster, false);
            sceneRef.current.hoveredGroup = p.group;
          } else {
            sceneRef.current.hoveredGroup = null;
            if (!cardStickyRef.current) scheduleHide(150);
          }
        }
      };

      const handleMouseUp = (e: MouseEvent) => {
        if (!sceneRef.current || !pointerActive) return;
        pointerActive = false;
        const dx = e.clientX - pointerStartX;
        const dy = e.clientY - pointerStartY;
        if (Math.sqrt(dx * dx + dy * dy) < 5) {
          const p = pickPin(e.clientX, e.clientY);
          if (p) {
            if (p.cluster.items.length === 1) openCardForPin(p.group, p.cluster, true);
            else {
              zoomTowardCluster(p.cluster);
              openCardForPin(p.group, p.cluster, true);
            }
          } else if (!cardStickyRef.current) closeCard();
        }
      };

      const handleMouseLeave = () => {
        pointerActive = false;
        if (!cardStickyRef.current) scheduleHide(150);
      };

      const handleWheel = (e: WheelEvent) => {
        if (!sceneRef.current) return;
        e.preventDefault();
        markInteraction();
        const factor = e.deltaY > 0 ? 1.1 : 1 / 1.1;
        camera.position.z = Math.max(CAMERA_DISTANCE.min, Math.min(CAMERA_DISTANCE.max, camera.position.z * factor));
        sceneRef.current.zoomTarget = null;
      };

      let touchMode: 'none' | 'rotate' | 'pinch' = 'none';
      let touchLastX = 0;
      let touchLastY = 0;
      let touchStartX = 0;
      let touchStartY = 0;
      let pinchStartDistance = 0;
      let pinchStartCameraZ = 0;

      const handleTouchStart = (e: TouchEvent) => {
        if (!sceneRef.current) return;
        markInteraction();
        if (e.touches.length === 1) {
          const t = e.touches[0];
          touchMode = 'rotate';
          touchLastX = t.clientX;
          touchLastY = t.clientY;
          touchStartX = t.clientX;
          touchStartY = t.clientY;
        } else if (e.touches.length === 2) {
          touchMode = 'pinch';
          const [t1, t2] = [e.touches[0], e.touches[1]];
          pinchStartDistance = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
          pinchStartCameraZ = camera.position.z;
        }
      };

      const handleTouchMove = (e: TouchEvent) => {
        if (!sceneRef.current) return;
        e.preventDefault();
        sceneRef.current.lastInteraction = Date.now();
        if (touchMode === 'pinch' && e.touches.length === 2) {
          const [t1, t2] = [e.touches[0], e.touches[1]];
          const d = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
          if (d > 0 && pinchStartDistance > 0) {
            camera.position.z = Math.max(CAMERA_DISTANCE.min, Math.min(CAMERA_DISTANCE.max, pinchStartCameraZ * (pinchStartDistance / d)));
            sceneRef.current.zoomTarget = null;
          }
          return;
        }
        if (touchMode === 'rotate' && e.touches.length === 1) {
          const t = e.touches[0];
          globe.rotation.y += (t.clientX - touchLastX) * 0.005;
          globe.rotation.x += (t.clientY - touchLastY) * 0.005;
          globe.rotation.x = Math.max(-1.2, Math.min(1.2, globe.rotation.x));
          touchLastX = t.clientX;
          touchLastY = t.clientY;
          if ((Math.abs(t.clientX - touchStartX) > 6 || Math.abs(t.clientY - touchStartY) > 6) && !cardStickyRef.current) closeCard();
        }
      };

      const handleTouchEnd = (e: TouchEvent) => {
        if (!sceneRef.current) return;
        if (touchMode === 'rotate' && e.changedTouches.length > 0) {
          const t = e.changedTouches[0];
          if (Math.hypot(t.clientX - touchStartX, t.clientY - touchStartY) < 10) {
            const p = pickPin(t.clientX, t.clientY);
            if (p) {
              if (p.cluster.items.length === 1) openCardForPin(p.group, p.cluster, true);
              else {
                zoomTowardCluster(p.cluster);
                openCardForPin(p.group, p.cluster, true);
              }
            } else if (!cardStickyRef.current) closeCard();
          }
        }
        if (e.touches.length === 1) {
          const t = e.touches[0];
          touchMode = 'rotate';
          touchLastX = t.clientX;
          touchLastY = t.clientY;
          touchStartX = t.clientX;
          touchStartY = t.clientY;
        } else if (e.touches.length === 0) touchMode = 'none';
      };

      const dom = renderer.domElement;
      dom.style.cursor = 'grab';
      dom.style.touchAction = 'none';
      dom.addEventListener('mousedown', handleMouseDown);
      dom.addEventListener('mousemove', handleMouseMove);
      dom.addEventListener('mouseup', handleMouseUp);
      dom.addEventListener('mouseleave', handleMouseLeave);
      dom.addEventListener('wheel', handleWheel, { passive: false });
      dom.addEventListener('touchstart', handleTouchStart, { passive: false });
      dom.addEventListener('touchmove', handleTouchMove, { passive: false });
      dom.addEventListener('touchend', handleTouchEnd, { passive: false });
      dom.addEventListener('touchcancel', handleTouchEnd, { passive: false });

      const scheduleClusterRebuild = () => {
        if (clusterRebuildTimer) clearTimeout(clusterRebuildTimer);
        clusterRebuildTimer = setTimeout(() => {
          if (disposed || !sceneRef.current) return;
          rebuildPins();
        }, 200);
      };

      const updateCardScreenPosition = () => {
        const cardEl = cardRef.current;
        const group = activeGroupRef.current;
        if (!cardEl) return;
        if (!group || !cardStateRef.current) {
          cardEl.style.display = 'none';
          return;
        }
        group.getWorldPosition(tmpV);
        globe.getWorldPosition(tmpCenter);
        camera.getWorldPosition(tmpCam);
        const facing = tmpCam.clone().sub(tmpV).dot(tmpV.clone().sub(tmpCenter));
        if (facing <= 0) {
          cardEl.style.display = 'none';
          return;
        }
        const proj = tmpV.clone().project(camera);
        if (proj.z > 1) {
          cardEl.style.display = 'none';
          return;
        }
        const rect = el.getBoundingClientRect();
        const sx = (proj.x * 0.5 + 0.5) * rect.width;
        const sy = (-proj.y * 0.5 + 0.5) * rect.height;
        cardEl.style.display = 'block';
        const cw = cardEl.offsetWidth || 240;
        const left = sx + cw + 24 > rect.width ? sx - cw - 16 : sx + 16;
        cardEl.style.left = `${Math.round(left)}px`;
        cardEl.style.top = `${Math.round(Math.max(8, sy - 12))}px`;
      };

      const animate = () => {
        if (disposed) return;
        frameId = requestAnimationFrame(animate);
        if (!sceneRef.current) return;
        const s = sceneRef.current;

        if (!s.autoRotate && !cardStickyRef.current && !s.hoveredGroup && !pointerActive && touchMode === 'none' && Date.now() - s.lastInteraction > 5000) {
          s.autoRotate = true;
        }
        if (s.autoRotate) globe.rotation.y += 0.002;

        if (s.targetRotation) {
          globe.rotation.y += (s.targetRotation.y - globe.rotation.y) * 0.05;
          globe.rotation.x += (s.targetRotation.x - globe.rotation.x) * 0.05;
          if (Math.abs(s.targetRotation.y - globe.rotation.y) < 0.01 && Math.abs(s.targetRotation.x - globe.rotation.x) < 0.01) {
            s.targetRotation = null;
          }
        }

        if (s.zoomTarget != null) {
          const diff = s.zoomTarget - camera.position.z;
          if (Math.abs(diff) < 0.5) {
            camera.position.z = s.zoomTarget;
            s.zoomTarget = null;
          } else camera.position.z += diff * 0.1;
        }

        const scaleFactor = camera.position.z / CAMERA_DISTANCE.desktop;
        for (const group of pinGroups) group.scale.setScalar(scaleFactor);

        if (Math.floor(zoomFromCameraDistance(camera.position.z)) !== lastZoomFloor) scheduleClusterRebuild();

        if (s.pendingFocus && pinsSynced && !s.targetRotation && s.zoomTarget == null) {
          const code = (s.pendingFocus.code || '').toUpperCase();
          s.pendingFocus = null;
          if (code) {
            const match = pinGroups.find((group) =>
              (group.userData.cluster as MapCluster<Detailer>).items.some((d) => (d.home_airport || '').toUpperCase() === code),
            );
            if (match) openCardForPin(match, match.userData.cluster as MapCluster<Detailer>, true);
          }
        }

        updateCardScreenPosition();
        renderer.render(scene, camera);
      };
      animate();

      const handleResize = () => {
        if (!mountRef.current) return;
        const nw = mountRef.current.clientWidth || 800;
        const nh = mountRef.current.clientHeight || 600;
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
      };
      window.addEventListener('resize', handleResize);
      window.addEventListener('orientationchange', handleResize);
      const resizeObserver = new ResizeObserver(() => handleResize());
      resizeObserver.observe(el);

      (el as any).__globeCleanup = () => {
        disposed = true;
        if (clusterRebuildTimer) clearTimeout(clusterRebuildTimer);
        cancelAnimationFrame(frameId);
        window.removeEventListener('resize', handleResize);
        window.removeEventListener('orientationchange', handleResize);
        resizeObserver.disconnect();
        dom.removeEventListener('mousedown', handleMouseDown);
        dom.removeEventListener('mousemove', handleMouseMove);
        dom.removeEventListener('mouseup', handleMouseUp);
        dom.removeEventListener('mouseleave', handleMouseLeave);
        dom.removeEventListener('wheel', handleWheel);
        dom.removeEventListener('touchstart', handleTouchStart);
        dom.removeEventListener('touchmove', handleTouchMove);
        dom.removeEventListener('touchend', handleTouchEnd);
        dom.removeEventListener('touchcancel', handleTouchEnd);
        disposePins(pinGroups);
        canvasTexture.dispose();
        (globe as { _destructor?: () => void })._destructor?.();
        renderer.dispose();
        if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement);
        sceneRef.current = null;
        rebuildRef.current = null;
        if (process.env.NODE_ENV !== 'production' && (window as any).__globe) delete (window as any).__globe;
      };
    })();

    return () => {
      disposed = true;
      if ((el as any).__globeCleanup) {
        (el as any).__globeCleanup();
        delete (el as any).__globeCleanup;
      }
    };
  }, []);

  useEffect(() => {
    rebuildRef.current?.();
  }, [detailers]);

  useEffect(() => {
    if (!focus || !sceneRef.current) return;
    const s = sceneRef.current;
    const facing = rotationFor(focus.lat, focus.lng);
    s.autoRotate = false;
    s.lastInteraction = Date.now();
    s.targetRotation = { x: facing.x, y: shortestAngle(s.globe.rotation.y, facing.y) };
    s.zoomTarget = Math.max(170, Math.min(s.camera.position.z, 220));
    s.pendingFocus = focus;
  }, [focus]);

  const handleZoom = useCallback((dir: 'in' | 'out') => {
    if (!sceneRef.current) return;
    const cam = sceneRef.current.camera;
    const factor = dir === 'in' ? 0.7 : 1 / 0.7;
    cam.position.z = Math.max(CAMERA_DISTANCE.min, Math.min(CAMERA_DISTANCE.max, cam.position.z * factor));
    sceneRef.current.zoomTarget = null;
    sceneRef.current.lastInteraction = Date.now();
    sceneRef.current.autoRotate = false;
  }, []);

  const single = card?.kind === 'single' ? card.detailer : null;

  return (
    <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}>
      <div ref={mountRef} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', touchAction: 'none' }} />

      <div
        ref={cardRef}
        data-globe-card={card ? '1' : '0'}
        onMouseEnter={clearHideTimer}
        onMouseLeave={() => { if (!card?.sticky) scheduleHide(150); }}
        style={{
          position: 'absolute',
          display: card ? 'block' : 'none',
          zIndex: 25,
          width: 240,
          background: 'rgba(15, 22, 35, 0.97)',
          border: '1px solid rgba(255,255,255,0.14)',
          borderRadius: 12,
          padding: '12px 14px',
          backdropFilter: 'blur(10px)',
          boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
          color: '#fff',
        }}
      >
        {single && (
          <div>
            {card?.sticky && (
              <button onClick={closeCard} aria-label="Close" style={closeBtnStyle}>&times;</button>
            )}
            <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.25, paddingRight: 16 }}>
              {single.company || single.name || 'Detailer'}
            </div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)', marginTop: 3 }}>
              {single.home_airport}
              {detailerPlace(single) ? ` · ${detailerPlace(single)}` : ''}
            </div>
            {single.has_online_booking && (
              <div style={{ fontSize: 11, color: '#4ade80', marginTop: 4 }}>● Online booking</div>
            )}
            <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
              <a href={`/detailer/${detailerSlug(single)}`} style={btnSecondary}>View Profile</a>
              <a href={`${CRM_URL}/request/${detailerSlug(single)}`} target="_blank" rel="noreferrer" style={btnPrimary}>Request Quote</a>
            </div>
          </div>
        )}
        {card?.kind === 'cluster' && (
          <div>
            {card.sticky && (
              <button onClick={closeCard} aria-label="Close" style={closeBtnStyle}>&times;</button>
            )}
            <div style={{ fontSize: 12, fontWeight: 700, paddingRight: 16 }}>
              {card.detailers.length} detailers · {card.area}
            </div>
            <div style={{ marginTop: 8, maxHeight: 190, overflowY: 'auto' }}>
              {card.detailers.map((d) => (
                <button
                  key={d.id}
                  onClick={() => setCard({ kind: 'single', detailer: d, sticky: true })}
                  style={rowStyle}
                >
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {d.company || d.name}
                  </span>
                  <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.45)', flexShrink: 0 }}>{d.home_airport}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div style={{ position: 'absolute', bottom: 16, right: 16, display: 'flex', flexDirection: 'column', gap: 4, zIndex: 10 }}>
        <button onClick={() => handleZoom('in')} className="w-9 h-9 rounded-full bg-white/10 text-white border border-white/20 flex items-center justify-center text-lg font-bold hover:bg-white/20 transition-colors select-none" aria-label="Zoom in">+</button>
        <button onClick={() => handleZoom('out')} className="w-9 h-9 rounded-full bg-white/10 text-white border border-white/20 flex items-center justify-center text-lg font-bold hover:bg-white/20 transition-colors select-none" aria-label="Zoom out">&minus;</button>
      </div>
    </div>
  );
}

const closeBtnStyle: CSSProperties = {
  position: 'absolute', top: 6, right: 8, background: 'transparent', border: 'none',
  color: 'rgba(255,255,255,0.5)', fontSize: 18, lineHeight: 1, cursor: 'pointer', padding: 0,
};
const btnPrimary: CSSProperties = {
  flex: 1, textAlign: 'center', background: '#3b82f6', color: '#fff', fontSize: 11, fontWeight: 600,
  padding: '7px 8px', borderRadius: 7, textDecoration: 'none', whiteSpace: 'nowrap',
};
const btnSecondary: CSSProperties = {
  flex: 1, textAlign: 'center', background: 'rgba(255,255,255,0.08)', color: '#fff', fontSize: 11, fontWeight: 600,
  padding: '7px 8px', borderRadius: 7, textDecoration: 'none', border: '1px solid rgba(255,255,255,0.14)', whiteSpace: 'nowrap',
};
const rowStyle: CSSProperties = {
  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, width: '100%',
  background: 'transparent', border: 'none', borderRadius: 6, padding: '6px 6px', cursor: 'pointer', textAlign: 'left',
};

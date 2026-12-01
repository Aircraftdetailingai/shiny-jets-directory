import { describe, expect, it } from 'vitest';
import {
  CAMERA_DISTANCE,
  cameraDistanceForZoom,
  createClusterIndex,
  zoomFromCameraDistance,
} from './cluster';

// Teterboro and White Plains are ~24 miles apart. Los Angeles is across the country.
// Two detailers share Teterboro's exact coordinates (same airport).
const teb = { id: 'teb', lat: 40.8501, lng: -74.0608 };
const tebTwin = { id: 'teb-2', lat: 40.8501, lng: -74.0608 };
const hpn = { id: 'hpn', lat: 41.0669, lng: -73.7076 };
const lax = { id: 'lax', lat: 33.9425, lng: -118.4081 };

const points = [teb, tebTwin, hpn, lax].map((p) => ({ ...p, item: { id: p.id } }));

function clusterOf(clusters: { items: { id: string }[] }[], id: string) {
  return clusters.find((c) => c.items.some((item) => item.id === id));
}

describe('zoomFromCameraDistance', () => {
  it('zooms in as the camera gets closer', () => {
    const far = zoomFromCameraDistance(CAMERA_DISTANCE.max);
    const mid = zoomFromCameraDistance(CAMERA_DISTANCE.desktop);
    const near = zoomFromCameraDistance(CAMERA_DISTANCE.min);
    expect(near).toBeGreaterThan(mid);
    expect(mid).toBeGreaterThan(far);
  });

  it('round-trips through cameraDistanceForZoom', () => {
    for (const distance of [120, 200, 350, 450, 600]) {
      const zoom = zoomFromCameraDistance(distance);
      expect(cameraDistanceForZoom(zoom)).toBeCloseTo(distance, 5);
    }
  });
});

describe('supercluster pins', () => {
  const index = createClusterIndex(points);
  const far = index.atCameraDistance(CAMERA_DISTANCE.max);
  const desktop = index.atCameraDistance(CAMERA_DISTANCE.desktop);
  const close = index.atCameraDistance(CAMERA_DISTANCE.min);

  it('groups nearby airports when the camera is far, and leaves a distant airport alone', () => {
    const tebCluster = clusterOf(far, 'teb');
    const hpnCluster = clusterOf(far, 'hpn');
    const laxCluster = clusterOf(far, 'lax');
    expect(tebCluster).toBe(hpnCluster);
    expect(tebCluster?.items.map((item) => item.id).sort()).toEqual(['hpn', 'teb', 'teb-2']);
    expect(laxCluster).not.toBe(tebCluster);
    expect(laxCluster?.count).toBe(1);
  });

  it('keeps the same wide cluster at the default desktop distance', () => {
    expect(clusterOf(desktop, 'teb')).toBe(clusterOf(desktop, 'hpn'));
    expect(clusterOf(desktop, 'lax')?.count).toBe(1);
  });

  it('splits nearby airports as the camera zooms in, and keeps a shared airport together', () => {
    const tebCluster = clusterOf(close, 'teb');
    const hpnCluster = clusterOf(close, 'hpn');
    expect(tebCluster).not.toBe(hpnCluster);
    expect(tebCluster?.items.map((item) => item.id).sort()).toEqual(['teb', 'teb-2']);
    expect(hpnCluster?.count).toBe(1);
    expect(clusterOf(close, 'lax')?.count).toBe(1);
    expect(close.length).toBeGreaterThan(far.length);
  });

  it('reports a higher expansion zoom for a wide cluster so a click can split it', () => {
    const wide = clusterOf(far, 'teb');
    expect(wide?.clusterId).toEqual(expect.any(Number));
    const next = index.expansionZoom(wide!.clusterId!);
    expect(next).toBeGreaterThan(Math.floor(zoomFromCameraDistance(CAMERA_DISTANCE.max)));
    const split = index.atZoom(next);
    expect(clusterOf(split, 'teb')).not.toBe(clusterOf(split, 'hpn'));
  });

  it('returns nothing for an empty index', () => {
    expect(createClusterIndex([]).atCameraDistance(CAMERA_DISTANCE.desktop)).toEqual([]);
  });
});

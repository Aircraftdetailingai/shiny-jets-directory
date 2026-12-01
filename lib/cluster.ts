// Pin clustering for the directory globe.
// mapbox/supercluster replaces the old O(n^2) distance loop so the globe stays
// smooth as listings grow. Zoom is derived from the three-globe camera distance:
// far camera → low zoom (wide clusters), close camera → high zoom (clusters split).

import Supercluster from 'supercluster';

export const GLOBE_RADIUS = 100;

/** Camera distance along Z for the radius-100 three-globe. Mirrors the old 1.2–6 range. */
export const CAMERA_DISTANCE = {
  min: 120,
  max: 600,
  desktop: 350,
  mobile: 450,
} as const;

// Integer supercluster zooms at the camera anchors. Desktop (350) stays wide,
// like the previous ~300 mile threshold. Pulling in toward `min` walks several
// zoom steps so nearby airports separate instead of staying glued together.
const MID_ZOOM = 3;
const FAR_ZOOM = 2;
const NEAR_ZOOM = 9;

const CLUSTER_RADIUS_PX = 60;
const CLUSTER_EXTENT = 512;

export interface ClusterPoint<T> {
  id: string;
  lat: number;
  lng: number;
  item: T;
}

export interface MapCluster<T> {
  id: string;
  lat: number;
  lng: number;
  count: number;
  items: T[];
  /** Set when this pin is a supercluster cluster that will split on zoom-in. */
  clusterId?: number;
}

export interface ClusterIndex<T> {
  atZoom(zoom: number): MapCluster<T>[];
  atCameraDistance(distance: number): MapCluster<T>[];
  expansionZoom(clusterId: number): number;
}

type PointProps<T> = { id: string; item: T };

export function zoomFromCameraDistance(distance: number): number {
  const d = Math.min(CAMERA_DISTANCE.max, Math.max(CAMERA_DISTANCE.min, distance));
  if (d >= CAMERA_DISTANCE.desktop) {
    const t = (d - CAMERA_DISTANCE.desktop) / (CAMERA_DISTANCE.max - CAMERA_DISTANCE.desktop);
    return MID_ZOOM + (FAR_ZOOM - MID_ZOOM) * t;
  }
  const t = (CAMERA_DISTANCE.desktop - d) / (CAMERA_DISTANCE.desktop - CAMERA_DISTANCE.min);
  return MID_ZOOM + (NEAR_ZOOM - MID_ZOOM) * t;
}

/** Inverse of zoomFromCameraDistance, used to fly the camera at a cluster's split zoom. */
export function cameraDistanceForZoom(zoom: number): number {
  if (zoom <= MID_ZOOM) {
    const span = MID_ZOOM - FAR_ZOOM;
    const t = span === 0 ? 0 : (MID_ZOOM - zoom) / span;
    return CAMERA_DISTANCE.desktop + t * (CAMERA_DISTANCE.max - CAMERA_DISTANCE.desktop);
  }
  const span = NEAR_ZOOM - MID_ZOOM;
  const t = span === 0 ? 0 : (zoom - MID_ZOOM) / span;
  return CAMERA_DISTANCE.desktop - t * (CAMERA_DISTANCE.desktop - CAMERA_DISTANCE.min);
}

export function createClusterIndex<T>(points: ClusterPoint<T>[]): ClusterIndex<T> {
  const usable = points.filter(
    (p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180,
  );

  const index = new Supercluster<PointProps<T>>({
    radius: CLUSTER_RADIUS_PX,
    extent: CLUSTER_EXTENT,
    minPoints: 2,
    maxZoom: 16,
  });

  if (usable.length > 0) {
    index.load(
      usable.map((p) => ({
        type: 'Feature' as const,
        properties: { id: p.id, item: p.item },
        geometry: { type: 'Point' as const, coordinates: [p.lng, p.lat] as [number, number] },
      })),
    );
  }

  const atZoom = (zoom: number): MapCluster<T>[] => {
    if (usable.length === 0) return [];
    const features = index.getClusters([-180, -90, 180, 90], zoom);
    return features.map((feature) => {
      const [lng, lat] = feature.geometry.coordinates;
      const props = feature.properties as PointProps<T> & {
        cluster?: boolean;
        cluster_id?: number;
        point_count?: number;
      };
      if (props.cluster && props.cluster_id != null) {
        const leaves = index.getLeaves(props.cluster_id, Infinity);
        const items = leaves.map((leaf) => leaf.properties.item);
        return {
          id: `cluster-${props.cluster_id}`,
          lat,
          lng,
          count: props.point_count || items.length,
          items,
          clusterId: props.cluster_id,
        };
      }
      return {
        id: props.id,
        lat,
        lng,
        count: 1,
        items: [props.item],
      };
    });
  };

  return {
    atZoom,
    atCameraDistance: (distance: number) => atZoom(zoomFromCameraDistance(distance)),
    expansionZoom: (clusterId: number) => index.getClusterExpansionZoom(clusterId),
  };
}

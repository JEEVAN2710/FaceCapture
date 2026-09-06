import { useState, useEffect, useCallback, useRef } from 'react';

export interface GeoLocationState {
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  error: string | null;
  isLoading: boolean;
  permissionState: 'prompt' | 'granted' | 'denied' | 'unsupported';
  isGpsActive: boolean;
}

export interface LiveCoordinates {
  latitude: number;
  longitude: number;
  accuracy: number;
}

// Module-level and SessionStorage cache so GPS fix is instantly preserved across page navigation
const getStoredGps = (): LiveCoordinates | null => {
  if (typeof window === 'undefined') return null;
  try {
    const saved = sessionStorage.getItem('face_capture_device_gps');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.latitude && parsed.longitude) {
        return parsed;
      }
    }
  } catch {}
  return null;
};

let globalLatestGps: LiveCoordinates | null = getStoredGps();

/**
 * Hook to continuously track and maintain high-accuracy device hardware GPS
 */
export function useLiveGeolocation() {
  const [geoState, setGeoState] = useState<GeoLocationState>(() => {
    const initial = globalLatestGps || getStoredGps();
    return {
      latitude: initial?.latitude || null,
      longitude: initial?.longitude || null,
      accuracy: initial?.accuracy || null,
      error: null,
      isLoading: false,
      permissionState: initial ? 'granted' : 'prompt',
      isGpsActive: initial !== null,
    };
  });

  const watchIdRef = useRef<number | null>(null);

  const updateCoordinates = useCallback((position: GeolocationPosition) => {
    const lat = position.coords.latitude;
    const lng = position.coords.longitude;
    const acc = Math.round(position.coords.accuracy);

    const coords: LiveCoordinates = {
      latitude: lat,
      longitude: lng,
      accuracy: acc,
    };

    globalLatestGps = coords;
    try {
      sessionStorage.setItem('face_capture_device_gps', JSON.stringify(coords));
    } catch {}

    setGeoState({
      latitude: lat,
      longitude: lng,
      accuracy: acc,
      error: null,
      isLoading: false,
      permissionState: 'granted',
      isGpsActive: true,
    });

    return coords;
  }, []);

  const requestCoordinates = useCallback(async (): Promise<LiveCoordinates | null> => {
    // If we already have a recent high-accuracy fix (within 100m), return immediately
    if (globalLatestGps && globalLatestGps.accuracy && globalLatestGps.accuracy <= 100) {
      return globalLatestGps;
    }

    if (!navigator.geolocation) {
      setGeoState((prev) => ({
        ...prev,
        permissionState: 'unsupported',
        error: 'Geolocation is not supported by your browser',
      }));
      return null;
    }

    setGeoState((prev) => ({ ...prev, isLoading: true, error: null }));

    const getPos = (options: PositionOptions) =>
      new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, options);
      });

    try {
      // Tier 1: Try High Accuracy hardware GPS (5s timeout)
      const pos = await getPos({
        enableHighAccuracy: true,
        timeout: 5000,
        maximumAge: 10000,
      });
      return updateCoordinates(pos);
    } catch (err1: any) {
      console.warn('Tier 1 GPS hardware fix notice, falling back to Tier 2 network/cell triangulation...', err1.message);
      try {
        // Tier 2: Triangulation via cellular / Wi-Fi networks (instant indoors)
        const pos2 = await getPos({
          enableHighAccuracy: false,
          timeout: 6000,
          maximumAge: 60000,
        });
        return updateCoordinates(pos2);
      } catch (err2: any) {
        console.warn('Tier 2 location request failed:', err2.message);
        setGeoState((prev) => ({
          ...prev,
          isLoading: false,
          error: err2.message,
          permissionState: err2.code === 1 ? 'denied' : prev.permissionState,
        }));
        return globalLatestGps || null;
      }
    }
  }, [updateCoordinates]);

  // Continuously watch GPS position in background
  useEffect(() => {
    if (!navigator.geolocation) return;

    if (typeof navigator !== 'undefined' && 'permissions' in navigator) {
      navigator.permissions
        .query({ name: 'geolocation' as PermissionName })
        .then((result) => {
          setGeoState((prev) => ({
            ...prev,
            permissionState: result.state as any,
          }));

          result.onchange = () => {
            setGeoState((prev) => ({
              ...prev,
              permissionState: result.state as any,
            }));
            if (result.state === 'granted') {
              requestCoordinates();
            }
          };
        })
        .catch(() => {});
    }

    // Start continuous hardware watch
    try {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          updateCoordinates(pos);
        },
        (err) => {
          console.warn('Geolocation continuous watch notice:', err.message);
          if (err.code === 1) {
            setGeoState((prev) => ({ ...prev, permissionState: 'denied', error: 'Location permission denied by user' }));
          }
        },
        {
          enableHighAccuracy: true,
          maximumAge: 5000,
          timeout: 12000,
        }
      );
    } catch (e) {
      console.warn('Could not initialize watchPosition:', e);
    }

    // Initial trigger
    requestCoordinates();

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, [requestCoordinates, updateCoordinates]);

  return {
    ...geoState,
    requestCoordinates,
    getLatestCoordinates: () => globalLatestGps || getStoredGps(),
  };
}

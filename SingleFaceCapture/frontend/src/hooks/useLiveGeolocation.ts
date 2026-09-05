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

// Module-level cache so GPS fix is instantly preserved across page navigation
let globalLatestGps: LiveCoordinates | null = null;

/**
 * Hook to continuously track and maintain high-accuracy device hardware GPS
 */
export function useLiveGeolocation() {
  const [geoState, setGeoState] = useState<GeoLocationState>({
    latitude: globalLatestGps?.latitude || null,
    longitude: globalLatestGps?.longitude || null,
    accuracy: globalLatestGps?.accuracy || null,
    error: null,
    isLoading: false,
    permissionState: 'prompt',
    isGpsActive: globalLatestGps !== null,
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
    if (globalLatestGps) {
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

    return new Promise<LiveCoordinates | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coords = updateCoordinates(position);
          resolve(coords);
        },
        (err) => {
          console.warn('GPS location request warning:', err.message);
          setGeoState((prev) => ({
            ...prev,
            isLoading: false,
            error: err.message,
            permissionState: err.code === 1 ? 'denied' : prev.permissionState,
          }));
          resolve(globalLatestGps || null);
        },
        {
          enableHighAccuracy: true, // Forces real hardware GPS / cellular triangulation
          timeout: 10000,
          maximumAge: 10000,
        }
      );
    });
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
    getLatestCoordinates: () => globalLatestGps,
  };
}

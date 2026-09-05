import { useState, useEffect, useCallback } from 'react';

export interface GeoLocationState {
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  error: string | null;
  isLoading: boolean;
  permissionState: 'prompt' | 'granted' | 'denied' | 'unsupported';
}

export interface LiveCoordinates {
  latitude: number;
  longitude: number;
  accuracy: number;
}

/**
 * Hook to request and maintain high-accuracy GPS hardware coordinates
 */
export function useLiveGeolocation() {
  const [geoState, setGeoState] = useState<GeoLocationState>({
    latitude: null,
    longitude: null,
    accuracy: null,
    error: null,
    isLoading: false,
    permissionState: 'prompt',
  });

  const requestCoordinates = useCallback(async (): Promise<LiveCoordinates | null> => {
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
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          const acc = Math.round(position.coords.accuracy);

          setGeoState({
            latitude: lat,
            longitude: lng,
            accuracy: acc,
            error: null,
            isLoading: false,
            permissionState: 'granted',
          });

          resolve({
            latitude: lat,
            longitude: lng,
            accuracy: acc,
          });
        },
        (err) => {
          console.warn('Geolocation acquisition notice:', err.message);
          setGeoState((prev) => ({
            ...prev,
            isLoading: false,
            error: err.message,
            permissionState: err.code === 1 ? 'denied' : prev.permissionState,
          }));
          resolve(null); // Return null so capture flow never blocks if user denies GPS
        },
        {
          enableHighAccuracy: true, // Forces physical hardware GPS
          timeout: 8000,
          maximumAge: 0,
        }
      );
    });
  }, []);

  // Check initial permission status if supported
  useEffect(() => {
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

    // Prefetch location in background so it's instantly available when auto-capture fires
    requestCoordinates();
  }, [requestCoordinates]);

  return {
    ...geoState,
    requestCoordinates,
  };
}

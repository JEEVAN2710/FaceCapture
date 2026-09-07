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

let activeLiveGps: LiveCoordinates | null = null;

/**
 * Hook to continuously track and maintain real-time device hardware GPS
 */
export function useLiveGeolocation() {
  const [geoState, setGeoState] = useState<GeoLocationState>({
    latitude: activeLiveGps?.latitude || null,
    longitude: activeLiveGps?.longitude || null,
    accuracy: activeLiveGps?.accuracy || null,
    error: null,
    isLoading: false,
    permissionState: activeLiveGps ? 'granted' : 'prompt',
    isGpsActive: activeLiveGps !== null,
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

    activeLiveGps = coords;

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
    if (!navigator.geolocation) {
      setGeoState((prev) => ({
        ...prev,
        isGpsActive: false,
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
          maximumAge: 30000,
        });
        return updateCoordinates(pos2);
      } catch (err2: any) {
        console.warn('Tier 2 location request failed:', err2.message);
        const isPermDenied = err2.code === 1;
        activeLiveGps = null;
        setGeoState({
          latitude: null,
          longitude: null,
          accuracy: null,
          isLoading: false,
          error: isPermDenied
            ? 'Location is not enabled. Please enable location permissions in browser settings.'
            : err2.message,
          permissionState: isPermDenied ? 'denied' : 'prompt',
          isGpsActive: false,
        });
        return null;
      }
    }
  }, [updateCoordinates]);

  // Query browser permission state and strictly synchronize
  // Track previous permission state to detect when user enables location
  const prevPermRef = useRef<'prompt' | 'granted' | 'denied' | 'unsupported'>(geoState.permissionState);

  // Query browser permission state and strictly synchronize
  useEffect(() => {
    if (!navigator.geolocation) {
      setGeoState((prev) => ({ ...prev, permissionState: 'unsupported', isGpsActive: false }));
      return;
    }

    let isMounted = true;

    const checkPermissionStatus = async () => {
      if (typeof navigator === 'undefined' || !('permissions' in navigator)) return;
      try {
        const result = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
        if (!isMounted) return;

        const wasDeniedOrPrompt = prevPermRef.current === 'denied' || prevPermRef.current === 'prompt';
        const isNowGranted = result.state === 'granted';

        prevPermRef.current = result.state as any;

        if (isNowGranted) {
          setGeoState((prev) => ({ ...prev, permissionState: 'granted' }));
          requestCoordinates();

          // If the user just turned on permission from a blocked state, trigger auto-reload
          if (wasDeniedOrPrompt && typeof window !== 'undefined') {
            const hasReloaded = sessionStorage.getItem('face_capture_auto_reloaded');
            if (!hasReloaded) {
              sessionStorage.setItem('face_capture_auto_reloaded', 'true');
              setTimeout(() => {
                window.location.reload();
              }, 400);
            }
          }
        } else {
          sessionStorage.removeItem('face_capture_auto_reloaded');
          activeLiveGps = null;
          setGeoState((prev) => ({
            ...prev,
            latitude: null,
            longitude: null,
            accuracy: null,
            permissionState: result.state as any,
            isGpsActive: false,
          }));
        }

        result.onchange = () => {
          if (!isMounted) return;
          checkPermissionStatus();
        };
      } catch {
        // Query unsupported (e.g. Safari iOS)
      }
    };

    checkPermissionStatus();

    // Re-check permission automatically when user switches back to this browser tab
    const handleVisibilityOrFocus = () => {
      checkPermissionStatus();
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      isMounted = false;
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, [requestCoordinates]);


  // When permission is granted, maintain background watch
  useEffect(() => {
    if (geoState.permissionState !== 'granted' || !navigator.geolocation) {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    try {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          updateCoordinates(pos);
        },
        (err) => {
          console.warn('Geolocation continuous watch notice:', err.message);
          if (err.code === 1) {
            activeLiveGps = null;
            setGeoState({
              latitude: null,
              longitude: null,
              accuracy: null,
              isLoading: false,
              error: 'Location access revoked by user.',
              permissionState: 'denied',
              isGpsActive: false,
            });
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

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [geoState.permissionState, updateCoordinates]);

  return {
    ...geoState,
    requestCoordinates,
    getLatestCoordinates: () => activeLiveGps,
  };
}



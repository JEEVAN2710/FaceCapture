import requestIp from 'request-ip';
import geoip from 'geoip-lite';
import NodeGeocoder from 'node-geocoder';
import * as geolib from 'geolib';
import http from 'http';
import https from 'https';
import { logger } from '../utils/logger';

export interface LocationMetadata {
  ipAddress: string;
  latitude: number | null;
  longitude: number | null;
  accuracyMeters: number | null;
  formattedAddress: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  country: string | null;
  ispName: string | null;
  isVpnOrProxy: boolean;
}

const geocoder = NodeGeocoder({
  provider: 'openstreetmap',
} as any);

export class LocationService {
  /**
   * Helper to fetch public IP if connection is local loopback (127.0.0.1 or ::1)
   */
  private static async getPublicIp(): Promise<string | null> {
    return new Promise((resolve) => {
      const req = https.get('https://api.ipify.org?format=json', { timeout: 3000 }, (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            resolve(parsed.ip || null);
          } catch {
            resolve(null);
          }
        });
      });
      req.on('error', () => resolve(null));
      req.on('timeout', () => {
        req.destroy();
        resolve(null);
      });
    });
  }

  /**
   * Helper to lookup IP ISP / Organization details from IP-API
   */
  private static async lookupIpDetails(ip: string): Promise<{ isp?: string; city?: string; region?: string; country?: string; lat?: number; lon?: number }> {
    return new Promise((resolve) => {
      // Local or private IPs
      if (ip === '127.0.0.1' || ip === '::1' || ip.startsWith('192.168.') || ip.startsWith('10.') || ip.startsWith('172.16.')) {
        resolve({});
        return;
      }

      const req = http.get(`http://ip-api.com/json/${ip}?fields=status,message,country,regionName,city,zip,lat,lon,isp,org`, { timeout: 3500 }, (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            if (json.status === 'success') {
              resolve({
                isp: json.isp || json.org,
                city: json.city,
                region: json.regionName,
                country: json.country,
                lat: json.lat,
                lon: json.lon,
              });
            } else {
              resolve({});
            }
          } catch {
            resolve({});
          }
        });
      });
      req.on('error', () => resolve({}));
      req.on('timeout', () => {
        req.destroy();
        resolve({});
      });
    });
  }

  /**
   * Helper to reverse-geocode exact device hardware GPS coordinates to street/locality address
   */
  private static async reverseGeocodeGps(lat: number, lon: number): Promise<{
    formattedAddress?: string;
    city?: string;
    state?: string;
    country?: string;
    postalCode?: string;
    suburb?: string;
    road?: string;
  } | null> {
    // 1. Try Nominatim OpenStreetMap with explicit User-Agent
    try {
      const nominatimRes = await new Promise<any>((resolve) => {
        const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`;
        const req = https.get(
          url,
          {
            headers: {
              'User-Agent': 'FaceCaptureKYC-Application/1.0 (support@facecapture.local)',
              Accept: 'application/json',
            },
            timeout: 3500,
          },
          (res) => {
            let data = '';
            res.on('data', (c) => (data += c));
            res.on('end', () => {
              try {
                resolve(JSON.parse(data));
              } catch {
                resolve(null);
              }
            });
          }
        );
        req.on('error', () => resolve(null));
        req.on('timeout', () => {
          req.destroy();
          resolve(null);
        });
      });

      if (nominatimRes && nominatimRes.address) {
        const addr = nominatimRes.address;
        const road = addr.road || addr.pedestrian || addr.street || '';
        const suburb = addr.suburb || addr.neighbourhood || addr.residential || addr.subdistrict || '';
        const city = addr.city || addr.town || addr.village || addr.county || addr.state_district || '';
        const state = addr.state || '';
        const country = addr.country || '';
        const postalCode = addr.postcode || '';
        const formattedAddress =
          nominatimRes.display_name ||
          [road, suburb, city, state, postalCode, country].filter(Boolean).join(', ');

        return {
          formattedAddress,
          city: city || undefined,
          state: state || undefined,
          country: country || undefined,
          postalCode: postalCode || undefined,
          suburb: suburb || undefined,
          road: road || undefined,
        };
      }
    } catch (err: any) {
      logger.warn(`Nominatim reverse geocode notice: ${err.message}`);
    }

    // 2. Fallback to BigDataCloud reverse geocoding API
    try {
      const bdcRes = await new Promise<any>((resolve) => {
        const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`;
        const req = https.get(url, { timeout: 3500 }, (res) => {
          let data = '';
          res.on('data', (c) => (data += c));
          res.on('end', () => {
            try {
              resolve(JSON.parse(data));
            } catch {
              resolve(null);
            }
          });
        });
        req.on('error', () => resolve(null));
        req.on('timeout', () => {
          req.destroy();
          resolve(null);
        });
      });

      if (bdcRes && (bdcRes.locality || bdcRes.city)) {
        const locality = bdcRes.locality || bdcRes.city || '';
        const city = bdcRes.city || bdcRes.principalSubdivision || '';
        const state = bdcRes.principalSubdivision || '';
        const country = bdcRes.countryName || '';
        const postalCode = bdcRes.postcode || '';
        const formattedAddress = [locality, city, state, postalCode, country].filter(Boolean).join(', ');

        return {
          formattedAddress,
          city: locality || city || undefined,
          state: state || undefined,
          country: country || undefined,
          postalCode: postalCode || undefined,
        };
      }
    } catch (err: any) {
      logger.warn(`BigDataCloud reverse geocode notice: ${err.message}`);
    }

    // 3. Fallback to NodeGeocoder
    try {
      const geoResults = await geocoder.reverse({ lat, lon });
      if (geoResults && geoResults.length > 0) {
        const first = geoResults[0];
        return {
          formattedAddress: first.formattedAddress || undefined,
          city: first.city || undefined,
          state: first.state || undefined,
          country: first.country || undefined,
          postalCode: first.zipcode || undefined,
        };
      }
    } catch (err: any) {
      logger.warn(`NodeGeocoder fallback notice: ${err.message}`);
    }

    return null;
  }

  /**
   * Resolve complete client IP, GPS coordinates, reverse-geocoded address and VPN checks
   */
  public static async resolveLocation(
    req: any,
    clientGps?: { latitude?: number; longitude?: number; accuracy?: number }
  ): Promise<LocationMetadata> {
    let rawIp = requestIp.getClientIp(req) || req.ip || '127.0.0.1';

    // Normalize IPv6 mapped IPv4
    if (rawIp.startsWith('::ffff:')) {
      rawIp = rawIp.replace('::ffff:', '');
    }

    // If local test environment, detect actual outbound public IP
    let resolvedIp = rawIp;
    if (rawIp === '127.0.0.1' || rawIp === '::1' || rawIp.startsWith('192.168.')) {
      const publicIp = await this.getPublicIp();
      if (publicIp) {
        resolvedIp = publicIp;
      }
    }

    // 1. IP Lookup (Local geoip-lite + external ISP enrichment)
    const localGeo = geoip.lookup(resolvedIp);
    const ipDetails = await this.lookupIpDetails(resolvedIp);

    const ispName = ipDetails.isp || (localGeo ? 'Local ISP Gateway' : 'Broadband / Cellular');
    let city = ipDetails.city || localGeo?.city || null;
    let state = ipDetails.region || localGeo?.region || null;
    let country = ipDetails.country || localGeo?.country || 'India';
    let postalCode: string | null = null;
    let formattedAddress: string | null = null;

    const lat = clientGps?.latitude !== undefined && clientGps.latitude !== null && !isNaN(Number(clientGps.latitude))
      ? Number(clientGps.latitude)
      : null;
    const lon = clientGps?.longitude !== undefined && clientGps.longitude !== null && !isNaN(Number(clientGps.longitude))
      ? Number(clientGps.longitude)
      : null;
    const accuracy = clientGps?.accuracy !== undefined && clientGps.accuracy !== null && !isNaN(Number(clientGps.accuracy))
      ? Math.round(Number(clientGps.accuracy))
      : null;

    // 2. Reverse Geocode Exact Hardware GPS if available
    if (lat !== null && lon !== null) {
      logger.info(`🛰️ Exact device GPS received from client: (${lat}, ${lon}) ±${accuracy}m. Resolving street address...`);
      const gpsResolved = await this.reverseGeocodeGps(lat, lon);
      if (gpsResolved) {
        formattedAddress = gpsResolved.formattedAddress || formattedAddress;
        city = gpsResolved.city || city;
        state = gpsResolved.state || state;
        country = gpsResolved.country || country;
        postalCode = gpsResolved.postalCode || postalCode;
      }
    }

    // If GPS wasn't provided or reverse geocode failed, construct fallback from IP location
    if (!formattedAddress && city) {
      formattedAddress = `${city}, ${state || ''}, ${country}`.replace(', ,', ',');
    }

    // 3. Fraud / VPN / Proxy Check
    let isVpnOrProxy = false;
    const ipLat = ipDetails.lat || localGeo?.ll?.[0];
    const ipLon = ipDetails.lon || localGeo?.ll?.[1];

    if (lat !== null && lon !== null && ipLat !== undefined && ipLon !== undefined) {
      try {
        const distanceKm =
          geolib.getDistance(
            { latitude: lat, longitude: lon },
            { latitude: ipLat, longitude: ipLon }
          ) / 1000;

        // Discrepancy > 400 km indicates VPN routing or spoofed GPS
        if (distanceKm > 400) {
          isVpnOrProxy = true;
          logger.warn(`⚠️ Location mismatch detected: Device GPS and ISP IP are ${Math.round(distanceKm)} km apart (Flagged as potential VPN/Mock Location)`);
        }
      } catch (err: any) {
        logger.warn(`Distance calculation notice: ${err.message}`);
      }
    }

    logger.info(`📍 Geolocation resolved for capture: IP=${resolvedIp}, City=${city}, GPS=(${lat}, ${lon}), Address="${formattedAddress?.substring(0, 60)}..."`);

    return {
      ipAddress: resolvedIp,
      latitude: lat,
      longitude: lon,
      accuracyMeters: accuracy,
      formattedAddress,
      city,
      state,
      postalCode,
      country,
      ispName,
      isVpnOrProxy,
    };
  }
}

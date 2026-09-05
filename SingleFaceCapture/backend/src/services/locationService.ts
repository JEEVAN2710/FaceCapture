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

    const lat = clientGps?.latitude ? Number(clientGps.latitude) : null;
    const lon = clientGps?.longitude ? Number(clientGps.longitude) : null;
    const accuracy = clientGps?.accuracy ? Math.round(Number(clientGps.accuracy)) : null;

    // 2. Reverse Geocode Hardware GPS if available
    if (lat !== null && lon !== null && !isNaN(lat) && !isNaN(lon)) {
      try {
        const geoResults = await geocoder.reverse({ lat, lon });
        if (geoResults && geoResults.length > 0) {
          const first = geoResults[0];
          formattedAddress = first.formattedAddress || null;
          city = first.city || city;
          state = first.state || state;
          country = first.country || country;
          postalCode = first.zipcode || null;
        }
      } catch (err: any) {
        logger.warn(`Reverse geocoding warning: ${err.message}`);
      }
    }

    // If GPS wasn't provided, construct fallback from IP location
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
          logger.warn(`⚠️ Location mismatch detected: GPS and IP are ${Math.round(distanceKm)} km apart (Flagged as potential VPN/Mock Location)`);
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

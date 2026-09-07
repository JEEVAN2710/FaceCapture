import requestIp from 'request-ip';
import geoip from 'geoip-lite';
import NodeGeocoder from 'node-geocoder';
import * as geolib from 'geolib';
import http from 'http';
import https from 'https';
import { logger } from '../utils/logger';
import { isAccurateLocationEnabled } from '../config/appConfig';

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
   * Helper to clean, order, and deduplicate address components for clean human readability
   */
  private static formatCleanAddress(components: {
    premise?: string;
    road?: string;
    suburb?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  }): string {
    const rawParts = [
      components.premise,
      components.road,
      components.suburb,
      components.city,
      components.state,
      components.postalCode ? `PIN: ${components.postalCode}` : undefined,
      components.country,
    ].filter(Boolean) as string[];

    const cleaned: string[] = [];
    for (const part of rawParts) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const lower = trimmed.toLowerCase();
      // Skip redundant administrative substrings (e.g. if 'Pune' is already present, skip 'Pune District')
      const isRedundant = cleaned.some(
        (existing) =>
          existing.toLowerCase() === lower ||
          (existing.length > 3 && lower.includes(existing.toLowerCase()) && lower.includes('district')) ||
          (existing.length > 3 && lower.includes(existing.toLowerCase()) && lower.includes('subdistrict')) ||
          (existing.length > 3 && lower.includes(existing.toLowerCase()) && lower.includes('taluka'))
      );
      if (!isRedundant) {
        cleaned.push(trimmed);
      }
    }

    return cleaned.join(', ');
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
    // 1. Try Photon (Fast Elasticsearch OpenStreetMap Reverse Geocoder ~300ms)
    try {
      const photonRes = await new Promise<any>((resolve) => {
        const url = `https://photon.komoot.io/reverse?lat=${lat}&lon=${lon}`;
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

      if (photonRes && photonRes.features && photonRes.features.length > 0) {
        const p = photonRes.features[0].properties;
        const premise = (p.name && p.name !== p.street && p.name !== p.city) ? p.name : (p.housenumber ? `No. ${p.housenumber}` : undefined);
        const road = p.street || undefined;
        const suburb = p.district || p.locality || undefined;
        const city = p.city || p.town || p.county || undefined;
        const state = p.state || undefined;
        const country = p.country || 'India';
        const postalCode = p.postcode || undefined;

        const formattedAddress = this.formatCleanAddress({
          premise,
          road,
          suburb,
          city,
          state,
          postalCode,
          country,
        });

        if (formattedAddress && (road || suburb || city)) {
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
      }
    } catch (err: any) {
      logger.warn(`Photon reverse geocode notice: ${err.message}`);
    }

    // 2. Try Nominatim OpenStreetMap (High Precision Level 18 with explicit User-Agent)
    try {
      const nominatimRes = await new Promise<any>((resolve) => {
        const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`;
        const req = https.get(
          url,
          {
            headers: {
              'User-Agent': 'FaceCaptureKYC-Application/1.0 (support@facecapture.local)',
              Accept: 'application/json',
            },
            timeout: 5000,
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
        const premise = addr.amenity || addr.building || addr.shop || addr.office || addr.house_name || addr.house_number || undefined;
        const road = addr.road || addr.street || addr.pedestrian || addr.residential || undefined;
        const suburb = addr.suburb || addr.neighbourhood || addr.quarter || addr.subdistrict || undefined;
        const city = addr.city || addr.town || addr.village || addr.municipality || addr.city_district || addr.state_district || undefined;
        const state = addr.state || undefined;
        const country = addr.country || 'India';
        const postalCode = addr.postcode || undefined;

        const formattedAddress = this.formatCleanAddress({
          premise,
          road,
          suburb,
          city,
          state,
          postalCode,
          country,
        });

        return {
          formattedAddress: formattedAddress || nominatimRes.display_name,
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

    // 3. Fallback to BigDataCloud reverse geocoding API
    try {
      const bdcRes = await new Promise<any>((resolve) => {
        const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`;
        const req = https.get(url, { timeout: 4000 }, (res) => {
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
        const locality = bdcRes.locality || undefined;
        const city = bdcRes.city || bdcRes.principalSubdivision || undefined;
        const state = bdcRes.principalSubdivision || undefined;
        const country = bdcRes.countryName || 'India';
        const postalCode = bdcRes.postcode || undefined;

        const formattedAddress = this.formatCleanAddress({
          suburb: locality,
          city,
          state,
          postalCode,
          country,
        });

        return {
          formattedAddress,
          city: city || locality || undefined,
          state: state || undefined,
          country: country || undefined,
          postalCode: postalCode || undefined,
        };
      }
    } catch (err: any) {
      logger.warn(`BigDataCloud reverse geocode notice: ${err.message}`);
    }

    // 4. Fallback to NodeGeocoder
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

    // If Accurate Location & GPS Audit is DISABLED in .env
    const isLocationEnabled = isAccurateLocationEnabled();
    if (!isLocationEnabled) {
      logger.info('⚡ Accurate Device GPS & Location Audit is DISABLED by configuration (IS_ACCURATE_LOCATION_ENABLED=false)');
      return {
        ipAddress: resolvedIp,
        latitude: null,
        longitude: null,
        accuracyMeters: null,
        formattedAddress: 'Location Audit Disabled by Config',
        city: 'Local',
        state: null,
        postalCode: null,
        country: 'India',
        ispName: 'Local Network',
        isVpnOrProxy: false,
      };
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

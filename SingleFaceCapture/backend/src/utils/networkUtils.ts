import os from 'os';

/**
 * Get the local IPv4 network address (e.g. 192.168.1.15) for cross-device mobile connections
 */
export function getLocalNetworkIp(): string {
  const interfaces = os.networkInterfaces();
  
  for (const name of Object.keys(interfaces)) {
    const ifaceList = interfaces[name];
    if (!ifaceList) continue;

    for (const iface of ifaceList) {
      // Look for IPv4, non-internal (not 127.0.0.1) addresses
      if (iface.family === 'IPv4' && !iface.internal) {
        // Prefer common Wi-Fi / Ethernet standard private network ranges (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
        if (
          iface.address.startsWith('192.168.') ||
          iface.address.startsWith('10.') ||
          iface.address.startsWith('172.')
        ) {
          return iface.address;
        }
      }
    }
  }

  // Fallback to loopback
  return 'localhost';
}

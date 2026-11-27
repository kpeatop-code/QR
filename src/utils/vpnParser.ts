import QRCode from 'qrcode';
import type { VpnProfile } from '../types/vpn';

const SUPPORTED_SCHEMES = ['vless://', 'vmess://', 'trojan://', 'ss://', 'hy2://', 'hysteria2://', 'happ://'];

function extractScheme(line: string): string | null {
  const lower = line.toLowerCase();
  for (const scheme of SUPPORTED_SCHEMES) {
    if (lower.startsWith(scheme)) {
      return scheme.replace('://', '').toUpperCase();
    }
  }
  return null;
}

function parseLinkDetails(link: string, fallbackIndex: number): Omit<VpnProfile, 'id' | 'index' | 'name' | 'qrDataUrl'> {
  const protocol = extractScheme(link) ?? 'VPN';
  let tag = '';
  let uuid = '';
  let host = '';
  let port = '';
  let transport = '';
  let security = '';
  let sni = '';

  try {
    const hashIdx = link.indexOf('#');
    if (hashIdx !== -1) {
      tag = decodeURIComponent(link.slice(hashIdx + 1)).trim();
    }

    const withoutScheme = link.slice(link.indexOf('://') + 3, hashIdx !== -1 ? hashIdx : undefined);
    const [authorityAndUser, queryString = ''] = withoutScheme.split('?');
    const atIdx = authorityAndUser.indexOf('@');

    if (atIdx !== -1) {
      uuid = authorityAndUser.slice(0, atIdx);
      const hostPort = authorityAndUser.slice(atIdx + 1);
      const lastColon = hostPort.lastIndexOf(':');
      if (lastColon !== -1 && !hostPort.endsWith(']')) {
        host = hostPort.slice(0, lastColon);
        port = hostPort.slice(lastColon + 1);
      } else {
        host = hostPort;
      }
    }

    if (queryString) {
      const params = new URLSearchParams(queryString);
      transport = (params.get('type') || '').toUpperCase();
      security = params.get('security') || '';
      sni = params.get('sni') || '';
    }
  } catch {
    // Keep partial defaults if non-standard URI parameters exist
  }

  return {
    link,
    protocol,
    uuid,
    host,
    port,
    transport,
    security,
    sni,
    tag: tag || `user${fallbackIndex}`,
  };
}

export function parseVpnText(rawText: string): Omit<VpnProfile, 'qrDataUrl'>[] {
  const lines = rawText.split(/\r?\n/);
  const parsed: Omit<VpnProfile, 'qrDataUrl'>[] = [];
  let pendingLabel: string | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      continue;
    }

    if (extractScheme(line)) {
      const nextIndex = parsed.length + 1;
      const details = parseLinkDetails(line, nextIndex);
      const cleanPending = pendingLabel ? pendingLabel.replace(/:+$/, '').trim() : '';
      const tagName = details.tag.replace(/-XHTTP$|-gRPC$|-TCP$/i, '').trim();
      const name = cleanPending || tagName || `user${nextIndex}`;

      parsed.push({
        id: `${name}-${nextIndex}`,
        index: nextIndex,
        name,
        ...details,
      });
      pendingLabel = null;
    } else if (!line.startsWith('#')) {
      pendingLabel = line;
    }
  }

  return parsed;
}

export async function generateProfilesWithQr(rawText: string): Promise<VpnProfile[]> {
  const entries = parseVpnText(rawText);
  const profiles = await Promise.all(
    entries.map(async (entry) => {
      const qrDataUrl = await QRCode.toDataURL(entry.link, {
        width: 512,
        margin: 3,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#000000',
          light: '#ffffff',
        },
      });
      return {
        ...entry,
        qrDataUrl,
      };
    })
  );

  return profiles;
}

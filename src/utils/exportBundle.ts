import JSZip from 'jszip';
import type { VpnProfile } from '../types/vpn';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeFilename(name: string, fallbackIndex: number): string {
  const cleaned = name.replace(/[^a-zA-Z0-9а-яА-ЯёЁ_-]+/g, '_').replace(/^_+|_+$/g, '');
  return cleaned || `user${fallbackIndex}`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const anchor = document.createElement('a');
  anchor.href = dataUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export function buildOfflineHtml(profiles: VpnProfile[]): string {
  const cards = profiles
    .map((profile) => {
      const safeName = escapeHtml(profile.name);
      const safeTag = escapeHtml(profile.tag);
      const safeLink = escapeHtml(profile.link);
      const safeHost = escapeHtml(
        profile.host && profile.port ? `${profile.host}:${profile.port}` : profile.host
      );

      return `
      <article class="card">
        <div class="card-head">
          <h2>${safeName}</h2>
          <span class="meta">${safeTag}${safeHost ? ` · ${safeHost}` : ''}</span>
        </div>
        <div class="qr-box">
          <img src="${profile.qrDataUrl}" alt="QR ${safeName}" width="240" height="240" />
        </div>
        <div class="link-box">${safeLink}</div>
        <button type="button" class="copy-btn" data-link="${safeLink}">Копировать ссылку</button>
      </article>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>VPN QR-коды (${profiles.length})</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: #f8fafc;
      color: #0f172a;
    }
    header {
      max-width: 1200px;
      margin: 0 auto 24px;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 16px;
    }
    h1 { margin: 0; font-size: 20px; }
    .sub { color: #475569; font-size: 14px; }
    .grid {
      max-width: 1200px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 16px;
    }
    .card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 16px;
      break-inside: avoid;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .card-head h2 { margin: 0; font-size: 16px; }
    .meta { font-size: 12px; color: #64748b; font-family: ui-monospace, monospace; }
    .qr-box {
      background: #ffffff;
      border: 1px solid #f1f5f9;
      border-radius: 8px;
      padding: 8px;
      display: flex;
      justify-content: center;
    }
    .qr-box img { display: block; max-width: 100%; height: auto; }
    .link-box {
      font-family: ui-monospace, monospace;
      font-size: 11px;
      color: #334155;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 8px;
      word-break: break-all;
      max-height: 76px;
      overflow: auto;
    }
    .copy-btn {
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #0f172a;
      border-radius: 8px;
      padding: 8px 12px;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
    }
    .copy-btn:hover { background: #f1f5f9; }
    @media print {
      body { background: #ffffff; padding: 12px; }
      .copy-btn, .link-box { display: none; }
    }
  </style>
</head>
<body>
  <header>
    <h1>VPN QR-коды для подключения</h1>
    <span class="sub">Профилей: ${profiles.length} · Откройте в браузере и отсканируйте через Happ / v2rayNG / Streisand</span>
  </header>
  <main class="grid">
    ${cards}
  </main>
  <script>
    document.querySelectorAll('.copy-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var text = btn.getAttribute('data-link') || '';
        if (navigator.clipboard) {
          navigator.clipboard.writeText(text).then(function () {
            var prev = btn.textContent;
            btn.textContent = 'Скопировано';
            setTimeout(function () { btn.textContent = prev; }, 1500);
          });
        }
      });
    });
  </script>
</body>
</html>`;
}

export async function downloadOfflineHtml(profiles: VpnProfile[]): Promise<void> {
  const html = buildOfflineHtml(profiles);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  downloadBlob(blob, 'all_qr.html');
}

export async function downloadZipBundle(profiles: VpnProfile[]): Promise<void> {
  const zip = new JSZip();
  const pngFolder = zip.folder('qr_png');
  const usedNames = new Map<string, number>();

  for (const profile of profiles) {
    const baseName = sanitizeFilename(profile.name, profile.index);
    const seenCount = usedNames.get(baseName) ?? 0;
    usedNames.set(baseName, seenCount + 1);
    const uniqueName = seenCount === 0 ? baseName : `${baseName}_${seenCount + 1}`;

    const base64Data = profile.qrDataUrl.split(',')[1] || '';
    pngFolder?.file(`${uniqueName}.png`, base64Data, { base64: true });
  }

  zip.file('all_qr.html', buildOfflineHtml(profiles));
  const rawLinks = profiles.map((p) => `${p.name}:\n${p.link}`).join('\n\n');
  zip.file('vpn_links.txt', rawLinks);

  const blob = await zip.generateAsync({ type: 'blob' });
  downloadBlob(blob, `vpn_qr_${profiles.length}_users.zip`);
}

export interface VpnProfile {
  id: string;
  index: number;
  name: string;
  link: string;
  protocol: string;
  uuid: string;
  host: string;
  port: string;
  transport: string;
  security: string;
  sni: string;
  tag: string;
  qrDataUrl: string;
}

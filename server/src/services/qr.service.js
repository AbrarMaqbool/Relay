import QRCode from 'qrcode';
import { config } from '../config/env.js';
import { resolveJoinLinks } from '../utils/network.js';

export function createQrService({ appConfig = config } = {}) {
  return {
    async generateSessionQr({ sessionCode, reqProtocol = 'http', reqHost = '' }) {
      const { joinUrl, lanJoinUrl } = resolveJoinLinks({
        sessionCode,
        publicBaseUrl: appConfig.publicBaseUrl,
        reqProtocol,
        reqHost,
        port: appConfig.port,
      });

      const qrOptions = {
        errorCorrectionLevel: 'M',
        margin: 2,
        width: 240,
        color: {
          dark: '#202534',
          light: '#FFFFFF',
        },
      };

      const [qrSvg, qrDataUrl] = await Promise.all([
        QRCode.toString(joinUrl, { ...qrOptions, type: 'svg' }),
        QRCode.toDataURL(joinUrl, qrOptions),
      ]);

      return {
        code: sessionCode,
        joinUrl,
        lanJoinUrl,
        qrSvg,
        qrDataUrl,
      };
    },
  };
}

import { statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// `sharp` é opcional neste projeto: o script resolve de onde estiver instalado
// (devDependency local, ou um node_modules externo indicado por SHARP_PATH).
const require = createRequire(import.meta.url);
let sharp;
for (const candidate of [
  process.env.SHARP_PATH,
  'sharp',
  '/tmp/opencode/ogtool/node_modules/sharp',
].filter(Boolean)) {
  try {
    sharp = require(candidate);
    break;
  } catch {
    /* tenta o próximo */
  }
}
if (!sharp) {
  console.error('sharp não encontrado. Instale com: npm i -D sharp');
  process.exit(1);
}

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const HERO = `${ROOT}/src/assets/Footer_images/footer_bg.webp`;
const LOGO = `${ROOT}/src/assets/logo_imper_footer.webp`;
const OUT = `${ROOT}/public/og-image.jpg`;

const W = 1200;
const H = 630;

const NAVY = '#0e1f31';
const AMBER = '#c48a2a';
const AMBER_LIGHT = '#e8b45a';

// geometria do cartão do logo
const PAD = 16;
const logoMeta = await sharp(LOGO).metadata();
const logoW = 260;
const logoH = Math.round((logoW * logoMeta.height) / logoMeta.width);
const cardX = 70;
const cardY = 56;
const cardW = logoW + PAD * 2;
const cardH = logoH + PAD * 2;

const labelY = cardY + cardH + 64;
const h1aY = labelY + 62;
const h1bY = h1aY + 64;
const supportY = h1bY + 46;
const pillY = supportY + 30;
const pillH = 64;
const pillW = 540;

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="navy" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0"    stop-color="${NAVY}" stop-opacity="0.96"/>
      <stop offset="0.45" stop-color="${NAVY}" stop-opacity="0.86"/>
      <stop offset="1"    stop-color="#16324b" stop-opacity="0.42"/>
    </linearGradient>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0"   stop-color="#08131f" stop-opacity="0"/>
      <stop offset="0.6" stop-color="#08131f" stop-opacity="0.35"/>
      <stop offset="1"   stop-color="#08131f" stop-opacity="0.72"/>
    </linearGradient>
  </defs>

  <!-- camadas de legibilidade sobre a foto -->
  <rect width="${W}" height="${H}" fill="url(#navy)"/>
  <rect width="${W}" height="${H}" fill="url(#floor)"/>

  <!-- cartão do logo -->
  <rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="20" fill="#ffffff"/>
  <rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="20"
        fill="none" stroke="${AMBER}" stroke-opacity="0.55" stroke-width="3"/>

  <!-- rótulo -->
  <rect x="${cardX}" y="${labelY - 34}" width="66" height="5" rx="2.5" fill="${AMBER}"/>
  <text x="${cardX + 84}" y="${labelY}" font-family="Ubuntu, DejaVu Sans, sans-serif"
        font-size="24" font-weight="700" letter-spacing="5" fill="${AMBER_LIGHT}">
    POÇOS DE CALDAS · MG · SUL DE MINAS
  </text>

  <!-- headline -->
  <text x="${cardX}" y="${h1aY}" font-family="Ubuntu, DejaVu Sans, sans-serif"
        font-size="58" font-weight="700" fill="#ffffff">Proteja sua obra</text>
  <text x="${cardX}" y="${h1bY}" font-family="Ubuntu, DejaVu Sans, sans-serif"
        font-size="58" font-weight="700" fill="#ffffff">contra infiltrações</text>

  <!-- apoio / prova -->
  <text x="${cardX}" y="${supportY}" font-family="Ubuntu, DejaVu Sans, sans-serif"
        font-size="26" font-weight="400" fill="#dbe6f0">
    Diagnóstico técnico · mais de 30 anos de experiência
  </text>

  <!-- CTA -->
  <rect x="${cardX}" y="${pillY}" width="${pillW}" height="${pillH}" rx="${pillH / 2}" fill="${AMBER}"/>
  <text x="${cardX + pillW / 2}" y="${pillY + pillH / 2 + 11}" text-anchor="middle"
        font-family="Ubuntu, DejaVu Sans, sans-serif" font-size="30" font-weight="700"
        fill="#1a2a3a">Orçamento: (35) 99673-0651</text>

  <!-- rodapé -->
  <text x="${W - 70}" y="86" text-anchor="end"
        font-family="Ubuntu, DejaVu Sans, sans-serif" font-size="28" font-weight="500"
        fill="#ffffff" fill-opacity="0.92">www.imperpocos.com.br</text>

  <!-- moldura interna -->
  <rect x="18" y="18" width="${W - 36}" height="${H - 36}" rx="18"
        fill="none" stroke="${AMBER}" stroke-opacity="0.45" stroke-width="3"/>
</svg>`;

const base = await sharp(HERO)
  .resize(W, H, { fit: 'cover', position: 'attention' })
  .png()
  .toBuffer();

const logoPng = await sharp(LOGO)
  .resize(logoW, logoH, { fit: 'fill' })
  .png()
  .toBuffer();

await sharp(base)
  .composite([
    { input: Buffer.from(svg), top: 0, left: 0 },
    { input: logoPng, top: cardY + PAD, left: cardX + PAD },
  ])
  .jpeg({ quality: 88, mozjpeg: true })
  .toFile(OUT);

const out = await sharp(OUT).metadata();
console.log('gerado:', `${out.width}x${out.height}`, out.format, `${Math.round(statSync(OUT).size / 1024)} KB`);

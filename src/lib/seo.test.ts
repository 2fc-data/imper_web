import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { FAQ_ITEMS } from './faq';
import {
  BUSINESS,
  OG_IMAGE,
  PUBLIC_ROUTES,
  normalizePath,
  resolveSeo,
  SITE_URL,
} from './seo';

const read = (relative: string) =>
  readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');

const indexHtml = read('../../index.html');
const robotsTxt = read('../../public/robots.txt');
const sitemapXml = read('../../public/sitemap.xml');
const llmsTxt = read('../../public/llms.txt');

/** Extrai o JSON-LD de um script estático do index.html. */
function staticJsonLd(id: string): unknown[] {
  const match = indexHtml.match(
    new RegExp(`<script type="application/ld\\+json" id="${id}">([\\s\\S]*?)</script>`),
  );
  expect(match, `script #${id} ausente no index.html`).toBeTruthy();
  return JSON.parse(match![1]);
}

describe('normalizePath', () => {
  it('mantém a raiz como "/"', () => {
    expect(normalizePath('/')).toBe('/');
    expect(normalizePath('')).toBe('/');
  });

  it('remove barra final, query e hash', () => {
    expect(normalizePath('/servicos/')).toBe('/servicos');
    expect(normalizePath('/servicos?utm=x')).toBe('/servicos');
    expect(normalizePath('/contato/#faq')).toBe('/contato');
  });
});

describe('resolveSeo', () => {
  it('todas as rotas públicas são indexáveis e têm URL canônica própria', () => {
    for (const [path, seo] of Object.entries(PUBLIC_ROUTES)) {
      expect(seo.noindex, `${path} não deve ser noindex`).toBeFalsy();
      expect(seo.path).toBe(path);
      expect(seo.title.length).toBeLessThanOrEqual(65);
      expect(seo.description.length).toBeGreaterThanOrEqual(120);
      expect(seo.description.length).toBeLessThanOrEqual(165);
    }
  });

  it('padrão é noindex (rotas de backoffice nascem protegidas)', () => {
    for (const path of [
      '/painel',
      '/portal',
      '/obras',
      '/login',
      '/rbac',
      '/despesas-extras',
      '/rota-inexistente',
    ]) {
      const seo = resolveSeo(path);
      expect(seo.noindex, `${path} deveria ser noindex`).toBe(true);
    }
  });

  it('só as rotas do sitemap são indexáveis', () => {
    const sitemapPaths = [...sitemapXml.matchAll(/<loc>[^<]*?(\/[^/<]*)?<\/loc>/g)]
      .map((m) => m[1] ?? '/')
      .filter((p) => p !== undefined);
    expect(sitemapPaths.sort()).toEqual(Object.keys(PUBLIC_ROUTES).sort());
  });
});

describe('index.html — SEO estático (bots sem JavaScript)', () => {
  it('declara idioma, title, description, canonical e robots index', () => {
    expect(indexHtml).toContain('<html lang="pt-BR">');
    expect(indexHtml).toContain('<title>Imperpoços');
    expect(indexHtml).toContain('name="description"');
    expect(indexHtml).toContain('rel="canonical" href="https://www.imperpocos.com.br/"');
    expect(indexHtml).toMatch(/name="robots" content="index, follow/);
  });

  it('declara Open Graph e Twitter Card com URL absoluta', () => {
    expect(indexHtml).toContain('property="og:title"');
    expect(indexHtml).toContain('property="og:url" content="https://www.imperpocos.com.br/"');
    expect(indexHtml).toContain(`property="og:image" content="${OG_IMAGE}"`);
    expect(indexHtml).toContain('name="twitter:card" content="summary_large_image"');
  });

  it('JSON-LD estático contém Organization, WebSite e FAQPage', () => {
    const blocks = staticJsonLd('ld-static');
    const types = blocks.flatMap((b) => {
      const t = (b as { '@type': string | string[] })['@type'];
      return Array.isArray(t) ? t : [t];
    });
    expect(types).toContain('LocalBusiness');
    expect(types).toContain('WebSite');
    expect(types).toContain('FAQPage');
  });

  it('dados do negócio no JSON-LD batem com as constantes do código', () => {
    const org = staticJsonLd('ld-static').find(
      (b) => Array.isArray((b as { '@type': string[] })['@type'])
        && (b as { '@type': string[] })['@type'].includes('LocalBusiness'),
    ) as Record<string, unknown>;

    expect(org.name).toBe(BUSINESS.name);
    expect(org.taxID).toBe(BUSINESS.cnpj);
    expect(org.telephone).toBe(BUSINESS.telephone);
    expect(org.email).toBe(BUSINESS.email);
    expect((org.address as Record<string, string>).streetAddress).toBe(
      BUSINESS.streetAddress,
    );
    expect(org.url).toBe(`${SITE_URL}/`);
    expect(org.sameAs).toEqual([...BUSINESS.sameAs]);
  });

  it('FAQ estático do index.html está em sincronia com FAQ_ITEMS', () => {
    const faq = staticJsonLd('ld-static').find(
      (b) => (b as { '@type': string })['@type'] === 'FAQPage',
    ) as { mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }> };

    expect(faq.mainEntity).toHaveLength(FAQ_ITEMS.length);
    faq.mainEntity.forEach((entity, i) => {
      expect(entity.name).toBe(FAQ_ITEMS[i].question);
      expect(entity.acceptedAnswer.text).toBe(FAQ_ITEMS[i].answer);
    });
  });
});

describe('arquivos raiz (GEO)', () => {
  it('robots.txt libera crawlers de IA e referencia o sitemap', () => {
    for (const bot of [
      'GPTBot',
      'ChatGPT-User',
      'ClaudeBot',
      'PerplexityBot',
      'Google-Extended',
      'CCBot',
      'Bingbot',
    ]) {
      expect(robotsTxt, `bot ${bot} sem regra`).toContain(`User-agent: ${bot}`);
    }
    expect(robotsTxt).toContain('Sitemap: https://www.imperpocos.com.br/sitemap.xml');
    expect(robotsTxt).toContain('Disallow: /painel');
    expect(robotsTxt).toContain('Disallow: /portal');
  });

  it('sitemap.xml é XML válido e aponta apenas para rotas indexáveis', () => {
    expect(sitemapXml).toContain('<?xml version="1.0"');
    expect(sitemapXml).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
    const locs = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toHaveLength(Object.keys(PUBLIC_ROUTES).length);
    for (const loc of locs) expect(loc.startsWith(SITE_URL)).toBe(true);
  });

  it('llms.txt descreve o negócio e publica as páginas canônicas', () => {
    expect(llmsTxt).toContain('# Imperpoços');
    expect(llmsTxt).toContain(BUSINESS.cnpj);
    expect(llmsTxt).toContain(BUSINESS.email);
    expect(llmsTxt).toContain('https://www.imperpocos.com.br/servicos');
    expect(llmsTxt).toContain('Limitações');
  });
});

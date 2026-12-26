/**
 * Camada de SEO / GEO (otimização para buscadores generativos de IA).
 *
 * A aplicação é uma SPA (Vite + React Router): o `index.html` é o mesmo para
 * todas as rotas, então title, meta description, canonical, Open Graph,
 * robots e JSON-LD são gerenciados aqui em runtime.
 *
 * Princípios:
 *  - Padrão é `noindex`: só as rotas declaradas em PUBLIC_ROUTES são
 *    indexáveis. Uma rota nova de admin/portal nasce protegida.
 *  - Todo JSON-LD rota-específico é injetado no script `#ld-dynamic`;
 *    Organization e WebSite são estáticos no `index.html` para que bots que
 *    não executam JS ainda os leiam.
 *  - `FAQ_ITEMS` é a fonte única do FAQ (ver `src/lib/faq.ts`).
 */
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { FAQ_ITEMS } from './faq';
import { FACEBOOK_URL, INSTAGRAM_URL } from './landing';

export const SITE_URL = 'https://www.imperpocos.com.br';
export const SITE_NAME = 'Imperpoços';
export const OG_IMAGE = `${SITE_URL}/og-image.jpg`;

/** JSON-LD estático que vive no index.html (lido por bots sem JavaScript). */
export const STATIC_JSON_LD_ID = 'ld-static';
/** JSON-LD dinâmico por rota, gerenciado pelo usePageSeo. */
export const DYNAMIC_JSON_LD_ID = 'ld-dynamic';

export type JsonLd = Record<string, unknown>;

export type PageSeo = {
  /** Title tag da rota (≤ 60 caracteres ideais). */
  title: string;
  /** Meta description (140–160 caracteres ideais). */
  description: string;
  /** Caminho canônico, sem barra final (exceto raiz). */
  path: string;
  /** Quando true aplica `noindex, nofollow`. */
  noindex?: boolean;
  /** URL absoluta da imagem social (default: OG_IMAGE). */
  image?: string;
  /** JSON-LD adicional desta rota. */
  jsonLd?: JsonLd[];
};

export const BUSINESS = {
  name: SITE_NAME,
  legalName: 'Imperpoços',
  cnpj: '71.189.955/0001-87',
  url: SITE_URL,
  logo: `${SITE_URL}/favicon_imper.webp`,
  image: OG_IMAGE,
  telephone: '+553537211674',
  telephone2: '+553537222514',
  whatsapp: '+5535996730651',
  email: 'impershop@imperpocos.com.br',
  streetAddress: 'Rua São Paulo, 511',
  addressLocality: 'Poços de Caldas',
  addressRegion: 'MG',
  addressCountry: 'BR',
  areaServed: ['Poços de Caldas', 'Região Sul de Minas', 'Minas Gerais'],
  openingHours: [
    {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: [
        'Monday',
        'Tuesday',
        'Wednesday',
        'Thursday',
        'Friday',
      ],
      opens: '07:15',
      closes: '12:00',
    },
    {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: [
        'Monday',
        'Tuesday',
        'Wednesday',
        'Thursday',
        'Friday',
      ],
      opens: '13:00',
      closes: '17:00',
    },
  ],
  sameAs: [INSTAGRAM_URL, FACEBOOK_URL],
} as const;

/* ------------------------------------------------------------------ */
/* Schema.org                                                          */
/* ------------------------------------------------------------------ */

export function organizationSchema(): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': ['LocalBusiness', 'HomeAndConstructionBusiness'],
    '@id': `${SITE_URL}/#organizacao`,
    name: BUSINESS.name,
    legalName: BUSINESS.legalName,
    taxID: BUSINESS.cnpj,
    url: BUSINESS.url,
    logo: BUSINESS.logo,
    image: BUSINESS.image,
    description:
      'Impermeabilização de piscinas, lajes, coberturas, paredes e subsolos em Poços de Caldas/MG, com mais de 30 anos de experiência e atendimento na região Sul de Minas.',
    telephone: BUSINESS.telephone,
    email: BUSINESS.email,
    address: {
      '@type': 'PostalAddress',
      streetAddress: BUSINESS.streetAddress,
      addressLocality: BUSINESS.addressLocality,
      addressRegion: BUSINESS.addressRegion,
      addressCountry: BUSINESS.addressCountry,
    },
    areaServed: BUSINESS.areaServed.map((name) => ({ '@type': 'City', name })),
    openingHoursSpecification: BUSINESS.openingHours,
    sameAs: [...BUSINESS.sameAs],
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'atendimento e orçamentos',
      telephone: BUSINESS.whatsapp,
      email: BUSINESS.email,
      areaServed: 'BR',
      availableLanguage: 'Portuguese',
    },
  };
}

export function websiteSchema(): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    url: SITE_URL,
    name: SITE_NAME,
    inLanguage: 'pt-br',
    description:
      'Imperpoços — engenharia de impermeabilização em Poços de Caldas/MG.',
    publisher: { '@id': `${SITE_URL}/#organizacao` },
  };
}

export function faqSchema(): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ_ITEMS.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}

function breadcrumb(path: string, name: string): JsonLd {
  const items = [
    { '@type': 'ListItem', position: 1, name: 'Início', item: `${SITE_URL}/` },
  ];
  if (path !== '/') {
    items.push({
      '@type': 'ListItem',
      position: 2,
      name,
      item: `${SITE_URL}${path}`,
    });
  }
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items,
  };
}

function webPage(path: string, title: string, description: string): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': `${SITE_URL}${path}#pagina`,
    url: `${SITE_URL}${path}`,
    name: title,
    description,
    inLanguage: 'pt-br',
    isPartOf: { '@id': `${SITE_URL}/#website` },
    about: { '@id': `${SITE_URL}/#organizacao` },
  };
}

/* ------------------------------------------------------------------ */
/* Rotas indexáveis                                                    */
/* ------------------------------------------------------------------ */

const FAQ_PAGE_JSON_LD: JsonLd[] = [faqSchema()];

export const PUBLIC_ROUTES: Record<string, PageSeo> = {
  '/': {
    title: 'Imperpoços | Impermeabilização em Poços de Caldas/MG',
    description:
      'Impermeabilização de piscinas, lajes, coberturas e paredes em Poços de Caldas/MG. Mais de 30 anos de experiência e orçamento pelo WhatsApp (35) 99673-0651.',
    path: '/',
    jsonLd: FAQ_PAGE_JSON_LD,
  },
  '/servicos': {
    title: 'Especialidades de Impermeabilização | Imperpoços',
    description:
      'Especialidades da Imperpoços: piscinas, lajes, coberturas, paredes, subsolos e fissuras em Poços de Caldas/MG. Diagnóstico técnico antes da aplicação.',
    path: '/servicos',
    jsonLd: [],
  },
  '/como-trabalhamos': {
    title: 'Como Trabalhamos | Impermeabilização Imperpoços',
    description:
      'Diagnóstico técnico, preparação da superfície, aplicação profissional e teste de estanqueidade: as quatro etapas do processo da Imperpoços em Poços de Caldas/MG.',
    path: '/como-trabalhamos',
    jsonLd: [],
  },
  '/contato': {
    title: 'Contato e Orçamento de Impermeabilização | Imperpoços',
    description:
      'Fale com a Imperpoços: WhatsApp (35) 99673-0651, telefones (35) 3721-1674 e (35) 3722-2514, e-mail impershop@imperpocos.com.br. Centro, Poços de Caldas/MG.',
    path: '/contato',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'ContactPage',
        '@id': `${SITE_URL}/contato#pagina`,
        url: `${SITE_URL}/contato`,
        name: 'Contato e Orçamento de Impermeabilização | Imperpoços',
        inLanguage: 'pt-br',
        about: { '@id': `${SITE_URL}/#organizacao` },
        contactPoint: {
          '@type': 'ContactPoint',
          contactType: 'atendimento e orçamentos',
          telephone: BUSINESS.telephone,
          email: BUSINESS.email,
          areaServed: 'BR',
          availableLanguage: 'Portuguese',
        },
      },
    ],
  },
};

const DEFAULT_PAGE_SEO: PageSeo = {
  title: `${SITE_NAME} — Office`,
  description:
    'Acesso ao sistema de gestão da Imperpoços. Conteúdo restrito a usuários autenticados.',
  path: '/',
  noindex: true,
};

/** Normaliza o pathname: barra final removida, raiz mantida como "/". */
export function normalizePath(pathname: string): string {
  const clean = pathname.split('?')[0].split('#')[0];
  if (!clean || clean === '/') return '/';
  return clean.replace(/\/+$/, '');
}

export function resolveSeo(pathname: string): PageSeo {
  const path = normalizePath(pathname);
  const hit = PUBLIC_ROUTES[path];
  if (hit) return hit;
  return { ...DEFAULT_PAGE_SEO, path };
}

/* ------------------------------------------------------------------ */
/* Aplicação no <head>                                                 */
/* ------------------------------------------------------------------ */

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(
    `meta[${attr}="${key}"]`,
  );
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertJsonLd(id: string, data: JsonLd[]) {
  let el = document.getElementById(id) as HTMLScriptElement | null;
  if (!el) {
    el = document.createElement('script');
    el.id = id;
    el.type = 'application/ld+json';
    document.head.appendChild(el);
  }
  // JSON-LD múltiplos no mesmo script é válido (array de grafos).
  el.textContent = JSON.stringify(data);
}

function removeJsonLd(id: string) {
  document.getElementById(id)?.remove();
}

export function applySeo(config: PageSeo) {
  const url = `${SITE_URL}${config.path}`;
  const image = config.image ?? OG_IMAGE;
  const robots = config.noindex
    ? 'noindex, nofollow'
    : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

  document.title = config.title;
  upsertMeta('name', 'description', config.description);
  upsertMeta('name', 'robots', robots);
  upsertLink('canonical', url);

  upsertMeta('property', 'og:type', 'website');
  upsertMeta('property', 'og:site_name', SITE_NAME);
  upsertMeta('property', 'og:locale', 'pt_BR');
  upsertMeta('property', 'og:title', config.title);
  upsertMeta('property', 'og:description', config.description);
  upsertMeta('property', 'og:url', url);
  upsertMeta('property', 'og:image', image);
  upsertMeta('property', 'og:image:alt', config.title);

  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', config.title);
  upsertMeta('name', 'twitter:description', config.description);
  upsertMeta('name', 'twitter:image', image);

  const routeJsonLd: JsonLd[] = config.noindex
    ? []
    : [
        webPage(config.path, config.title, config.description),
        breadcrumb(config.path, config.title.split('|')[0].trim()),
        ...(config.jsonLd ?? []),
      ];

  if (routeJsonLd.length > 0) {
    upsertJsonLd(DYNAMIC_JSON_LD_ID, routeJsonLd);
  } else {
    removeJsonLd(DYNAMIC_JSON_LD_ID);
  }
}

/**
 * Aplica o SEO da rota atual. Montado uma única vez em App.tsx — o padrão é
 * noindex, então qualquer rota sem entrada em PUBLIC_ROUTES nasce protegida.
 */
export function PageSeo() {
  const { pathname } = useLocation();

  useEffect(() => {
    applySeo(resolveSeo(pathname));
  }, [pathname]);

  return null;
}

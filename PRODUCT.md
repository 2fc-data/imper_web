# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primário (site público, decisores de contratação):** dois públicos com peso igual, confirmados pelo cliente:
  1. **Proprietários e síndicos com infiltração existente** — mancha, vazamento ou dano em laje, piscina, cobertura, parede ou subsolo, em Poços de Caldas/MG e região Sul de Minas, procurando solução e orçamento.
  2. **Construtoras, engenheiros e especificadores em obra nova/reforma** — precisam especificar impermeabilização antes que a infiltração exista ("proteja sua obra").
- **Secundário (confirmado pelas rotas do app):** equipe interna que opera o **Office** (atendimentos, agendamentos, orçamentos, obras, compras, frota, EPIs, materiais, RBAC) e **clientes existentes** no **Portal** (dados, atendimentos, agendamentos, orçamentos, obras).

## Product Purpose

Um único produto web com três superfícies:

1. **Site público institucional** (`/`, `/servicos`, `/como-trabalhamos`, `/contato`) — gerar **leads de orçamento** (formulário + WhatsApp) e **visibilidade orgânica** (Google + buscadores de IA / GEO).
2. **Office** — sistema interno de gestão comercial e operacional da Imperpoços (pipeline de atendimentos/orçamentos, obras, catálogos, compras, frota, estoque, permissões).
3. **Portal** — autoatendimento do cliente: acompanhar dados, atendimentos, agendamentos, orçamentos e obras.

**Sucesso = leads + visibilidade**, confirmados pelo cliente como objetivos simultâneos do site público (leads são o fim, SEO/GEO é o meio de obtê-los sem pagar tráfego). No Office, sucesso é o funil comercial operado sem gargalo de primeira resposta.

## Positioning

Diferencial que um concorrente vizinho não copia honestamente (confirmado pelo cliente, combinado):

1. **30+ anos de especialização exclusiva em impermeabilização** na região — histórico e reputação local em Poços de Caldas/MG (copy vinculante: "mais de 30 anos").
2. **Método de engenharia:** identificar a **causa** do problema antes de indicar produto e técnica — postura técnica, não apenas aplicação ("Engenharia em Impermeabilização").

## Operating Context

- **Idioma/mercado:** pt-BR, Brasil; região Sul de Minas — Poços de Caldas/MG.
- **Domínio canônico:** `https://www.imperpocos.com.br`.
- **Backend:** API em `https://mediumturquoise-termite-620579.hostingersite.com/api` (Hostinger); front-end SPA ainda não publicado no domínio canônico; submissão no Google Search Console pendente.
- **Anti-robô:** Cloudflare Turnstile (site key via `VITE_TURNSTILE_SITE_KEY`; dev-bypass quando vazio).
- **Contatos operacionais (fatos vinculantes):** Rua São Paulo, 511 — Centro, Poços de Caldas/MG; CNPJ 71.189.955/0001-87; telefones (35) 3721-1674 / (35) 3722-2514; WhatsApp (35) 99673-0651; impershop@imperpocos.com.br.
- **Rituais de trabalho existentes:** audit SEO/GEO completo (Health 28→86), critique da área privada (26/40, `2026-12-15`) e audit do `LandingLayout` (`2026-11-13`) em `.impeccable/`.

## Capabilities and Constraints

- **SPA client-rendered (Vite + React 19 + React Router 7 + Tailwind 4):** SEO é feito por gerenciamento de head em runtime (`PageSeo` em `src/lib/seo.ts`) + assets estáticos em `public/`.
- **Indexação:** apenas `/`, `/servicos`, `/como-trabalhamos`, `/contato` são indexáveis; login, cadastro, painel, Office, Portal e rotas admin são `noindex` (default: qualquer rota fora de `PUBLIC_ROUTES` é `noindex`).
- **Fonte única de conteúdo:** `src/lib/faq.ts` alimenta o FAQ visível e os dois blocos JSON-LD `FAQPage` (teste de sincronização existe); rótulos de navegação em `NAV_LINKS` (`LandingLayout.tsx`) alimentam menu desktop, mobile e footer.
- **JSON-LD estático** em `index.html` (`#ld-static`) para bots sem JS; dinâmico em `#ld-dynamic`.
- **Imagem OG:** 1200×630 em `/og-image.jpg`, regenerável por `scripts/generate-og-image.mjs` (sharp fora do `package.json`, via `SHARP_PATH` ou `/tmp/opencode/ogtool`).
- **Office:** navegação por permissão (RBAC), dois modos de sidebar persistidos, contagem regressiva de sessão de 15 min, vocabulário de status pt-BR (`RASCUNHO`, `EM_APROVACAO`…), exportação PDF (jsPDF).
- **Qualidade:** `npm run lint` (ESLint), `npm run test` (Vitest, 377 testes), `npm run build` (`tsc -b && vite build`) — tudo verde é o gate.
- **Decidido:** buildPath de landing/showcase = `code-first` (registrado em `.impeccable/config.json`).
- **Em aberto:** nível formal de acessibilidade alvo (ex.: WCAG 2.2 AA) nunca foi declarado; front-end de produção ainda não publicado.

## Brand Commitments

- **Nome:** Imperpoços (domínio imperpocos.com.br; logo `src/assets/logo_imper.webp` e `logo_imper_footer.webp`; imagem de rodapé `Footer_images/footer_bg.webp`).
- **Assinatura:** "Engenharia em Impermeabilização".
- **Voz:** pt-BR, técnica e acessível; confiança de quem diagnostica antes de aplicar. Copy vinculante: "mais de 30 anos", endereço, CNPJ e telefones acima.
- **Presença social:** facebook.com/imperpocos e instagram.com/imperpocos.
- **Restrição de marca:** claims não podem inventar garantias, prazos, depoimentos ou números além dos confirmados.

## Evidence on Hand

- `src/lib/faq.ts` — 6 perguntas/respostas reais (impermeabilização, piscinas, lajes, prazos, atendimento), fonte do JSON-LD `FAQPage`.
- Copy de 30 anos em `src/lib/seo.ts`, `src/lib/landing.ts`, `src/lib/faq.ts`.
- `.impeccable/critique/2026-12-15T14-27-04Z__src-components-layout.md` — critique da área privada: **26/40**.
- `.impeccable/audit/2026-11-13T23-10-35Z__src-components-landing-landinglayout-tsx.md` — audit do header/menu.
- Assets de imagem: OG gerada, logos, footer bg; `public/` com `robots.txt`, `sitemap.xml`, `llms.txt`.
- **Ausências a não fabricar:** sem testimonials, cases, prêmios, imprensa ou números de desempenho no repositório.

## Product Principles

1. **Leads e visibilidade são a mesma decisão** — toda decisão de conteúdo do site público serve os dois objetivos ao mesmo tempo.
2. **Diagnóstico antes da solução** — a voz do produto sempre explica a causa antes de indicar o produto; é a posição, não um slogan.
3. **Duas audiências, um site** — reparo emergencial e especificação de obra nova têm peso igual em hierarquia e navegação.
4. **Área privada é produto** — Office e Portal recebem o mesmo padrão de acabamento e acessibilidade do site público.
5. **Verdade única, sincronizada** — conteúdo, schema JSON-LD e navegação saem de uma única fonte (teste de sincronização é gate de release).

## Accessibility & Inclusion

- **Já implementado no código:** navegação por teclado, `focus-gold` visível, focus trap + Escape nos diálogos, `role="status"`/`role="alert"` nos estados, `prefers-reduced-motion` respeitado.
- **Público com idade ampla** (proprietários/síndicos) → legibilidade e alvos de toque grandes são necessidade real, não desejo.
- **Em aberto:** nível formal de conformidade (ex.: WCAG 2.2 AA) nunca foi declarado pelo cliente — registrar como decisão pendente, não assumir.

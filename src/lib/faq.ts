/**
 * Fonte única de verdade das Perguntas Frequentes.
 *
 * O mesmo conteúdo alimenta:
 *  - a seção visível `FaqSection` (conteúdo para humanos e para o Google);
 *  - o JSON-LD `FAQPage` injetado em runtime pelo `usePageSeo`;
 *  - o JSON-LD `FAQPage` estático do `index.html` (para bots que NÃO executam
 *    JavaScript — a maioria dos crawlers de IA: GPTBot, ClaudeBot, PerplexityBot).
 *
 * O teste `src/lib/seo.test.ts` valida que o bloco estático do index.html não
 * divergiu deste arquivo. Se alterar aqui, atualize o index.html.
 */
export type FaqItem = {
  question: string;
  answer: string;
};

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'O que é impermeabilização e por que ela é necessária?',
    answer:
      'Impermeabilização é a aplicação de um sistema impermeável sobre lajes, piscinas, coberturas, paredes e subsolos para impedir a passagem de água. Sem ela, a infiltração mancha a pintura, corrói o concreto e compromete a estrutura. A Imperpoços atua há mais de 30 anos em Poços de Caldas/MG e identifica a causa do problema antes de indicar o produto e a técnica adequados.',
  },
  {
    question: 'Quanto custa uma impermeabilização?',
    answer:
      'O valor depende da área a ser impermeabilizada, do tipo de superfície — piscina, laje, subsolo ou parede — e do sistema indicado no diagnóstico técnico. Por isso o orçamento é montado por serviço: informe o tipo de superfície, a cidade e uma descrição do problema pelo WhatsApp (35) 99673-0651 ou pelo formulário de contato para receber a avaliação.',
  },
  {
    question: 'Qual a diferença entre impermeabilizar piscina, laje e parede?',
    answer:
      'Cada superfície exige um sistema distinto. Piscinas, decks e reservatórios precisam de revestimentos flexíveis que resistam à pressão da água; lajes, coberturas e beirais pedem proteção contra sol e chuva; paredes, subsolos e fundações exigem produtos de alta aderência e resistência a pressão hidrostática. As especialidades atendidas pela Imperpoços estão listadas na seção Nossas especialidades.',
  },
  {
    question: 'Como funciona o processo de trabalho da Imperpoços?',
    answer:
      'O processo tem quatro etapas: diagnóstico técnico do ponto de infiltração, preparação e regularização da superfície, aplicação com produtos de linha profissional e teste de estanqueidade com entrega e orientações de uso e manutenção. O cliente acompanha cada etapa e recebe os encaminhamentos pelos canais de atendimento.',
  },
  {
    question: 'Onde a Imperpoços atende e qual é o horário de funcionamento?',
    answer:
      'A sede fica na Rua São Paulo, 511 — Centro, Poços de Caldas/MG, com atendimento em toda a região Sul de Minas. Os telefones são (35) 3721-1674 e (35) 3722-2514, o WhatsApp é (35) 99673-0651 e o e-mail é impershop@imperpocos.com.br, de segunda a sexta-feira, das 07h15 às 12h e das 13h às 17h.',
  },
  {
    question: 'Como solicitar um orçamento de impermeabilização?',
    answer:
      'Solicite pelo formulário de contato, pelo WhatsApp ou pelos telefones fixos. Informe o tipo de superfície, a cidade e uma descrição do problema, de preferência com fotos, para receber uma avaliação inicial. A Imperpoços é regularizada sob o CNPJ 71.189.955/0001-87 e trabalha com diagnóstico antes da aplicação.',
  },
];

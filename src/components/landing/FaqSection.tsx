import { m, useInView } from 'framer-motion';
import { useRef } from 'react';
import { FAQ_ITEMS } from '../../lib/faq';
import { fadeUp, stagger, VIEWPORT } from '../../lib/motion';

/**
 * Perguntas frequentes (âncora `#faq`).
 *
 * Conteúdo estático e sempre visível (não é acordeão): é o que permite o
 * Google e os crawlers de IA extrairem a resposta completa. O mesmo texto é
 * publicado como JSON-LD `FAQPage` — ver `src/lib/faq.ts`.
 */
export function FaqSection() {
  const listRef = useRef<HTMLDivElement>(null);
  const inView = useInView(listRef, VIEWPORT);

  return (
    <section
      id="faq"
      aria-labelledby="faq-titulo"
      className="py-12 my-16 sm:py-16 sm:my-24"
    >
      <div className="mx-auto w-full max-w-[1400px] px-4">
        <h2
          id="faq-titulo"
          className="text-2xl font-bold tracking-tight sm:text-3xl font-serif text-foreground"
        >
          Perguntas frequentes
        </h2>
        <p className="mt-2 text-muted-foreground">
          Respostas diretas sobre impermeabilização, orçamento e atendimento.
        </p>

        <m.div
          ref={listRef}
          className="mt-8 grid gap-4 sm:grid-cols-2 sm:gap-6"
          variants={stagger(0.08)}
          initial="hidden"
          animate={inView ? 'visible' : 'hidden'}
        >
          {FAQ_ITEMS.map((item) => (
            <m.article
              key={item.question}
              variants={fadeUp}
              className="rounded-xl border bg-card p-5 transition-all hover:border-primary/40 hover-lift"
            >
              <h3 className="font-semibold text-foreground">{item.question}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {item.answer}
              </p>
            </m.article>
          ))}
        </m.div>
      </div>
    </section>
  );
}

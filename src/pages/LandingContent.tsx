import { FaqSection } from '../components/landing/FaqSection';
import ComoTrabalhamosPage from './ComoTrabalhamosPage';
import ContatoPage from './ContatoPage';
import HomePage from './HomePage';
import ServicosPage from './ServicosPage';

/**
 * Variante do conteúdo institucional por rota.
 *
 * As três rotas públicas (`/`, `/servicos`, `/como-trabalhamos`) já não
 * renderizam mais a mesma pilha de seções: cada URL tem conteúdo próprio e
 * um único `<h1>` (o heading principal recebe `titleAs="h1"`). Isso elimina
 * conteúdo duplicado entre URLs indexadas.
 */
export type LandingVariant = 'home' | 'servicos' | 'como-trabalhamos';

export default function LandingContent({
  variant = 'home',
}: {
  variant?: LandingVariant;
}) {
  if (variant === 'servicos') {
    return (
      <>
        <ServicosPage titleAs="h1" />
        <FaqSection />
        <ContatoPage />
      </>
    );
  }

  if (variant === 'como-trabalhamos') {
    return (
      <>
        <ComoTrabalhamosPage titleAs="h1" />
        <FaqSection />
        <ContatoPage />
      </>
    );
  }

  return (
    <>
      <HomePage />
      <ServicosPage />
      <ComoTrabalhamosPage />
      <FaqSection />
      <ContatoPage />
    </>
  );
}

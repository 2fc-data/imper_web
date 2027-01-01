import { Component, lazy, type ReactNode, Suspense, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import { LandingLayout } from './components/landing/LandingLayout';
import { AdminLayout } from './components/layout/AdminLayout';
import { PortalLayout } from './components/layout/PortalLayout';
import {
  AbastecimentosSidebar,
  AgendamentosSidebar,
  AtendimentosSidebar,
  CalendarioSidebar,
  CatalogosSidebar,
  ComprasSidebar,
  DashboardSidebar,
  EpisSidebar,
  EquipamentosSidebar,
  FrotaKmSidebar,
  FrotaSidebar,
  ManutencoesSidebar,
  ManutencoesVeiculosSidebar,
  MateriaisSidebar,
  ObrasSidebar,
  OrcamentosSidebar,
  RbacSidebar,
  RetiradaDeItensSidebar,
  ServicosSidebar,
  DespesasExtrasSidebar,
  UsuariosSidebar,
} from './components/layout/sidebarContent';
import { homeFor } from './lib/nav';
import { PageSeo } from './lib/seo';
import {
  COMPRAS_SLUG_PADRAO,
  comprasTipoPorSlug,
} from './lib/compras-tipos';

const ObrasAdminPage = lazy(() =>
  import('./pages/ObrasAdminPage').then((m) => ({ default: m.ObrasAdminPage })),
);
const ObraDetalhePage = lazy(() =>
  import('./pages/ObraDetalhePage').then((m) => ({ default: m.ObraDetalhePage })),
);
const ColaboradorTarefasPage = lazy(() => import('./pages/ColaboradorTarefasPage'));
const PortalObraDetalhePage = lazy(() => import('./pages/portal/PortalObraDetalhePage'));

const AgendamentosAdminPage = lazy(() =>
  import('./pages/AgendamentosAdminPage').then((m) => ({
    default: m.AgendamentosAdminPage,
  })),
);
const CalendarioPage = lazy(() =>
  import('./pages/CalendarioPage').then((m) => ({
    default: m.CalendarioPage,
  })),
);
type CalendarioView = import('./pages/CalendarioPage').CalendarioView;
const AtendimentosAdminPage = lazy(() =>
  import('./pages/AtendimentosAdminPage').then((m) => ({
    default: m.AtendimentosAdminPage,
  })),
);
const CatalogosPage = lazy(() =>
  import('./pages/CatalogosPage').then((m) => ({ default: m.CatalogosPage })),
);
const ComprasPage = lazy(() =>
  import('./pages/ComprasPage').then((m) => ({ default: m.ComprasPage })),
);
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const EpisAdminPage = lazy(() => import('./pages/EpisAdminPage'));
const EquipamentosAdminPage = lazy(
  () => import('./pages/EquipamentosAdminPage'),
);
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const LandingContent = lazy(() => import('./pages/LandingContent'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const ManutencoesAdminPage = lazy(() => import('./pages/ManutencoesAdminPage'));
const MateriaisAdminPage = lazy(() => import('./pages/MateriaisAdminPage'));
const DespesasExtrasAdminPage = lazy(
  () => import('./pages/DespesasExtrasAdminPage'),
);
const OrcamentoPage = lazy(() => import('./pages/OrcamentoPage'));
const OrcamentosAdminPage = lazy(() =>
  import('./pages/OrcamentosAdminPage').then((m) => ({
    default: m.OrcamentosAdminPage,
  })),
);
const PortalHomePage = lazy(() => import('./pages/portal/PortalHomePage'));
const PortalDadosPage = lazy(() => import('./pages/portal/PortalDadosPage'));
const PortalAtendimentosPage = lazy(
  () => import('./pages/portal/PortalAtendimentosPage'),
);
const PortalAtendimentoDetalhePage = lazy(
  () => import('./pages/portal/PortalAtendimentoDetalhePage'),
);
const PortalAgendamentosPage = lazy(
  () => import('./pages/portal/PortalAgendamentosPage'),
);
const PortalOrcamentosPage = lazy(
  () => import('./pages/portal/PortalOrcamentosPage'),
);
const PortalOrcamentoDetalhePage = lazy(
  () => import('./pages/portal/PortalOrcamentoDetalhePage'),
);
const PortalObrasPage = lazy(() => import('./pages/portal/PortalObrasPage'));
const RbacAdminPage = lazy(() => import('./pages/RbacAdminPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const ServicosAdminPage = lazy(() => import('./pages/ServicosAdminPage'));
const UsuariosPage = lazy(() => import('./pages/UsuariosPage'));
const VocabularioAdminPage = lazy(() =>
  import('./pages/VocabularioAdminPage').then((m) => ({
    default: m.default,
  })),
);
const RetiradaDeItensPage = lazy(() =>
  import('./pages/RetiradaDeItensPage').then((m) => ({
    default: m.RetiradaDeItensPage,
  })),
);
const ExecucaoDashboardPage = lazy(() =>
  import('./pages/ExecucaoDashboardPage').then((m) => ({
    default: m.ExecucaoDashboardPage,
  })),
);
const VeiculosAdminPage = lazy(() =>
  import('./pages/VeiculosAdminPage').then((m) => ({
    default: m.default,
  })),
);
const FrotaKmPage = lazy(() =>
  import('./pages/FrotaKmPage').then((m) => ({ default: m.default })),
);
const AbastecimentosPage = lazy(() =>
  import('./pages/AbastecimentosPage').then((m) => ({
    default: m.default,
  })),
);
const ManutencoesVeiculosPage = lazy(() =>
  import('./pages/ManutencoesVeiculosPage').then((m) => ({
    default: m.default,
  })),
);

function PageFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center p-4" role="status" aria-live="polite">
      <span className="text-sm text-muted-foreground">Carregando...</span>
    </div>
  );
}

class ErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 p-4 text-center">
          <p className="text-sm text-destructive">Algo deu errado.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="text-sm text-primary underline hover:text-primary/80"
          >
            Recarregar
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function ProtectedLayout({
  children,
  requiredPermissions,
  onlyNoPermissions,
  sidebar,
}: {
  children: ReactNode;
  requiredPermissions?: string[];
  onlyNoPermissions?: boolean;
  sidebar?: ReactNode;
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-full items-center justify-center">
        <span className="text-sm text-muted-foreground">Carregando...</span>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  if (user.papeis.every((nome) => nome === 'CLIENTE')) {
    return <Navigate to="/portal" replace />;
  }

  if (onlyNoPermissions && user.permissoes.length > 0) {
    return <Navigate to={homeFor(user)} replace />;
  }

  if (
    requiredPermissions &&
    !requiredPermissions.some((p) => user.permissoes.includes(p))
  ) {
    return <Navigate to={homeFor(user)} replace />;
  }

  return <AdminLayout sidebar={sidebar}>{children}</AdminLayout>;
}

function UsuariosRoute() {
  const [searchParams] = useSearchParams();
  const initialView =
    (searchParams.get('view') as 'analises' | 'lista' | 'novo' | 'cargos') ||
    'lista';
  const [viewAtiva, setViewAtiva] = useState<
    'analises' | 'lista' | 'novo' | 'cargos'
  >(initialView);

  useEffect(() => {
    const v = searchParams.get('view') as
      | 'analises'
      | 'lista'
      | 'novo'
      | 'cargos'
      | null;
    if (v) {
      setViewAtiva(v);
    }
  }, [searchParams]);

  return (
    <ProtectedLayout
      requiredPermissions={[
        'criar_usuario',
        'editar_usuario',
        'definir_perfil',
        'excluir_usuario',
        'ativar_usuario',
        'resetar_senha_usuario',
      ]}
      sidebar={
        <UsuariosSidebar viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
      }
    >
      <UsuariosPage viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
    </ProtectedLayout>
  );
}

function AtendimentosRoute() {
  const [viewAtiva, setViewAtiva] = useState<'analises' | 'lista' | 'novo'>(
    'lista',
  );

  return (
    <ProtectedLayout
      requiredPermissions={['criar_atendimento', 'editar_atendimento']}
      sidebar={
        <AtendimentosSidebar viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
      }
    >
      <AtendimentosAdminPage initialView={viewAtiva} onNavegar={setViewAtiva} />
    </ProtectedLayout>
  );
}

function AgendamentosRoute() {
  const [viewAtiva, setViewAtiva] = useState<'analises' | 'lista' | 'novo'>(
    'lista',
  );

  return (
    <ProtectedLayout
      requiredPermissions={['criar_atendimento', 'editar_atendimento']}
      sidebar={
        <AgendamentosSidebar viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
      }
    >
      <AgendamentosAdminPage initialView={viewAtiva} onNavegar={setViewAtiva} />
    </ProtectedLayout>
  );
}

function CalendarioRoute() {
  const [viewAtiva, setViewAtiva] = useState<CalendarioView>('calendario');

  return (
    <ProtectedLayout
      requiredPermissions={['criar_atendimento', 'editar_atendimento']}
      sidebar={
        <CalendarioSidebar viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
      }
    >
      <CalendarioPage viewAtiva={viewAtiva} />
    </ProtectedLayout>
  );
}

function OrcamentosRoute() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [atendimentoInicial] = useState<number | null>(() => {
    const raw = searchParams.get('atendimentoId');
    const n = raw ? Number(raw) : Number.NaN;
    return Number.isFinite(n) && n > 0 ? n : null;
  });
  // "novo" sem atendimento é URL órfã (o botão de sidebar foi removido):
  // normaliza na origem, pois o efeito de sync abaixo roda depois do guard
  // da página e o sobrescreveria.
  const normalizarView = (
    v: 'analises' | 'lista' | 'novo' | null,
  ): 'analises' | 'lista' | 'novo' => {
    if (v === 'novo' && atendimentoInicial == null) return 'lista';
    return v ?? 'lista';
  };
  const [viewAtiva, setViewAtiva] = useState<'analises' | 'lista' | 'novo'>(
    normalizarView(
      searchParams.get('view') as 'analises' | 'lista' | 'novo' | null,
    ),
  );

  useEffect(() => {
    const v = searchParams.get('view') as 'analises' | 'lista' | 'novo' | null;
    if (v) setViewAtiva(v === 'novo' && atendimentoInicial == null ? 'lista' : v);
  }, [searchParams, atendimentoInicial]);

  // consome os params de origem (ex.: "Planejar orçamento" do agendamento)
  // uma única vez, para reabrir o wizard pela sidebar sem dados presos.
  useEffect(() => {
    if (searchParams.has('view') || searchParams.has('atendimentoId')) {
      const resto = new URLSearchParams(searchParams);
      resto.delete('view');
      resto.delete('atendimentoId');
      setSearchParams(resto, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  return (
    <ProtectedLayout
      requiredPermissions={['ver_financeiro']}
      sidebar={
        <OrcamentosSidebar viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
      }
    >
      <OrcamentosAdminPage
        initialView={viewAtiva}
        onNavegar={setViewAtiva}
        atendimentoInicial={atendimentoInicial}
      />
    </ProtectedLayout>
  );
}

function ComprasRoute() {
  const { tipo: slug } = useParams();
  const def = comprasTipoPorSlug(slug);

  if (!def) {
    return <Navigate to={`/compras/${COMPRAS_SLUG_PADRAO}`} replace />;
  }

  return (
    <ProtectedLayout
      requiredPermissions={def.permissoes}
      sidebar={<ComprasSidebar tipoAtivo={def.slug} />}
    >
      <ComprasPage tipo={def.tipo} titulo={def.titulo} />
    </ProtectedLayout>
  );
}

function EquipamentosRoute() {
  const [viewAtiva, setViewAtiva] = useState<
    'analises' | 'lista' | 'novo'
  >('lista');

  return (
    <ProtectedLayout
      requiredPermissions={[
        'gerenciar_estoque',
        'gerenciar_equipamentos',
        'criar_lista_compras',
      ]}
      sidebar={
        <EquipamentosSidebar viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
      }
    >
      <EquipamentosAdminPage viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
    </ProtectedLayout>
  );
}

function ManutencoesRoute() {
  const [viewAtiva, setViewAtiva] = useState<'analises' | 'lista' | 'novo'>(
    'lista',
  );

  return (
    <ProtectedLayout
      requiredPermissions={['gerenciar_equipamentos']}
      sidebar={
        <ManutencoesSidebar viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
      }
    >
      <ManutencoesAdminPage viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
    </ProtectedLayout>
  );
}

function VeiculosRoute() {
  const [view, setView] = useState<'analises' | 'lista' | 'novo'>('lista');
  return (
    <ProtectedLayout
      requiredPermissions={[
        'visualizar_frota',
        'registrar_km_frota',
        'gerenciar_frota',
      ]}
      sidebar={<FrotaSidebar viewAtiva={view} onNavegar={setView} />}
    >
      <VeiculosAdminPage view={view} onViewChange={setView} />
    </ProtectedLayout>
  );
}

function FrotaKmRoute() {
  const [viewAtiva, setViewAtiva] = useState<'analises' | 'lista'>('lista');
  const [listaResetKey, setListaResetKey] = useState(0);
  return (
    <ProtectedLayout
      requiredPermissions={[
        'visualizar_frota',
        'registrar_km_frota',
        'gerenciar_frota',
      ]}
      sidebar={
        <FrotaKmSidebar
          viewAtiva={viewAtiva}
          onNavegar={(view) => {
            setViewAtiva(view);
            if (view === 'lista') setListaResetKey((k) => k + 1);
          }}
        />
      }
    >
      <FrotaKmPage
        viewAtiva={viewAtiva}
        onNavegar={setViewAtiva}
        listaResetKey={listaResetKey}
      />
    </ProtectedLayout>
  );
}

function AbastecimentosRoute() {
  const [viewAtiva, setViewAtiva] = useState<
    'analises' | 'lista' | 'novo'
  >('lista');
  return (
    <ProtectedLayout
      requiredPermissions={['visualizar_frota', 'gerenciar_frota']}
      sidebar={
        <AbastecimentosSidebar
          viewAtiva={viewAtiva}
          onNavegar={setViewAtiva}
        />
      }
    >
      <AbastecimentosPage viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
    </ProtectedLayout>
  );
}

function ManutencoesVeiculosRoute() {
  const [viewAtiva, setViewAtiva] = useState<
    'analises' | 'lista' | 'novo'
  >('lista');
  return (
    <ProtectedLayout
      requiredPermissions={['visualizar_frota', 'gerenciar_frota']}
      sidebar={
        <ManutencoesVeiculosSidebar
          viewAtiva={viewAtiva}
          onNavegar={setViewAtiva}
        />
      }
    >
      <ManutencoesVeiculosPage viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
    </ProtectedLayout>
  );
}

function EpisRoute() {
  const [viewAtiva, setViewAtiva] = useState<
    'analises' | 'lista' | 'novo'
  >('lista');

  return (
    <ProtectedLayout
      requiredPermissions={[
        'gerenciar_epis',
        'gerenciar_estoque',
        'criar_lista_compras',
      ]}
      sidebar={<EpisSidebar viewAtiva={viewAtiva} onNavegar={setViewAtiva} />}
    >
      <EpisAdminPage viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
    </ProtectedLayout>
  );
}

function MateriaisRoute() {
  const [viewAtiva, setViewAtiva] = useState<
    'analises' | 'lista' | 'novo'
  >('lista');

  return (
    <ProtectedLayout
      requiredPermissions={[
        'gerenciar_estoque',
        'criar_material',
        'entrada_estoque',
        'criar_lista_compras',
      ]}
      sidebar={
        <MateriaisSidebar viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
      }
    >
      <MateriaisAdminPage viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
    </ProtectedLayout>
  );
}

function DespesasExtrasRoute() {
  const [viewAtiva, setViewAtiva] = useState<
    'analises' | 'lista' | 'novo'
  >('lista');

  return (
    <ProtectedLayout
      requiredPermissions={[
        'gerenciar_estoque',
        'criar_lista_compras',
        'criar_material',
      ]}
      sidebar={
        <DespesasExtrasSidebar viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
      }
    >
      <DespesasExtrasAdminPage viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
    </ProtectedLayout>
  );
}

function CatalogosRoute() {
  const [viewAtiva, setViewAtiva] = useState<'lista' | 'novo'>('lista');
  return (
    <ProtectedLayout
      requiredPermissions={[
        'gerenciar_catalogo',
        'gerenciar_estoque',
        'gerenciar_equipamentos',
        'gerenciar_epis',
      ]}
      sidebar={
        <CatalogosSidebar viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
      }
    >
      <CatalogosPage viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
    </ProtectedLayout>
  );
}

function ServicosRoute() {
  const [viewAtiva, setViewAtiva] = useState<'analises' | 'lista' | 'novo'>(
    'lista',
  );

  return (
    <ProtectedLayout
      requiredPermissions={['criar_servico', 'editar_servico']}
      sidebar={
        <ServicosSidebar viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
      }
    >
      <ServicosAdminPage viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
    </ProtectedLayout>
  );
}

function RbacRoute() {
  const [viewAtiva, setViewAtiva] = useState<'papeis' | 'permissoes'>('papeis');

  return (
    <ProtectedLayout
      requiredPermissions={['gerenciar_papeis']}
      sidebar={<RbacSidebar viewAtiva={viewAtiva} onNavegar={setViewAtiva} />}
    >
      <RbacAdminPage viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
    </ProtectedLayout>
  );
}

function VocabularioRoute() {
  const [viewAtiva, setViewAtiva] = useState<
    'analises' | 'etapas' | 'termos' | 'sub-servicos'
  >('etapas');

  return (
    <ProtectedLayout
      requiredPermissions={['gerenciar_catalogo']}
      sidebar={
        <CatalogosSidebar
          variante="vocabulario"
          viewAtiva={viewAtiva}
          onNavegar={setViewAtiva}
        />
      }
    >
      <VocabularioAdminPage viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
    </ProtectedLayout>
  );
}

function RetiradaDeItensRoute() {
  const [viewAtiva, setViewAtiva] = useState<'analises' | 'lista'>('lista');

  return (
    <ProtectedLayout
      requiredPermissions={[
        'gerenciar_estoque',
        'gerenciar_equipamentos',
        'separar_item',
      ]}
      sidebar={
        <RetiradaDeItensSidebar
          viewAtiva={viewAtiva}
          onNavegar={setViewAtiva}
        />
      }
    >
      <RetiradaDeItensPage viewAtiva={viewAtiva} onNavegar={setViewAtiva} />
    </ProtectedLayout>
  );
}

function ExecucaoDashboardRoute() {
  return (
    <ProtectedLayout
      requiredPermissions={[
        'gerenciar_execucao',
        'criar_execucao',
        'iniciar_execucao',
        'editar_execucao',
      ]}
      sidebar={<DashboardSidebar />}
    >
      <ExecucaoDashboardPage viewAtiva="dashboard" />
    </ProtectedLayout>
  );
}

function ObrasRoute() {
  const [searchParams] = useSearchParams();
  const [viewAtiva, setViewAtiva] = useState<'analises' | 'lista' | 'novo'>(
    searchParams.get('aba') === 'analises' ? 'analises' : 'lista',
  );

  return (
    <ProtectedLayout
      requiredPermissions={['ver_obras']}
      sidebar={<ObrasSidebar viewAtiva={viewAtiva} onNavegar={setViewAtiva} />}
    >
      <ObrasAdminPage viewAtiva={viewAtiva} />
    </ProtectedLayout>
  );
}

function ObraDetalheRoute() {
  return (
    <ProtectedLayout requiredPermissions={['ver_obras']}>
      <ObraDetalhePage />
    </ProtectedLayout>
  );
}

function GuestsOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to={homeFor(user)} replace />;
  return <>{children}</>;
}

function CatchAllRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  return <Navigate to={user ? homeFor(user) : '/login'} replace />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageFallback />}>
        <PageSeo />
        <Routes>
          <Route
            path="/login"
            element={
              <GuestsOnly>
                <LoginPage />
              </GuestsOnly>
            }
          />
          <Route
            path="/cadastro"
            element={
              <GuestsOnly>
                <RegisterPage />
              </GuestsOnly>
            }
          />
          <Route
            path="/recuperar-senha"
            element={
              <GuestsOnly>
                <ForgotPasswordPage />
              </GuestsOnly>
            }
          />
          <Route
            path="/redefinir-senha"
            element={
              <GuestsOnly>
                <ResetPasswordPage />
              </GuestsOnly>
            }
          />
          <Route path="/colaborador/tarefas" element={<ColaboradorTarefasPage />} />
          <Route element={<UsuariosRoute />} path="/usuarios" />
          <Route element={<ServicosRoute />} path="/servicos-admin" />
          <Route element={<RbacRoute />} path="/rbac" />
          <Route
            element={
              <LandingLayout>
                <LandingContent />
              </LandingLayout>
            }
            path="/"
          />
          <Route
            element={
              <LandingLayout>
                <LandingContent variant="servicos" />
              </LandingLayout>
            }
            path="/servicos"
          />
          <Route
            element={
              <LandingLayout>
                <LandingContent variant="como-trabalhamos" />
              </LandingLayout>
            }
            path="/como-trabalhamos"
          />
          <Route
            element={
              <LandingLayout>
                <OrcamentoPage />
              </LandingLayout>
            }
            path="/contato"
          />
          <Route
            element={<Navigate to="/contato" replace />}
            path="/orcamento"
          />
          <Route
            path="/painel"
            element={
              <ProtectedLayout
                requiredPermissions={['ver_obras']}
                sidebar={<DashboardSidebar />}
              >
                <DashboardPage />
              </ProtectedLayout>
            }
          />
          <Route element={<AtendimentosRoute />} path="/atendimentos" />
          <Route element={<AgendamentosRoute />} path="/agendamentos" />
          <Route element={<CalendarioRoute />} path="/calendario" />
          <Route element={<OrcamentosRoute />} path="/orcamentos" />
          <Route element={<ObrasRoute />} path="/obras" />
          <Route element={<ObraDetalheRoute />} path="/obras/:id" />
          <Route element={<CatalogosRoute />} path="/catalogos" />
          <Route
            element={<VocabularioRoute />}
            path="/catalogos/etapas-de-obra"
          />
          <Route element={<CatalogosRoute />} path="/catalogos/:recurso" />
          <Route element={<ComprasRoute />} path="/compras/:tipo" />
          <Route
            element={<Navigate to={`/compras/${COMPRAS_SLUG_PADRAO}`} replace />}
            path="/compras"
          />
          <Route element={<EquipamentosRoute />} path="/equipamentos" />
          <Route element={<ManutencoesRoute />} path="/manutencoes" />
          <Route element={<VeiculosRoute />} path="/veiculos" />
          <Route element={<FrotaKmRoute />} path="/frota-km" />
          <Route element={<AbastecimentosRoute />} path="/abastecimentos" />
          <Route
            element={<ManutencoesVeiculosRoute />}
            path="/manutencoes-veiculos"
          />
          <Route element={<EpisRoute />} path="/epis" />
          <Route element={<MateriaisRoute />} path="/materiais" />
          <Route element={<DespesasExtrasRoute />} path="/despesas-extras" />
          <Route element={<Navigate to="/despesas-extras" replace />} path="/supermercados" />
          <Route
            element={<Navigate to="/catalogos/etapas-de-obra" replace />}
            path="/etapas-de-obra"
          />
          <Route element={<RetiradaDeItensRoute />} path="/retirada-de-itens" />
          <Route element={<ExecucaoDashboardRoute />} path="/execucao" />
          <Route element={<Navigate to="/portal/dados" replace />} path="/minha-conta" />
          <Route path="/portal" element={<PortalLayout />}>
            <Route index element={<PortalHomePage />} />
            <Route path="dados" element={<PortalDadosPage />} />
            <Route path="atendimentos" element={<PortalAtendimentosPage />} />
            <Route path="atendimentos/:id" element={<PortalAtendimentoDetalhePage />} />
            <Route path="agendamentos" element={<PortalAgendamentosPage />} />
            <Route path="orcamentos" element={<PortalOrcamentosPage />} />
            <Route path="orcamentos/:id" element={<PortalOrcamentoDetalhePage />} />
            <Route path="obras" element={<PortalObrasPage />} />
            <Route path="obras/:id" element={<PortalObraDetalhePage />} />
            <Route path="os" element={<Navigate to="/portal/obras" replace />} />
            <Route path="os/:id" element={<Navigate to="/portal/obras" replace />} />
          </Route>
          <Route path="*" element={<CatchAllRedirect />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

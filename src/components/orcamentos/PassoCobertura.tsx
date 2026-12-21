import { useEffect, useState } from 'react';
import { CascataVocabulario } from './CascataVocabulario';
import { EpisLinhaEditor } from './EpisLinhaEditor';
import { MateriaisLinhaEditor } from './MateriaisLinhaEditor';
import { brl } from '../../lib/format';
import { InputMoeda } from '../ui/input-moeda';
import {
  AREA_UNIDADES,
  areaUnidadeDe,
  listarTermos,
  rotuloAreaUnidade,
  urlDaApi,
  type OpcaoCascata,
} from '../../lib/api';
import {
  adicionarLinha,
  atualizarLinha,
  btnPrimarioClasses,
  btnPerigoClasses,
  btnSecundarioClasses,
  cascataVazia,
  cardClasses,
  despesaCompleta,
  despesaPreenchida,
  inputClasses,
  labelClasses,
  linhaDaCascata,
  numero,
  removerLinha,
  rotuloAtividade,
  selectClasses,
  subtotalLinha,
  textareaClasses,
  totaisDoEstado,
  type AtualizarEstado,
  type DespesaAdicionalForm,
  type LinhaForm,
  type ValorCascata,
  type WizardState,
} from './tipos';
import {
  FORMAS_PAGAMENTO,
  ehFormaAVista,
  type SugestaoPagamento,
} from '../pagamentos/pagamento-aprovacao';
import {
  round2,
  valorComDesconto,
} from '../../lib/orcamento-calculo';
import type {
  CategoriaDespesaAdicional,
  FormaPagamento,
} from '../../lib/api';

interface Props {
  state: WizardState;
  set: AtualizarEstado;
  onSalvar?: () => Promise<void> | void;
  salvando?: boolean;
  erroGlobal?: string | null;
  /** false = orçamento enviado: sugestões em somente leitura (decisão 4). */
  podeSugerirPagamento?: boolean;
}

/** Limita o desconto % digitado ao intervalo 0..100 (o Zod valida no envio). */
function clampPct(n: number): number {
  return Math.min(100, Math.max(0, n));
}

/**
 * Subtotal do bloco (Produtos/EPIs) com desconto explícito:
 * sem desconto → "Total: R$ 100,00"; com desconto →
 * "Total: R$ 100,00 − R$ 10,00 (10%) = R$ 90,00".
 */
export function SubtotalBlocoDesconto({
  bruto,
  descontoPct,
}: {
  bruto: number;
  descontoPct: number | null | undefined;
}) {
  const pct = descontoPct ?? 0;
  if (pct <= 0) {
    return (
      <div className="mt-2 text-xs text-muted-foreground">
        Total: <span className="font-semibold text-foreground">{brl(bruto)}</span>
      </div>
    );
  }
  const liquido = valorComDesconto(bruto, pct);
  const desconto = round2(bruto - liquido);
  const pctFmt = String(pct).replace('.', ',');
  return (
    <div className="mt-2 text-xs text-muted-foreground">
      Total: <span className="font-semibold text-foreground">{brl(bruto)}</span>{' '}
      − {brl(desconto)} ({pctFmt}%) ={' '}
      <span className="font-semibold text-foreground">{brl(liquido)}</span>
    </div>
  );
}

/**
 * Passo 2 — cobertura.
 *
 * 1. Selecione o que será feito: só Etapa + Sub-serviço.
 * 2. Detalhe da atividade: Verbo/Objeto/Local/Característica + descrição
 *    + adicionar. Para cada combinação etapa+sub-serviço o usuário pode
 *    adicionar várias linhas.
 * 3. Atividades adicionadas (agrupadas por etapa+sub-serviço): cada atividade
 *    é um card-acordeão; ao expandir, cada linha expõe Medidas, Mão de obra,
 *    Produtos e EPIs.
 * 4. Despesas adicionais: card-acordeão fechado por padrão; ao expandir,
 *    blocos por categoria (Hospedagem, Alimentação, Combustível, Locação de
 *    veículos); cada bloco aceita várias linhas (descrição + quantidade +
 *    valor unitário).
 * 5.Total: MO + Produtos + EPIs + Despesas.
 *
 * A distância da sede (rota do agendamento) é informativa e exibida no card
 * "Visita Técnica Agendada" do modal de atendimento.
 *
 * Todos os selects são independentes entre si (cada um lista todas as
 * opções ativas, sem filtragem cruzada nem bloqueio).
 */
const MAX_IMAGENS = 4;

export function PassoCobertura({
  state,
  set,
  onSalvar,
  salvando,
  erroGlobal,
  podeSugerirPagamento = true,
}: Props) {
  const [cascata, setCascata] = useState<ValorCascata>(() => ({
    ...cascataVazia(),
    subServicoId: state.servicoMarketingId ?? null,
  }));
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [abertas, setAbertas] = useState<Set<string>>(new Set());
  // card "4. Despesas adicionais" inicia fechado (acordeão)
  const [despesasAbertas, setDespesasAbertas] = useState(false);
  const [editandoKey, setEditandoKey] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<LinhaForm>>({});
  const [errosEdicao, setErrosEdicao] = useState<{
    verbo?: string;
    objeto?: string;
  }>({});
  const [erroSalvarAtividade, setErroSalvarAtividade] = useState<string | null>(null);
  const [errosValidacao, setErrosValidacao] = useState<{
    etapa?: string;
    subServico?: string;
    verbo?: string;
    objeto?: string;
  }>({});

  const [convertendoImagem, setConvertendoImagem] = useState(false);
  const [erroImagem, setErroImagem] = useState<string | null>(null);

  // Converte a foto escolhida para WebP comprimido no navegador e guarda a
  // data URL no estado do wizard (até 4 imagens, uma por vez).
  const adicionarImagem = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErroImagem('Selecione um arquivo de imagem.');
      return;
    }
    if (state.imagens.length >= MAX_IMAGENS) {
      setErroImagem(`Máximo de ${MAX_IMAGENS} imagens.`);
      return;
    }

    setErroImagem(null);
    setConvertendoImagem(true);

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 1280;
        const scale = Math.min(1, MAX_WIDTH / img.width, MAX_WIDTH / img.height);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setConvertendoImagem(false);
          setErroImagem('Não foi possível processar a imagem.');
          return;
        }

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const webpDataUrl = canvas.toDataURL('image/webp', 0.82);
        set((s) =>
          s.imagens.length >= MAX_IMAGENS
            ? s
            : { ...s, imagens: [...s.imagens, webpDataUrl] },
        );
        setConvertendoImagem(false);
      };
      img.onerror = () => {
        setConvertendoImagem(false);
        setErroImagem('Não foi possível ler a imagem.');
      };
      img.src = event.target?.result as string;
    };
    reader.onerror = () => {
      setConvertendoImagem(false);
      setErroImagem('Não foi possível ler o arquivo.');
    };
    reader.readAsDataURL(file);
  };

  const removerImagem = (indice: number) => {
    set((s) => ({
      ...s,
      imagens: s.imagens.filter((_, i) => i !== indice),
    }));
  };

  // Preenche como padrão o serviço selecionado no Passo 1 caso ainda não tenha atividades adicionadas com outro serviço
  useEffect(() => {
    if (state.servicoMarketingId == null) return;
    setCascata((prev) => {
      if (
        state.atividades.length > 0 &&
        prev.subServicoId != null &&
        prev.subServicoId !== state.servicoMarketingId
      ) {
        return prev;
      }
      if (prev.subServicoId === state.servicoMarketingId) {
        return prev;
      }
      return {
        ...prev,
        subServicoId: state.servicoMarketingId,
        subServicoNome: null,
      };
    });
  }, [state.servicoMarketingId, state.atividades.length]);

  // Listas de termos para os selects de edição inline
  const [verbos, setVerbos] = useState<OpcaoCascata[]>([]);
  const [objetos, setObjetos] = useState<OpcaoCascata[]>([]);
  const [locais, setLocais] = useState<OpcaoCascata[]>([]);
  const [caracteristicas, setCaracteristicas] = useState<OpcaoCascata[]>([]);

  useEffect(() => {
    let vivo = true;
    Promise.all([
      listarTermos('verbos', { ativo: true }),
      listarTermos('objetos', { ativo: true }),
      listarTermos('locais', { ativo: true }),
      listarTermos('caracteristicas', { ativo: true }),
    ])
      .then(([vs, obs, locs, chars]) => {
        if (vivo) {
          setVerbos(vs);
          setObjetos(obs);
          setLocais(locs);
          setCaracteristicas(chars);
        }
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);

  const temSelecao = cascata.etapaId != null && cascata.subServicoId != null;

  const totais = totaisDoEstado(state);
  // Despesas contabilizadas: mesma régua do total (`despesaCompleta` —
  // quantidade > 0 e valor preenchido; descrição é opcional). Garante que
  // header, subtotal da categoria e card "5. Total" mostrem o mesmo número.
  const despesasVisiveis = state.despesas.filter(despesaCompleta);

  const alternar = (chave: string) =>
    setAbertas((prev) => {
      const novo = new Set(prev);
      if (novo.has(chave)) novo.delete(chave);
      else novo.add(chave);
      return novo;
    });

  const editar = (aIdx: number, lIdx: number, patch: Partial<LinhaForm>) =>
    set((s) => atualizarLinha(s, aIdx, lIdx, patch));

  const iniciarEdicao = (aIdx: number, lIdx: number, l: LinhaForm) => {
    setEditandoKey(`${aIdx}:${lIdx}`);
    setErrosEdicao({});
    setErroSalvarAtividade(null);
    setEditForm({
      titulo: l.titulo ?? '',
      verboId: l.verboId,
      verboNome: l.verboNome,
      objetoId: l.objetoId,
      objetoNome: l.objetoNome,
      localId: l.localId,
      localNome: l.localNome,
      caracteristicaId: l.caracteristicaId,
      caracteristicaNome: l.caracteristicaNome,
      descricao: l.descricao,
    });
  };

  const salvarEdicao = (aIdx: number, lIdx: number) => {
    const novosErros: { verbo?: string; objeto?: string } = {};
    if (!editForm.verboId) {
      novosErros.verbo = 'Selecione a ação';
    }
    if (!editForm.objetoId) {
      novosErros.objeto = 'Selecione o objeto';
    }

    if (Object.keys(novosErros).length > 0) {
      setErrosEdicao(novosErros);
      return;
    }

    setErrosEdicao({});
    set((s) => atualizarLinha(s, aIdx, lIdx, editForm));
    setEditandoKey(null);
    setEditForm({});
    setErroSalvarAtividade(null);
  };

  const cancelarEdicao = () => {
    setEditandoKey(null);
    setEditForm({});
    setErrosEdicao({});
    setErroSalvarAtividade(null);
  };

  const nomeDeOpcao = (lista: OpcaoCascata[], id: number | null) =>
    id == null ? null : (lista.find((o) => o.id === id)?.nome ?? null);

  // ---------- despesas adicionais (card 4) ----------
  const CATEGORIAS_DESPESA: {
    categoria: CategoriaDespesaAdicional;
    titulo: string;
    rotuloQtd: string;
    rotuloValor: string;
    placeholderDescricao: string;
  }[] = [
    {
      categoria: 'HOSPEDAGEM',
      titulo: 'Hospedagem',
      rotuloQtd: 'Nº de pernoites',
      rotuloValor: 'Valor por noite',
      placeholderDescricao: 'Ex.: Hotel perto da obra',
    },
    {
      categoria: 'ALIMENTACAO',
      titulo: 'Alimentação',
      rotuloQtd: 'Qtd. de refeições',
      rotuloValor: 'Valor por refeição',
      placeholderDescricao: 'Ex.: Café da manhã / Almoço / Jantar',
    },
    {
      categoria: 'COMBUSTIVEL',
      titulo: 'Combustível',
      rotuloQtd: 'Litros',
      rotuloValor: 'Valor por litro',
      placeholderDescricao: 'Ex.: Gasolina da van',
    },
    {
      categoria: 'LOCACAO_VEICULO',
      titulo: 'Locação de veículos',
      rotuloQtd: 'Nº de diárias',
      rotuloValor: 'Valor por diária',
      placeholderDescricao: 'Ex.: Caminhão 3/4',
    },
  ];

  const adicionarDespesa = (categoria: CategoriaDespesaAdicional) =>
    set((s) => ({
      ...s,
      despesas: [
        ...s.despesas,
        { categoria, descricao: '', quantidade: null, valorUnitario: null },
      ],
    }));

  const atualizarDespesa = (
    idx: number,
    patch: Partial<DespesaAdicionalForm>,
  ) =>
    set((s) => ({
      ...s,
      despesas: s.despesas.map((d, i) => (i === idx ? { ...d, ...patch } : d)),
    }));

  const removerDespesa = (idx: number) =>
    set((s) => ({
      ...s,
      despesas: s.despesas.filter((_, i) => i !== idx),
    }));

  const adicionar = () => {
    const novosErros: {
      etapa?: string;
      subServico?: string;
      verbo?: string;
      objeto?: string;
    } = {};

    if (cascata.etapaId == null) {
      novosErros.etapa = 'Selecione a etapa';
    }
    if (cascata.subServicoId == null) {
      novosErros.subServico = 'Selecione o serviço';
    }
    if (cascata.verboId == null) {
      novosErros.verbo = 'Selecione a ação';
    }
    if (cascata.objetoId == null) {
      novosErros.objeto = 'Selecione o objeto';
    }

    if (Object.keys(novosErros).length > 0) {
      setErrosValidacao(novosErros);
      return;
    }

    setErrosValidacao({});
    // abre o acordeão da atividade recém-adicionada
    const chaveNova = `${cascata.etapaId}:${cascata.subServicoId}`;
    set((s) =>
      adicionarLinha(
        s,
        {
          etapaId: cascata.etapaId as number,
          etapaOrdem: cascata.etapaOrdem ?? 0,
          subServicoId: cascata.subServicoId as number,
          etapaNome: cascata.etapaNome ?? `#${cascata.etapaId}`,
          subServicoNome: cascata.subServicoNome ?? `#${cascata.subServicoId}`,
        },
        linhaDaCascata(cascata, descricao.trim(), titulo.trim()),
      ),
    );
    setAbertas((prev) => new Set(prev).add(chaveNova));
    // mantém etapa/sub-serviço e título; limpa seleção de termos e descrição
    setCascata((c) => ({
      ...c,
      verboId: null,
      verboNome: null,
      objetoId: null,
      objetoNome: null,
      localId: null,
      localNome: null,
      caracteristicaId: null,
      caracteristicaNome: null,
    }));
    setDescricao('');
  };

  function atualizarSugestao(i: number, patch: Partial<SugestaoPagamento>) {
    set((s) => ({
      ...s,
      sugestoesPagamento: s.sugestoesPagamento.map((sg, j) =>
        j === i ? { ...sg, ...patch } : sg,
      ),
    }));
  }

  /** Trocar para forma à vista força 1 parcela. */
  function travarParcelas(forma: FormaPagamento, parcelas: number) {
    return ehFormaAVista(forma) ? { parcelas: 1 } : { parcelas };
  }

  return (
    <div className="flex flex-col gap-5">
      <div className={cardClasses}>
        <h3 className="mb-3 text-sm font-semibold">
          1. Selecione o que será feito
        </h3>
        <CascataVocabulario
          valor={cascata}
          onChange={(novo) => {
            setErrosValidacao((prev) => {
              const next = { ...prev };
              if (novo.etapaId != null) delete next.etapa;
              if (novo.subServicoId != null) delete next.subServico;
              return next;
            });
            if (
              novo.etapaId !== cascata.etapaId ||
              novo.subServicoId !== cascata.subServicoId
            ) {
              setTitulo('');
            }
            setCascata(novo);
          }}
          modo="reduzida"
          erros={errosValidacao}
        />
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <CascataVocabulario
            valor={cascata}
            onChange={(novo) => setCascata(novo)}
            modo="local"
          />
          <label className="flex flex-col gap-1">
            <span className={labelClasses}>Título (opcional)</span>
            <input
              className={`${inputClasses} uppercase`}
              type="text"
              placeholder="Ex.: IMPERMEABILIZAÇÃO DE LAJE"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value.toUpperCase())}
            />
          </label>
        </div>

        <div className="mt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={labelClasses}>Imagens (opcional)</span>
            <span className="text-xs text-muted-foreground">
              {state.imagens.length}/{MAX_IMAGENS}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Fotos de referência do local ou do serviço. Convertidas
            automaticamente para WebP.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {state.imagens.map((src, i) => (
              <div
                key={`${i}-${src.slice(0, 32)}`}
                className="relative h-20 w-20 overflow-hidden rounded-md border border-border bg-muted"
              >
                <img
                  src={urlDaApi(src)}
                  alt={`Imagem ${i + 1}`}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removerImagem(i)}
                  aria-label={`Remover imagem ${i + 1}`}
                  title="Remover imagem"
                  className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-xs leading-none text-white hover:bg-black/80"
                >
                  ×
                </button>
              </div>
            ))}
            {state.imagens.length < MAX_IMAGENS ? (
              <label
                className={`${btnSecundarioClasses} cursor-pointer ${
                  convertendoImagem ? 'pointer-events-none opacity-60' : ''
                }`}
              >
                {convertendoImagem ? 'Convertendo...' : 'Adicionar imagem'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={adicionarImagem}
                  disabled={convertendoImagem}
                />
              </label>
            ) : null}
          </div>
          {erroImagem ? (
            <p className="mt-1 text-xs font-medium text-destructive">
              {erroImagem}
            </p>
          ) : null}
        </div>
      </div>

      <div className={cardClasses}>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold">2. Detalhe da atividade</h3>
          {temSelecao ? (
            <span className="text-xs text-muted-foreground">
              Detalhando: <span className="font-medium">{cascata.etapaNome}</span>{' '}
              › <span className="font-medium">{cascata.subServicoNome}</span>
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">
              Os campos abaixo são independentes: escolha ação e objeto para
              adicionar a linha
            </span>
          )}
        </div>
        <CascataVocabulario
          valor={cascata}
          onChange={(novo) => {
            setErrosValidacao((prev) => {
              const next = { ...prev };
              if (novo.verboId != null) delete next.verbo;
              if (novo.objetoId != null) delete next.objeto;
              return next;
            });
            setCascata(novo);
          }}
          modo="termos"
          ocultarLocal
          erros={errosValidacao}
        />
        <div className="mt-3">
          <label className="flex flex-col gap-1">
            <span className={labelClasses}>Descrição</span>
            <textarea
              className={`${textareaClasses} min-h-16 resize-y`}
              rows={2}
              placeholder="Descreva os detalhes da atividade..."
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
            />
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-end gap-3">
          {Object.keys(errosValidacao).length > 0 ? (
            <span className="text-xs font-medium text-destructive">
              Preencha os campos obrigatórios destacados em vermelho.
            </span>
          ) : null}
          <button
            type="button"
            className={btnPrimarioClasses}
            onClick={adicionar}
          >
            Adicionar atividade
          </button>
        </div>
      </div>

      <div className={cardClasses}>
        <h3 className="mb-3 text-sm font-semibold">
          3. Atividades adicionadas ({state.atividades.length})
        </h3>
        {state.atividades.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhuma atividade adicionada ainda.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {state.atividades.map((a, aIdx) => {
              const chaveAtividade = `${a.etapaId}:${a.subServicoId}`;
              const atividadeAberta = abertas.has(chaveAtividade);
              const subtotalAtividade = a.linhas.reduce(
                (acc, l) => acc + subtotalLinha(l),
                0,
              );
              return (
                <div
                  key={chaveAtividade}
                  className={cardClasses}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      className="flex flex-1 items-center justify-between gap-2 text-left text-sm"
                      onClick={() => alternar(chaveAtividade)}
                    >
                      <span className="min-w-0 break-words font-medium">
                        {rotuloAtividade(a)}
                      </span>
                      <span className="flex items-center gap-2 whitespace-nowrap">
                        <span className="text-xs text-muted-foreground">
                          {a.linhas.length}{' '}
                          {a.linhas.length === 1 ? 'linha' : 'linhas'}
                        </span>
                        <span className="text-2xl leading-none text-muted-foreground sm:text-4xl">
                          {atividadeAberta ? '▾' : '▸'}
                        </span>
                      </span>
                    </button>
                  </div>

                  {atividadeAberta ? (
                    <>
                    <ul className="mt-3 flex flex-col gap-3">
                      {a.linhas.map((l, lIdx) => {
                        const linhaKey = `${aIdx}:${lIdx}`;
                          const emEdicao = editandoKey === linhaKey;
                          return (
                          <li
                            key={lIdx}
                            className="rounded-lg border border-border/80 bg-muted/40 p-3 shadow-xs"
                          >
                            {emEdicao ? (
                              <div className="mb-2 flex flex-col gap-2">
                                <label className="flex flex-col gap-1">
                                  <span className="text-[10px] text-muted-foreground">Título</span>
                                  <input
                                    className={`${inputClasses} uppercase`}
                                    type="text"
                                    placeholder="Ex.: IMPERMEABILIZAÇÃO DE LAJE"
                                    value={editForm.titulo ?? ''}
                                    onChange={(e) =>
                                      setEditForm((f) => ({ ...f, titulo: e.target.value.toUpperCase() }))
                                    }
                                  />
                                </label>
                                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                                  <label className="flex flex-col gap-1">
                                    <span className="text-[10px] text-muted-foreground">Local</span>
                                    <select
                                      className={`${selectClasses} uppercase`}
                                      value={editForm.localId ?? ''}
                                      onChange={(e) => {
                                        const id = e.target.value ? Number(e.target.value) : null;
                                        setEditForm((f) => ({
                                          ...f,
                                          localId: id,
                                          localNome: nomeDeOpcao(locais, id)?.toUpperCase() ?? null,
                                        }));
                                      }}
                                    >
                                      <option value="">SELECIONE...</option>
                                      {locais.map((lc) => (
                                        <option key={lc.id} value={lc.id} className="uppercase">{lc.nome.toUpperCase()}</option>
                                      ))}
                                    </select>
                                  </label>
                                  <label className="flex flex-col gap-1">
                                    <span className="text-[10px] text-muted-foreground">
                                      Ação <span className="text-destructive font-bold">*</span>
                                    </span>
                                    <select
                                      className={`${selectClasses} uppercase ${
                                        errosEdicao.verbo
                                          ? 'border-destructive focus-visible:ring-destructive'
                                          : ''
                                      }`}
                                      value={editForm.verboId ?? ''}
                                      onChange={(e) => {
                                        const id = Number(e.target.value);
                                        setErrosEdicao((prev) => {
                                          const next = { ...prev };
                                          delete next.verbo;
                                          return next;
                                        });
                                        setEditForm((f) => ({
                                          ...f,
                                          verboId: id,
                                          verboNome: nomeDeOpcao(verbos, id)?.toUpperCase() ?? '',
                                        }));
                                      }}
                                    >
                                      <option value="" disabled>Selecione...</option>
                                      {verbos.map((v) => (
                                        <option key={v.id} value={v.id} className="uppercase">{v.nome.toUpperCase()}</option>
                                      ))}
                                    </select>
                                    {errosEdicao.verbo ? (
                                      <span className="text-[10px] text-destructive">
                                        {errosEdicao.verbo}
                                      </span>
                                    ) : null}
                                  </label>
                                  <label className="flex flex-col gap-1">
                                    <span className="text-[10px] text-muted-foreground">
                                      Objeto <span className="text-destructive font-bold">*</span>
                                    </span>
                                    <select
                                      className={`${selectClasses} uppercase ${
                                        errosEdicao.objeto
                                          ? 'border-destructive focus-visible:ring-destructive'
                                          : ''
                                      }`}
                                      value={editForm.objetoId ?? ''}
                                      onChange={(e) => {
                                        const id = Number(e.target.value);
                                        setErrosEdicao((prev) => {
                                          const next = { ...prev };
                                          delete next.objeto;
                                          return next;
                                        });
                                        setEditForm((f) => ({
                                          ...f,
                                          objetoId: id,
                                          objetoNome: nomeDeOpcao(objetos, id)?.toUpperCase() ?? '',
                                        }));
                                      }}
                                    >
                                      <option value="" disabled>Selecione...</option>
                                      {objetos.map((o) => (
                                        <option key={o.id} value={o.id} className="uppercase">{o.nome.toUpperCase()}</option>
                                      ))}
                                    </select>
                                    {errosEdicao.objeto ? (
                                      <span className="text-[10px] text-destructive">
                                        {errosEdicao.objeto}
                                      </span>
                                    ) : null}
                                  </label>
                                  <label className="flex flex-col gap-1">
                                    <span className="text-[10px] text-muted-foreground">Característica</span>
                                    <select
                                      className={`${selectClasses} uppercase`}
                                      value={editForm.caracteristicaId ?? ''}
                                      onChange={(e) => {
                                        const id = e.target.value ? Number(e.target.value) : null;
                                        setEditForm((f) => ({
                                          ...f,
                                          caracteristicaId: id,
                                          caracteristicaNome: nomeDeOpcao(caracteristicas, id)?.toUpperCase() ?? null,
                                        }));
                                      }}
                                    >
                                      <option value="">SELECIONE...</option>
                                      {caracteristicas.map((c) => (
                                        <option key={c.id} value={c.id} className="uppercase">{c.nome.toUpperCase()}</option>
                                      ))}
                                    </select>
                                  </label>
                                </div>
                                <label className="flex flex-col gap-1">
                                  <span className="text-[10px] text-muted-foreground">Descrição</span>
                                  <textarea
                                    className={`${textareaClasses} min-h-14 resize-y text-xs`}
                                    rows={2}
                                    value={editForm.descricao ?? ''}
                                    onChange={(e) =>
                                      setEditForm((f) => ({ ...f, descricao: e.target.value }))
                                    }
                                  />
                                </label>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                                  <button
                                    type="button"
                                    className="rounded bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
                                    onClick={() => salvarEdicao(aIdx, lIdx)}
                                  >
                                    Salvar alterações
                                  </button>
                                  <button
                                    type="button"
                                    className="text-xs text-muted-foreground hover:underline"
                                    onClick={cancelarEdicao}
                                  >
                                    Cancelar
                                  </button>
                                  {Object.keys(errosEdicao).length > 0 ? (
                                    <span className="text-xs font-medium text-destructive">
                                      Preencha os campos obrigatórios (*).
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                            ) : (
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex min-w-0 flex-col">
                                {l.titulo ? (
                                  <span className="text-xs font-bold tracking-wide text-foreground uppercase">
                                    {l.titulo}
                                  </span>
                                ) : null}
                                <span className="text-sm">
                                  {l.localNome ? `${l.localNome} ` : ''}
                                  {l.verboNome} {l.objetoNome}
                                  {l.caracteristicaNome
                                    ? ` — ${l.caracteristicaNome}`
                                    : ''}
                                  {l.descricao ? (
                                    <span className="text-muted-foreground">
                                      {' '}
                                      · {l.descricao}
                                    </span>
                                  ) : null}
                                </span>
                              </div>
                              <span className="flex items-center gap-2 whitespace-nowrap">
                                <span className="text-xs font-medium text-muted-foreground">
                                  {brl(subtotalLinha(l))}
                                </span>
                                <button
                                  type="button"
                                  className="text-xs text-primary hover:underline"
                                  onClick={() => iniciarEdicao(aIdx, lIdx, l)}
                                >
                                  editar
                                </button>
                                <button
                                  type="button"
                                  className="text-xs text-destructive hover:underline"
                                  onClick={() =>
                                    set((s) => removerLinha(s, aIdx, lIdx))
                                  }
                                >
                                  remover
                                </button>
                              </span>
                            </div>
                            )}

                            <div className="flex flex-col gap-4">
                              <section>
                                <h4 className="mb-2 text-xs font-semibold">
                                  Medidas
                                </h4>
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                  <label className="col-span-2 flex flex-col gap-1 sm:col-span-1">
                                    <span className="text-[10px] text-muted-foreground">
                                      Área
                                    </span>
                                    <input
                                      className={inputClasses}
                                      type="number"
                                      min={0}
                                      step="any"
                                      value={l.areaM2 ?? ''}
                                      onChange={(e) =>
                                        editar(aIdx, lIdx, {
                                          areaM2: numero(e.target.value),
                                        })
                                      }
                                    />
                                  </label>
                                  <label className="flex flex-col gap-1">
                                    <span className="text-[10px] text-muted-foreground">
                                      Unidade
                                    </span>
                                    <select
                                      className={selectClasses}
                                      value={l.areaUnidade ?? ''}
                                      onChange={(e) =>
                                        editar(aIdx, lIdx, {
                                          areaUnidade: areaUnidadeDe(
                                            e.target.value,
                                          ),
                                        })
                                      }
                                    >
                                      <option value="">—</option>
                                      {AREA_UNIDADES.map((u) => (
                                        <option key={u} value={u}>
                                          {rotuloAreaUnidade(u)}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                  <label className="flex flex-col gap-1">
                                    <span className="text-[10px] text-muted-foreground">
                                      Quantidade (un.)
                                    </span>
                                    <input
                                      className={inputClasses}
                                      type="number"
                                      min={1}
                                      step="any"
                                      value={l.quantidade ?? 1}
                                      onChange={(e) =>
                                        editar(aIdx, lIdx, {
                                          quantidade: numero(e.target.value) ?? 1,
                                        })
                                      }
                                      onBlur={() => {
                                        // sai do campo sem valor (>0): volta ao default 1
                                        if (l.quantidade == null || l.quantidade <= 0)
                                          editar(aIdx, lIdx, { quantidade: 1 });
                                      }}
                                    />
                                  </label>
                                </div>
                              </section>

                              <section>
                                <h4 className="mb-2 text-xs font-semibold">
                                  Mão de obra
                                </h4>
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                  <label className="flex flex-col gap-1">
                                    <span className="text-[10px] text-muted-foreground">
                                      Pessoas
                                    </span>
                                    <input
                                      className={inputClasses}
                                      type="number"
                                      min={1}
                                      step="any"
                                      value={l.moPessoas ?? ''}
                                      onChange={(e) =>
                                        editar(aIdx, lIdx, {
                                          moPessoas: numero(e.target.value),
                                        })
                                      }
                                    />
                                  </label>
                                  <label className="flex flex-col gap-1">
                                    <span className="text-[10px] text-muted-foreground">
                                      Horas
                                    </span>
                                    <input
                                      className={inputClasses}
                                      type="number"
                                      min={0}
                                      step="any"
                                      value={l.moHoras ?? ''}
                                      onChange={(e) =>
                                        editar(aIdx, lIdx, {
                                          moHoras: numero(e.target.value),
                                        })
                                      }
                                    />
                                  </label>
                                  <label className="col-span-2 flex flex-col gap-1 sm:col-span-1">
                                    <span className="text-[10px] text-muted-foreground">
                                      Valor/hora (R$)
                                    </span>
                                    <InputMoeda
                                      id={`mo-valor-hora-${aIdx}-${lIdx}`}
                                      value={l.moValorHora ?? undefined}
                                      onChange={(v) =>
                                        editar(aIdx, lIdx, { moValorHora: v !== undefined ? v : null })
                                      }
                                    />
                                  </label>
                                </div>
                              </section>

                              <section>
                                <div className="mb-2 flex items-center justify-between gap-2">
                                  <h4 className="text-xs font-semibold">
                                    Produtos
                                  </h4>
                                  <label className="flex items-center gap-1">
                                    <span className="text-[10px] text-muted-foreground">
                                      Desconto (%)
                                    </span>
                                    <input
                                      className={`${inputClasses} w-20`}
                                      type="number"
                                      min={0}
                                      max={100}
                                      step="any"
                                      value={l.materiaisDescontoPct ?? 0}
                                      onChange={(e) =>
                                        editar(aIdx, lIdx, {
                                          materiaisDescontoPct: clampPct(
                                            numero(e.target.value) ?? 0,
                                          ),
                                        })
                                      }
                                    />
                                  </label>
                                </div>
                                <MateriaisLinhaEditor
                                  materiais={l.materiais}
                                  onChange={(materiais) =>
                                    editar(aIdx, lIdx, { materiais })
                                  }
                                />
                                {l.materiais.length > 0 ? (
                                  <SubtotalBlocoDesconto
                                    bruto={l.materiais.reduce(
                                      (a, m) =>
                                        a + m.quantidade * (m.custoUnitario ?? 0),
                                      0,
                                    )}
                                    descontoPct={l.materiaisDescontoPct}
                                  />
                                ) : null}
                              </section>

                              <section>
                                <div className="mb-2 flex items-center justify-between gap-2">
                                  <h4 className="text-xs font-semibold">
                                    EPIs
                                  </h4>
                                  <label className="flex items-center gap-1">
                                    <span className="text-[10px] text-muted-foreground">
                                      Desconto (%)
                                    </span>
                                    <input
                                      className={`${inputClasses} w-20`}
                                      type="number"
                                      min={0}
                                      max={100}
                                      step="any"
                                      value={l.episDescontoPct ?? 0}
                                      onChange={(e) =>
                                        editar(aIdx, lIdx, {
                                          episDescontoPct: clampPct(
                                            numero(e.target.value) ?? 0,
                                          ),
                                        })
                                      }
                                    />
                                  </label>
                                </div>
                                <EpisLinhaEditor
                                  epis={l.epis}
                                  onChange={(epis) =>
                                    editar(aIdx, lIdx, { epis })
                                  }
                                />
                                {l.epis.length > 0 ? (
                                  <SubtotalBlocoDesconto
                                    bruto={l.epis.reduce(
                                      (a, e) =>
                                        a + e.quantidade * (e.custoUnitario ?? 0),
                                      0,
                                    )}
                                    descontoPct={l.episDescontoPct}
                                  />
                                ) : null}
                              </section>
                            </div>
                          </li>
                          );
                        })}
                      </ul>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t pt-2 text-xs">
                        <span className="text-muted-foreground">
                          Subtotal da atividade:{' '}
                          <span className="font-semibold text-foreground">
                            {brl(subtotalAtividade)}
                          </span>
                        </span>
                        <div className="flex flex-col items-end gap-1.5 sm:flex-row sm:items-center">
                          {erroSalvarAtividade || erroGlobal ? (
                            <span className="text-xs font-semibold text-destructive">
                              {erroSalvarAtividade || erroGlobal}
                            </span>
                          ) : null}
                          {onSalvar ? (
                            <button
                              type="button"
                              className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground shadow-xs hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:pointer-events-none"
                              onClick={async () => {
                                if (editandoKey) {
                                  // Se houver uma linha em edição nessa atividade ou outra
                                  const [editAIdxStr, editLIdxStr] = editandoKey.split(':');
                                  const editAIdx = Number(editAIdxStr);
                                  const editLIdx = Number(editLIdxStr);
                                  if (editAIdx === aIdx) {
                                    if (!editForm.verboId || !editForm.objetoId) {
                                      setErrosEdicao({
                                        ...(!editForm.verboId ? { verbo: 'Selecione a ação' } : {}),
                                        ...(!editForm.objetoId ? { objeto: 'Selecione o objeto' } : {}),
                                      });
                                      setErroSalvarAtividade('Preencha os campos obrigatórios (*) da linha em edição antes de salvar.');
                                      return;
                                    }
                                    // Salva a edição da linha antes de persistir
                                    salvarEdicao(editAIdx, editLIdx);
                                  } else {
                                    setErroSalvarAtividade('Conclua ou cancele a linha em edição antes de salvar.');
                                    return;
                                  }
                                }
                                setErroSalvarAtividade(null);
                                await onSalvar();
                              }}
                              disabled={salvando}
                            >
                              {salvando ? 'Salvando…' : 'Salvar'}
                            </button>
                          ) : null}
                        </div>
                      </div>
                      </>
                    ) : null}
                  </div>
                );
              })}
          </div>
        )}
      </div>

      <div className={cardClasses}>
        <button
          type="button"
          aria-expanded={despesasAbertas}
          aria-controls="painel-despesas-adicionais"
          className="flex w-full items-center justify-between gap-2 text-left"
          onClick={() => setDespesasAbertas((v) => !v)}
        >
          <span className="text-sm font-semibold">4. Despesas adicionais</span>
          <span className="flex items-center gap-2 whitespace-nowrap">
            {despesasVisiveis.length > 0 ? (
              <span className="text-xs text-muted-foreground">
                {despesasVisiveis.length}{' '}
                {despesasVisiveis.length === 1 ? 'despesa' : 'despesas'} ·{' '}
                {brl(totais.valorDespesas)}
              </span>
            ) : null}
            <span className="text-2xl leading-none text-muted-foreground sm:text-4xl">
              {despesasAbertas ? '▾' : '▸'}
            </span>
          </span>
        </button>

        {despesasAbertas ? (
          <div id="painel-despesas-adicionais">
        <p className="mb-3 mt-3 text-xs text-muted-foreground">
          Custos do job que não são cobertura direta (hospedagem, alimentação,
          combustível, locação de veículos). Somam no total do orçamento.
        </p>
        <div className="flex flex-col gap-4">
          {CATEGORIAS_DESPESA.map((cat) => {
            const linhasCat = state.despesas
              .map((d, i) => ({ d, i }))
              .filter(({ d }) => d.categoria === cat.categoria);
            const subtotalCat = linhasCat
              .filter(({ d }) => despesaCompleta(d))
              .reduce(
                (acc, { d }) =>
                  acc +
                  (d.quantidade != null && d.valorUnitario != null
                    ? d.quantidade * d.valorUnitario
                    : 0),
                0,
              );
            return (
              <div
                key={cat.categoria}
                className="rounded-lg border border-border/80 bg-muted/40 p-3 shadow-xs"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className={labelClasses}>{cat.titulo}</span>
                  {subtotalCat > 0 ? (
                    <span className="text-xs font-medium text-muted-foreground">
                      {brl(subtotalCat)}
                    </span>
                  ) : null}
                </div>

                {linhasCat.length === 0 ? (
                  <p className="mb-2 text-xs text-muted-foreground">
                    Nenhuma despesa de {cat.titulo.toLowerCase()} ainda.
                  </p>
                ) : (
                  <ul className="mb-2 flex flex-col gap-2">
                    {linhasCat.map(({ d, i }) => (
                      <li
                        key={i}
                        className="grid gap-2 md:grid-cols-[minmax(0,1fr)_auto_auto_auto] md:items-end"
                      >
                        <label className="flex flex-col gap-1">
                          <span className="text-[10px] text-muted-foreground">
                            Descrição (opcional)
                          </span>
                          <input
                            className={inputClasses}
                            type="text"
                            maxLength={200}
                            placeholder={cat.placeholderDescricao}
                            value={d.descricao}
                            onChange={(e) =>
                              atualizarDespesa(i, { descricao: e.target.value })
                            }
                          />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="text-[10px] text-muted-foreground">
                            {cat.rotuloQtd}
                          </span>
                          <input
                            className={`${inputClasses} w-full md:w-28`}
                            type="number"
                            min={0}
                            step="any"
                            placeholder="0"
                            value={d.quantidade ?? ''}
                            onChange={(e) =>
                              atualizarDespesa(i, {
                                quantidade: numero(e.target.value),
                              })
                            }
                          />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="text-[10px] text-muted-foreground">
                            {cat.rotuloValor}
                          </span>
                          <span className="w-full md:w-36">
                            <InputMoeda
                              id={`despesa-valor-${i}`}
                              value={d.valorUnitario ?? undefined}
                              onChange={(v) =>
                                atualizarDespesa(i, { valorUnitario: v ?? null })
                              }
                            />
                          </span>
                        </label>
                        <div className="flex items-center gap-2">
                          <span className="w-24 text-right text-sm font-medium">
                            {d.quantidade != null && d.valorUnitario != null
                              ? brl(d.quantidade * d.valorUnitario)
                              : '—'}
                          </span>
                          <button
                            type="button"
                            aria-label={`Remover despesa de ${cat.titulo}`}
                            className="rounded-lg border border-input px-2 py-2 text-sm shadow-sm hover:bg-muted"
                            onClick={() => removerDespesa(i)}
                          >
                            ✕
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                <button
                  type="button"
                  className={btnSecundarioClasses}
                  onClick={() => adicionarDespesa(cat.categoria)}
                >
                  + Adicionar em {cat.titulo.toLowerCase()}
                </button>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Linhas incompletas (sem quantidade ou valor) são ignoradas
          ao salvar.
          {state.despesas.some((d) => despesaPreenchida(d) && !despesaCompleta(d))
            ? ' Há despesas preenchidas parcialmente.'
            : ''}
        </p>
          </div>
        ) : null}
      </div>

      <div className={cardClasses}>
        <h3 className="mb-3 text-sm font-semibold">5. Total</h3>
        <div className="flex flex-col gap-1 text-sm">
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">Mão de obra</span>
            <span>{brl(totais.valorMO)}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">Produtos</span>
            <span>{brl(totais.valorMateriais)}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">EPIs</span>
            <span>{brl(totais.valorEpis)}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">Despesas adicionais</span>
            <span>{brl(totais.valorDespesas)}</span>
          </div>
          <div className="mt-1 flex justify-between gap-2 border-t pt-1 text-base font-semibold">
            <span>Total</span>
            <span>{brl(totais.total)}</span>
          </div>
        </div>

        <div className="mt-4 border-t pt-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-semibold">
              Formas de pagamento sugeridas
            </h4>
            {podeSugerirPagamento && state.sugestoesPagamento.length < 5 ? (
              <button
                type="button"
                className={btnSecundarioClasses}
                onClick={() =>
                  set((s) => ({
                    ...s,
                    sugestoesPagamento: [
                      ...s.sugestoesPagamento,
                      { forma: 'PIX', parcelas: 1, observacao: '' },
                    ],
                  }))
                }
              >
                + Adicionar forma
              </button>
            ) : null}
          </div>

          {state.sugestoesPagamento.length === 0 ? (
            <p className="mt-1 text-xs text-muted-foreground">
              Nenhuma forma sugerida — o cliente poderá escolher livremente.
            </p>
          ) : (
            <ul className="mt-2 flex flex-col gap-2">
              {state.sugestoesPagamento.map((sg, i) => (
                <li key={i} className="flex flex-wrap items-end gap-2">
                  <label className="flex flex-col gap-1">
                    <span className={labelClasses}>Forma</span>
                    <select
                      className={selectClasses}
                      value={sg.forma}
                      disabled={!podeSugerirPagamento}
                      onChange={(e) => {
                        const forma = e.target.value as FormaPagamento;
                        atualizarSugestao(i, {
                          forma,
                          ...travarParcelas(forma, sg.parcelas),
                        });
                      }}
                    >
                      {FORMAS_PAGAMENTO.map((f) => (
                        <option key={f.valor} value={f.valor}>
                          {f.rotulo}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className={labelClasses}>Parcelas</span>
                    <select
                      className={selectClasses}
                      value={sg.parcelas}
                      disabled={!podeSugerirPagamento || ehFormaAVista(sg.forma)}
                      onChange={(e) =>
                        atualizarSugestao(i, { parcelas: Number(e.target.value) })
                      }
                    >
                      {Array.from({ length: 12 }, (_, n) => n + 1).map((n) => (
                        <option key={n} value={n}>
                          {ehFormaAVista(sg.forma) ? '1x (à vista)' : `${n}x`}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-1 flex-col gap-1">
                    <span className={labelClasses}>Observação</span>
                    <input
                      className={inputClasses}
                      maxLength={200}
                      placeholder="5% de desconto à vista no Pix"
                      value={sg.observacao}
                      disabled={!podeSugerirPagamento}
                      onChange={(e) =>
                        atualizarSugestao(i, { observacao: e.target.value })
                      }
                    />
                  </label>

                  {podeSugerirPagamento ? (
                    <button
                      type="button"
                      className={btnPerigoClasses}
                      onClick={() =>
                        set((s) => ({
                          ...s,
                          sugestoesPagamento: s.sugestoesPagamento.filter(
                            (_, j) => j !== i,
                          ),
                        }))
                      }
                    >
                      Remover
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

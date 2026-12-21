import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import {
  aprovarListaCompras,
  catalogos,
  enviarListaCompras,
  listarEquipamentos,
  listarEpis,
  listarMateriais,
  listarPreListaEstoqueMinimo,
  listarRodadasListaCompras,
  listarTiposDespesas,
  obterListaCompras,
  obterListaComprasPorId,
  recusarItemListaCompras,
  recusarListaCompras,
  reverterItemListaCompras,
  comprarItemListaCompras,
  conferirItemListaCompras,
  desfazerConferenciaItemListaCompras,
  salvarItensListaCompras,
  salvarPagamentoListaCompras,
  type ListaCompraDto,
  type ListaCompraItemDto,
  type OpcaoCatalogo,
  type PreListaEstoqueMinimoItem,
  type RodadaResumoDto,
  type SalvarPagamentoListaInput,
} from '../../lib/api';
import { PreListaEstoqueMinimo } from './PreListaEstoqueMinimo';
import { PagamentoOrcamentoForm } from '../pagamentos/PagamentoOrcamentoForm';
import {
  derivarMetodoPagamento,
  estadoPreferencia,
  PREFERENCIA_VAZIA,
  rotuloFormaPagamento,
  rotuloMetodoPagamento,
  type PreferenciaPagamentoFormulario,
} from '../pagamentos/pagamento-aprovacao';
import { gerarPdfListaCompras } from '../../lib/export/lista-compras-pdf';
import { brl } from '../../lib/format';
import {
  dataCompraItem,
  formatarData,
  revendedorItem,
  MESES_CURTOS,
  modoDaLista,
  nomeItem,
  podeAprovar,
  podeComprar,
  podeEditarItens,
  podeEnviar,
  progressoCompras,
  saldoItem,
  subtituloItem,
  totalEstimado,
  totalGasto,
  unidadeItem,
  valorTotalItem,
  valorUnitarioItem,
} from '../../lib/lista-compras';
import type { SetorCompra, StatusListaCompra, TipoListaCompra } from '../../schemas';
import { type TipoDespesa } from '../../lib/api';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { InputMoeda } from '../ui/input-moeda';
import { Label } from '../ui/label';
import { StatusBadge } from '../ui/StatusBadge';
import { selectCompactClasses as selectClasses } from '../ui/form-classes';

type RascunhoItem = {
  itemId: number;
  quantidade: number;
  revendedorId: number | null;
  valorUnitario: number | null;
  dataCompra: string | null;
};

type EdicaoCompra = {
  revendedorId: string;
  valorUnitario: string;
  dataCompra: string;
};

function hoje(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Preferência → corpo do POST /listas-compras/:id/pagamento. */
function corpoPagamentoInput(
  p: PreferenciaPagamentoFormulario,
): SalvarPagamentoListaInput {
  const temForma = p.formaPagamento !== null;
  return {
    formaPagamento: p.formaPagamento,
    // Método derivado (nunca escolhido pelo usuário) — servidor deriva de
    // novo; mandamos para o cliente bater com o que será persistido.
    metodoPagamento: derivarMetodoPagamento(
      p.formaPagamento,
      p.numeroParcelas,
      p.dataPrimeiraParcela,
    ),
    numeroParcelas: temForma ? p.numeroParcelas : null,
    dataPrimeiraParcela: temForma && p.dataPrimeiraParcela ? p.dataPrimeiraParcela : null,
  };
}

/** Assinatura de uma preferência (compara formulário × servidor). */
function assinaturaPagamento(p: PreferenciaPagamentoFormulario): string {
  const temForma = p.formaPagamento !== null;
  return [
    p.formaPagamento ?? '',
    temForma ? String(p.numeroParcelas) : '',
    temForma ? p.dataPrimeiraParcela : '',
  ].join('|');
}

function mesmoPagamento(
  a: PreferenciaPagamentoFormulario,
  b: PreferenciaPagamentoFormulario,
): boolean {
  return assinaturaPagamento(a) === assinaturaPagamento(b);
}

const SETORES: { valor: SetorCompra; rotulo: string }[] = [
  { valor: 'LOJA', rotulo: 'Loja' },
  { valor: 'ALMOXARIFADO', rotulo: 'Almoxarifado' },
];

const ROTULOS_STATUS: Record<StatusListaCompra, string> = {
  ABERTA: 'Aberta',
  ENVIADA: 'Aguardando Aprovação',
  APROVADA: 'Aprovada',
  RECUSADA: 'Recusada',
  COMPRADA: 'Comprada',
};

function mensagemErro(e: unknown): string {
  if (e instanceof Error && e.message) return e.message;
  return 'Erro inesperado. Tente novamente.';
}

function fmtQtd(v: number | string): string {
  return Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
}

function idDaEntidade(item: ListaCompraItemDto): number {
  return item.material?.id ?? item.epi?.id ?? item.equipamento?.id ?? 0;
}

function itensParaRascunho(lista: ListaCompraDto | null): RascunhoItem[] {
  if (!lista) return [];
  return lista.itens
    .map((item) => ({
      itemId: idDaEntidade(item),
      quantidade: Number(item.quantidade),
      revendedorId: item.revendedorId ?? revendedorItem(item)?.id ?? null,
      valorUnitario: valorUnitarioItem(item),
      dataCompra: dataCompraItem(item),
    }))
    .filter((r) => r.itemId > 0 && r.quantidade > 0);
}

function normalizarRotulo(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function carregarCatalogo(tipo: TipoListaCompra): Promise<OpcaoCatalogo[]> {
  let itens: any[];
  if (tipo === 'DESPESAS_EXTRAS' || tipo === 'MATERIAL') {
    itens = await listarMateriais({ tipo });
  } else if (tipo === 'EPI') {
    itens = await listarEpis({ ativo: true });
  } else {
    itens = await listarEquipamentos({ ativo: true });
  }
  const filtrados = itens.filter((item) => {
    if (tipo === 'EPI' || tipo === 'EQUIPAMENTO') return item.ativo;
    return item.status === 'ATIVO';
  });

  if (tipo === 'EQUIPAMENTO') {
    // Equipamentos têm `descricao` (não `nome`) e vários registros podem
    // compartilhar a mesma descrição. Exibe o nome uma única vez por descrição.
    const vistosId = new Set<number>();
    const vistosNome = new Set<string>();
    const opcoes: OpcaoCatalogo[] = [];
    for (const e of filtrados) {
      if (vistosId.has(e.id)) continue;
      vistosId.add(e.id);
      const descricao = String(e.descricao ?? '').trim();
      if (!descricao) continue;
      const chave = normalizarRotulo(descricao);
      if (vistosNome.has(chave)) continue;
      vistosNome.add(chave);
      opcoes.push({
        id: e.id,
        nome: descricao,
        unidade: null,
        saldo: null,
        custoUnitario: null,
        revendedorId: e.revendedorId ?? null,
      });
    }
    return opcoes;
  }

  const mapItem = tipo === 'EPI'
    ? (e: any) => ({
        id: e.id,
        nome: e.nome,
        unidade: e.unidadeMedida?.nome ?? null,
        saldo: e.quantidade,
        custoUnitario: e.custoUnitario ?? null,
        revendedorId: e.revendedorId ?? null,
        numeroPatrimonio: e.numeroPatrimonio ?? null,
      })
    : (m: any) => ({
        id: m.id,
        nome: m.nome,
        unidade: m.unidade?.nome ?? null,
        saldo: m.saldo?.saldo ?? null,
        custoUnitario: m.custoUnitario ?? null,
        revendedorId: m.revendedorId ?? null,
      });
  const maped = filtrados.map(mapItem);
  // Remove duplicates by id, keeping first occurrence
  const seen = new Set<number>();
  return maped.filter((op) => {
    if (seen.has(op.id)) return false;
    seen.add(op.id);
    return true;
  });
}

export function ListaComprasView({
  tipo,
  titulo,
}: {
  tipo: TipoListaCompra;
  titulo: string;
}) {
  const { user } = useAuth();
  const podeCriar = user?.permissoes.includes('criar_lista_compras') ?? false;
  const podeAprovarPerm = user?.permissoes.includes('aprovar_lista_compras') ?? false;
  const ehAdmin = [
    ...(user?.papeis ?? []),
    ...(user?.papel ? [user.papel] : []),
  ].some((p) => {
    const n = p.trim().toUpperCase();
    return n === 'ADMIN' || n === 'ADMINISTRATIVO';
  });

  const [ano, setAno] = useState(() => new Date().getFullYear());
  const [mesAtual, setMesAtual] = useState(() => new Date().getMonth() + 1);
  const [setor, setSetor] = useState<SetorCompra>('LOJA');

  const [lista, setLista] = useState<ListaCompraDto | null>(null);
  const [opcoes, setOpcoes] = useState<OpcaoCatalogo[]>([]);
  const [rascunho, setRascunho] = useState<RascunhoItem[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const [revendedores, setRevendedores] = useState<
    { id: number; nome: string }[]
  >([]);
  const [compras, setCompras] = useState<Record<number, EdicaoCompra>>({});

  // Pagamento vale para a compra inteira (não por item): forma + parcelas +
  // data da 1ª parcela. O método (AVISTA/APRAZO/PARCELADO) é derivado.
  const [pagamento, setPagamento] = useState<PreferenciaPagamentoFormulario>(
    PREFERENCIA_VAZIA,
  );
  // Assinatura do último pagamento tentado — evita reenvio em loop quando o
  // servidor rejeita (ex.: lista fora de APROVADA/ENVIADA).
  const pagamentoTentadoRef = useRef<string | null>(null);

  const [selItemId, setSelItemId] = useState<number | ''>('');
  const [selQtd, setSelQtd] = useState('1');
  const [selRevendedorId, setSelRevendedorId] = useState<number | ''>('');
  const [selValorUnitario, setSelValorUnitario] = useState('');
  const [selDataCompra, setSelDataCompra] = useState(hoje);
  const [novoItemAberto, setNovoItemAberto] = useState(false);
  const [tipoDespesaId, setTipoDespesaId] = useState<number | ''>('');
  const [tiposDespesas, setTiposDespesas] = useState<TipoDespesa[]>([]);
  
  // Load expense types when component mounts
  useEffect(() => {
    listarTiposDespesas()
      .then(setTiposDespesas)
      .catch(() => {});
  }, []);

  const [novoItemId, setNovoItemId] = useState<number | ''>('');
  const [novoItemQtd, setNovoItemQtd] = useState('1');
  const [novoItemRevendedorId, setNovoItemRevendedorId] = useState<number | ''>('');
  const [novoItemValor, setNovoItemValor] = useState('');
  const [novoItemData, setNovoItemData] = useState(hoje);

  const modo = modoDaLista(lista?.status ?? null);
  const ehMaterial = tipo === 'MATERIAL' || tipo === 'DESPESAS_EXTRAS';
  // Salvar e Enviar exigem ao menos um item do catálogo na lista.
  const rascunhoVazio = rascunho.length === 0;

  const [rodadas, setRodadas] = useState<RodadaResumoDto[]>([]);
  const [preLista, setPreLista] = useState<PreListaEstoqueMinimoItem[]>([]);
  const chaveRodadas = `${tipo}|${setor}|${mesAtual}|${ano}|${tipoDespesaId}`;
  const [criandoNova, setCriandoNova] = useState(false);
  const [selecaoRodada, setSelecaoRodada] = useState<{
    chave: string;
    id: number;
  } | null>(null);
  const rodadaSelecionadaId =
    selecaoRodada?.chave === chaveRodadas ? selecaoRodada.id : null;

  useEffect(() => {
    setCriandoNova(false);
  }, [chaveRodadas]);

  function iniciarNovaCompra() {
    setCriandoNova(true);
    setLista(null);
    setRascunho([]);
    setErro(null);
  }

  function incluirDaPreLista(
    selecionados: Array<{ item: PreListaEstoqueMinimoItem; quantidade: number }>,
  ) {
    if (selecionados.length === 0) return;
    const precisaNovaLista = lista !== null && !podeEditarItens(modo);
    if (precisaNovaLista) {
      setCriandoNova(true);
      setLista(null);
    }
    const base = precisaNovaLista ? [] : rascunho;
    const proximo = [...base];
    for (const { item, quantidade } of selecionados) {
      const idx = proximo.findIndex((r) => r.itemId === item.id);
      if (idx >= 0) {
        proximo[idx] = {
          ...proximo[idx],
          quantidade: proximo[idx].quantidade + quantidade,
        };
      } else {
        proximo.push({
          itemId: item.id,
          quantidade,
          revendedorId: item.fornecedorId,
          valorUnitario: item.custoUnitario,
          dataCompra: hoje(),
        });
      }
    }
    setRascunho(proximo);
    setErro(null);
  }

  const idsJaNaLista = useMemo(
    () => new Set(rascunho.map((r) => r.itemId)),
    [rascunho],
  );

  const carregamentoRef = useRef(0);
  const carregarLista = useCallback(async () => {
    if (tipo === 'DESPESAS_EXTRAS' && tipoDespesaId === '') {
      setLista(null);
      setRascunho([]);
      setRodadas([]);
      return;
    }
    const id = ++carregamentoRef.current;
    const chave = {
      tipo,
      setor,
      mes: mesAtual,
      ano,
      tipoDespesaId: tipoDespesaId === '' ? undefined : tipoDespesaId,
    };
    const [respostaRodadas, respostaLista] = await Promise.all([
      listarRodadasListaCompras(chave),
      rodadaSelecionadaId !== null
        ? obterListaComprasPorId(rodadaSelecionadaId)
        : obterListaCompras(chave),
    ]);
    if (id !== carregamentoRef.current) return;
    setRodadas(respostaRodadas);
    const nova = respostaLista ?? null;
    setLista(nova);
    setRascunho(itensParaRascunho(nova));
  }, [tipo, setor, mesAtual, ano, tipoDespesaId, rodadaSelecionadaId]);

  useEffect(() => {
    let cancelado = false;
    setCarregando(true);
    setErro(null);
    carregarLista()
      .then(() => {
        if (!cancelado) setCarregando(false);
      })
      .catch((e: unknown) => {
        if (!cancelado) {
          setErro(mensagemErro(e));
          setCarregando(false);
        }
      });
    return () => {
      cancelado = true;
    };
  }, [carregarLista]);

  useEffect(() => {
    let cancelado = false;
    carregarCatalogo(tipo)
      .then((ops) => {
        if (!cancelado) {
          setOpcoes(ops);
          setSelItemId('');
        }
      })
      .catch((e: unknown) => {
        if (!cancelado) setErro(mensagemErro(e));
      });
    if (tipo === 'MATERIAL' || tipo === 'EPI' || tipo === 'EQUIPAMENTO') {
      listarPreListaEstoqueMinimo(tipo)
        .then((itens) => {
          if (!cancelado) setPreLista(itens);
        })
        .catch(() => {
          if (!cancelado) setPreLista([]);
        });
    } else {
      setPreLista([]);
    }
    return () => {
      cancelado = true;
    };
  }, [tipo]);

  useEffect(() => {
    let cancelado = false;
    async function carregar() {
      const doTipo = await catalogos.revendedoresApi.listar(tipo);
      let ativos = doTipo.filter((f) => f.ativo);
      if (ativos.length === 0) {
        const todos = await catalogos.revendedoresApi.listar();
        ativos = todos.filter((f) => f.ativo);
      }
      if (cancelado) return;
      setRevendedores(ativos.map((f) => ({ id: f.id, nome: f.nome })));
    }
    carregar().catch((e: unknown) => {
      if (!cancelado) setErro(mensagemErro(e));
    });
    return () => {
      cancelado = true;
    };
  }, [tipo]);

  const recarregarSilencioso = useCallback(async () => {
    try {
      await carregarLista();
      setErro(null);
    } catch (e) {
      setErro(mensagemErro(e));
    }
  }, [carregarLista]);

  const executar = useCallback(
    async (acao: () => Promise<unknown>): Promise<boolean> => {
      setOcupado(true);
      setErro(null);
      try {
        await acao();
        await recarregarSilencioso();
        return true;
      } catch (e) {
        setErro(mensagemErro(e));
        return false;
      } finally {
        setOcupado(false);
      }
    },
    [recarregarSilencioso],
  );

  // Preferência como o servidor a enxerga (data vira yyyy-mm-dd).
  const pagamentoServidor = useMemo<PreferenciaPagamentoFormulario>(
    () => ({
      formaPagamento: lista?.formaPagamento ?? null,
      numeroParcelas: lista?.numeroParcelas ?? 1,
      dataPrimeiraParcela: lista?.dataPrimeiraParcela
        ? lista.dataPrimeiraParcela.slice(0, 10)
        : '',
    }),
    [lista?.formaPagamento, lista?.numeroParcelas, lista?.dataPrimeiraParcela],
  );

  // Mantém o formulário em sincronia com a lista carregada. Um rascunho
  // parcial (forma sem data ainda) é do usuário e sobrevive a reloads.
  useEffect(() => {
    setPagamento((atual) =>
      estadoPreferencia(atual) === 'parcial' ? atual : pagamentoServidor,
    );
  }, [pagamentoServidor]);

  // O servidor só aceita pagamento em lista APROVADA/ENVIADA. Fora disso o
  // POST é inútil e devolveria 409 "Pagamento só em listas aprovadas (ou
  // enviadas)" — um banner que apareceria sem o usuário ter feito nada.
  const podeGravarPagamento =
    lista?.status === 'APROVADA' || lista?.status === 'ENVIADA';

  const salvarPagamentoLista = useCallback(
    async (p: PreferenciaPagamentoFormulario) => {
      if (!lista) return;
      try {
        await salvarPagamentoListaCompras(lista.id, corpoPagamentoInput(p));
        await recarregarSilencioso();
      } catch {
        // Salvamento automático em background: falha não vira banner na
        // página (ex.: lista que saiu de APROVADA no meio do caminho). O
        // valor segue no formulário e o clique em "Comprar" regrava junto
        // com os itens, quando o erro real fica visível.
      }
    },
    [lista, recarregarSilencioso],
  );

  // Pagamento da compra inteira: salva sozinho quando a preferência fica
  // completa ('valido') ou é limpa ('vazio'); estado parcial fica só no
  // cliente. Cada valor é enviado no máximo uma vez (uma falha não entra
  // em loop — o próximo clique reenvia).
  useEffect(() => {
    if (!lista || ocupado) return;
    if (!podeGravarPagamento) return;
    if (estadoPreferencia(pagamento) === 'parcial') return;
    if (mesmoPagamento(pagamento, pagamentoServidor)) {
      pagamentoTentadoRef.current = assinaturaPagamento(pagamento);
      return;
    }
    const assinatura = assinaturaPagamento(pagamento);
    if (assinatura === pagamentoTentadoRef.current) return;
    pagamentoTentadoRef.current = assinatura;
    void salvarPagamentoLista(pagamento);
  }, [
    pagamento,
    pagamentoServidor,
    ocupado,
    lista,
    podeGravarPagamento,
    salvarPagamentoLista,
  ]);

  const nomesRascunho = useMemo(() => {
    const mapa = new Map<number, string>();
    for (const op of opcoes) mapa.set(op.id, op.nome);
    for (const item of lista?.itens ?? []) mapa.set(idDaEntidade(item), nomeItem(item));
    return mapa;
  }, [lista, opcoes]);

  const estimado = useMemo(
    () => (lista ? totalEstimado(lista.itens) : null),
    [lista],
  );
  const gasto = useMemo(
    () => (lista ? totalGasto(lista.itens) : 0),
    [lista],
  );
  const temCustoReal = useMemo(
    () =>
      lista?.itens.some((i) => i.custoReal !== null && i.custoReal !== undefined) ??
      false,
    [lista],
  );
  // Base da prévia de parcelas: custo real já lançado; sem nada lançado,
  // cai no total estimado (valorUnitario × qtd).
  const valorBasePagamento = gasto > 0 ? gasto : (estimado ?? 0);
  const progresso = useMemo(
    () => progressoCompras(lista?.itens ?? []),
    [lista],
  );

  const rotuloSetor = SETORES.find((s) => s.valor === setor)?.rotulo ?? setor;

  function selecionarItemDoCatalogo(valor: number | '') {
    setSelItemId(valor);
    const op = opcoes.find((o) => o.id === valor);
    setSelRevendedorId(op?.revendedorId ?? '');
    setSelValorUnitario(op?.custoUnitario != null ? String(op.custoUnitario) : '');
    setSelDataCompra(hoje());
  }

  function numero(valor: string): number | null {
    const limpo = valor.trim().replace(',', '.');
    if (!limpo) return null;
    const n = Number(limpo);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }

  function adicionarAoRascunho() {
    if (selItemId === '') return;
    const qtd = Number(selQtd);
    if (!Number.isFinite(qtd) || qtd <= 0) {
      setErro('Quantidade inválida.');
      return;
    }
    const revendedorId = selRevendedorId === '' ? null : selRevendedorId;
    const valorUnitario = numero(selValorUnitario);
    const dataCompra = selDataCompra || null;
    setRascunho((atual) => {
      const existente = atual.find((r) => r.itemId === selItemId);
      if (existente) {
        return atual.map((r) =>
          r.itemId === selItemId
            ? {
                ...r,
                quantidade: r.quantidade + qtd,
                revendedorId,
                valorUnitario,
                dataCompra,
              }
            : r,
        );
      }
      return [
        ...atual,
        { itemId: selItemId, quantidade: qtd, revendedorId, valorUnitario, dataCompra },
      ];
    });
    setSelItemId('');
    setSelQtd('1');
    setSelRevendedorId('');
    setSelValorUnitario('');
    setSelDataCompra(hoje());
    setErro(null);
  }

  function atualizarRascunho(itemId: number, patch: Partial<RascunhoItem>) {
    setRascunho((atual) =>
      atual.map((r) => (r.itemId === itemId ? { ...r, ...patch } : r)),
    );
  }

  function edicaoCompra(item: ListaCompraItemDto): EdicaoCompra {
    return (
      compras[item.id] ?? {
        revendedorId: String(
          item.revendedorId ?? revendedorItem(item)?.id ?? '',
        ),
        valorUnitario:
          item.valorUnitario != null
            ? String(item.valorUnitario)
            : valorUnitarioItem(item) != null
              ? String(valorUnitarioItem(item))
              : '',
        dataCompra: (item.dataCompra ?? hoje()).slice(0, 10),
      }
    );
  }

  function atualizarCompra(itemId: number, patch: Partial<EdicaoCompra>) {
    setCompras((atual) => ({
      ...atual,
      [itemId]: { ...edicaoCompraById(itemId), ...patch },
    }));
  }

  function edicaoCompraById(itemId: number): EdicaoCompra {
    const item = lista?.itens.find((i) => i.id === itemId);
    if (!item)
      return {
        revendedorId: '',
        valorUnitario: '',
        dataCompra: hoje(),
      };
    return edicaoCompra(item);
  }

  async function salvarRascunho() {
    if (rascunhoVazio) {
      setErro('Adicione ao menos um item do catálogo antes de salvar.');
      return;
    }
    const eraNova = criandoNova;
    await executar(async () => {
      const salva = await salvarItensListaCompras(
        tipo,
        setor,
        mesAtual,
        ano,
        rascunho,
        tipoDespesaId === '' ? (lista?.tipoDespesaId ?? undefined) : tipoDespesaId,
        eraNova ? true : undefined,
      );
      if (eraNova) {
        setCriandoNova(false);
        setSelecaoRodada({ chave: chaveRodadas, id: salva.id });
      }
    });
  }

  async function enviar() {
    if (!lista && !criandoNova) return;
    if (rascunhoVazio) {
      setErro(
        'Adicione ao menos um item do catálogo antes de enviar para aprovação.',
      );
      return;
    }
    const eraNova = criandoNova;
    await executar(async () => {
      const salva = await salvarItensListaCompras(
        tipo,
        setor,
        mesAtual,
        ano,
        rascunho,
        tipoDespesaId === '' ? (lista?.tipoDespesaId ?? undefined) : tipoDespesaId,
        eraNova ? true : undefined,
      );
      await enviarListaCompras(salva.id);
      if (eraNova) {
        setCriandoNova(false);
        setSelecaoRodada({ chave: chaveRodadas, id: salva.id });
      }
    });
  }

  async function aprovar() {
    if (!lista) return;
    await executar(() => aprovarListaCompras(lista.id));
  }

  async function recusar() {
    if (!lista) return;
    const motivo = window.prompt('Motivo da recusa:');
    if (motivo === null) return;
    const limpo = motivo.trim();
    if (!limpo) {
      setErro('Informe o motivo da recusa.');
      return;
    }
    await executar(() => recusarListaCompras(lista.id, limpo));
  }

  async function recusarItem(itemId: number) {
    if (!lista) return;
    await executar(() => recusarItemListaCompras(lista.id, itemId));
  }

  async function reverterItem(itemId: number) {
    if (!lista) return;
    await executar(() => reverterItemListaCompras(lista.id, itemId));
  }

  async function conferirItem(itemId: number) {
    if (!lista) return;
    await executar(() => conferirItemListaCompras(lista.id, itemId));
  }

  async function desfazerConferenciaItem(itemId: number) {
    if (!lista) return;
    await executar(() => desfazerConferenciaItemListaCompras(lista.id, itemId));
  }

  async function adicionarItemNaAprovacao() {
    if (!lista || novoItemId === '') return;
    const qtd = Number(novoItemQtd);
    if (!Number.isFinite(qtd) || qtd <= 0) {
      setErro('Quantidade inválida.');
      return;
    }
    const existentes = itensParaRascunho(lista);
    const mesclados = (() => {
      const base = existentes.filter((r) => r.itemId !== novoItemId);
      const atual = existentes.find((r) => r.itemId === novoItemId);
      return [
        ...base,
        {
          itemId: novoItemId,
          quantidade: (atual?.quantidade ?? 0) + qtd,
          revendedorId:
            novoItemRevendedorId === '' ? (atual?.revendedorId ?? null) : novoItemRevendedorId,
          valorUnitario: numero(novoItemValor) ?? atual?.valorUnitario ?? null,
          dataCompra: novoItemData || atual?.dataCompra || null,
        },
      ];
    })();
    const salvo = await executar(() =>
      salvarItensListaCompras(
        tipo,
        setor,
        mesAtual,
        ano,
        mesclados,
        tipoDespesaId === '' ? (lista.tipoDespesaId ?? undefined) : tipoDespesaId,
      ),
    );
    if (salvo) {
      setNovoItemAberto(false);
      setNovoItemId('');
      setNovoItemQtd('1');
      setNovoItemRevendedorId('');
      setNovoItemValor('');
      setNovoItemData(hoje());
    }
  }

  function itensPendentesCompra(): ListaCompraItemDto[] {
    if (!lista) return [];
    return lista.itens.filter(
      (item) =>
        item.status !== 'COMPRADO' &&
        item.status !== 'CONFERIDO' &&
        item.status !== 'RECUSADO',
    );
  }

  async function comprarLista() {
    if (!lista) return;
    const pendentes = itensPendentesCompra();
    if (pendentes.length === 0) return;
    if (
      !window.confirm(
        `Confirmar compra de ${pendentes.length} item(ns) da lista?`,
      )
    ) {
      return;
    }
    setOcupado(true);
    setErro(null);
    try {
      // Pagamento é da compra inteira: salva uma vez antes dos itens.
      await salvarPagamentoListaCompras(
        lista.id,
        corpoPagamentoInput(pagamento),
      );
      for (const item of pendentes) {
        const edicao = edicaoCompra(item);
        const valorUnitario = numero(edicao.valorUnitario);
        const dataCompra = edicao.dataCompra || null;
        const revendedorId =
          edicao.revendedorId === '' ? null : Number(edicao.revendedorId);
        await comprarItemListaCompras(lista.id, item.id, {
          valorUnitario: valorUnitario ?? undefined,
          revendedorId,
          dataCompra,
        });
      }
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      await recarregarSilencioso();
      setOcupado(false);
    }
  }

  function tabelaItens() {
    if (!lista) return null;
    if (lista.itens.length === 0) {
      return <p className="text-sm text-muted-foreground">Nenhum item na lista.</p>;
    }
    const mostrarDetalhesMaterial = ehMaterial;
    const mostrarAcoes =
      modo === 'aprovacao' ||
      lista.itens.some((i) => i.status === 'COMPRADO' || i.status === 'CONFERIDO');
    const acaoAprovacao = podeAprovarPerm && podeAprovar(modo);
    const acaoCompra = podeAprovarPerm && podeComprar(modo);

    return (
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <th className="px-3 py-2">Item</th>
              {mostrarDetalhesMaterial && <th className="px-3 py-2">Un.</th>}
              {mostrarDetalhesMaterial && (
                <th className="px-3 py-2 text-right">Saldo</th>
              )}
              <th className="px-3 py-2 text-right">Qtd</th>
              <th className="px-3 py-2">Revendedor</th>
              <th className="px-3 py-2 text-right">Valor unit.</th>
              <th className="px-3 py-2 text-right">Valor total</th>
              <th className="px-3 py-2">Data</th>
              <th className="px-3 py-2">Status</th>
              {mostrarAcoes && <th className="px-3 py-2 text-right">Ações</th>}
            </tr>
          </thead>
          <tbody>
            {lista.itens.map((item) => {
              const editavel =
                modo === 'compra' &&
                item.status !== 'COMPRADO' &&
                item.status !== 'CONFERIDO';
              const edicao = edicaoCompra(item);
              const unitarioExibido = editavel
                ? numero(edicao.valorUnitario)
                : valorUnitarioItem(item);
              const totalExibido = editavel
                ? unitarioExibido !== null
                  ? unitarioExibido * Number(item.quantidade)
                  : valorTotalItem(item)
                : valorTotalItem(item);
              return (
                <tr key={item.id} className="border-b last:border-0">
                  <td className="px-3 py-2">
                    <span className="font-medium">{nomeItem(item)}</span>
                    {(tipo === 'EPI' || tipo === 'EQUIPAMENTO') && (
                      <span className="block text-xs text-muted-foreground">
                        {subtituloItem(item, tipo)}
                      </span>
                    )}
                    {item.automatico && (
                      <span className="mt-0.5 block">
                        <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                          Automático
                        </span>
                        {item.saldoNoDisparo != null &&
                          item.quantidadeMinimaNoDisparo != null && (
                            <span className="block text-xs text-muted-foreground">
                              Saldo no disparo: {fmtQtd(item.saldoNoDisparo)} ·
                              Mínima: {fmtQtd(item.quantidadeMinimaNoDisparo)}
                            </span>
                          )}
                      </span>
                    )}
                  </td>
                  {mostrarDetalhesMaterial && (
                    <td className="px-3 py-2">{unidadeItem(item)}</td>
                  )}
                  {mostrarDetalhesMaterial && (
                    <td className="px-3 py-2 text-right">
                      {saldoItem(item) ?? '—'}
                    </td>
                  )}
                  <td className="px-3 py-2 text-right">{fmtQtd(item.quantidade)}</td>
                  <td className="px-3 py-2">
                    {editavel ? (
                      <select
                        value={edicao.revendedorId}
                        onChange={(e) =>
                          atualizarCompra(item.id, { revendedorId: e.target.value })
                        }
                        className={selectClasses}
                        disabled={ocupado || !acaoCompra}
                      >
                        <option value="">—</option>
                        {revendedores.map((f) => (
                          <option key={f.id} value={f.id}>{f.nome}</option>
                        ))}
                      </select>
                    ) : (
                      revendedorItem(item)?.nome ?? '—'
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {editavel ? (
                      <InputMoeda
                        id={`compra-valor-${item.id}`}
                        value={edicao.valorUnitario}
                        onChange={(v) =>
                          atualizarCompra(item.id, { valorUnitario: v !== undefined ? String(v) : '' })
                        }
                        disabled={ocupado || !acaoCompra}
                      />
                    ) : unitarioExibido !== null ? (
                      brl(unitarioExibido)
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-3 py-2 text-right font-medium">
                    {totalExibido !== null ? brl(totalExibido) : '—'}
                  </td>
                  <td className="px-3 py-2">
                    {editavel ? (
                      <Input
                        type="date"
                        value={edicao.dataCompra}
                        onChange={(e) =>
                          atualizarCompra(item.id, { dataCompra: e.target.value })
                        }
                        className="w-36"
                        disabled={ocupado || !acaoCompra}
                      />
                    ) : (
                      formatarData(dataCompraItem(item))
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <StatusBadge status={item.status} size="sm" />
                  </td>
                  {mostrarAcoes && (
                    <td className="px-3 py-2 text-right">
                      {modo === 'aprovacao' && item.status === 'PENDENTE' && (
                        <Button
                          variant="destructive"
                          size="sm"
                          disabled={ocupado || !acaoAprovacao}
                          onClick={() => recusarItem(item.id)}
                        >
                          Recusar item
                        </Button>
                      )}
                      {modo === 'aprovacao' && item.status === 'RECUSADO' && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={ocupado || !acaoAprovacao}
                          onClick={() => reverterItem(item.id)}
                        >
                          Reverter
                        </Button>
                      )}
                      {item.status === 'COMPRADO' && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={ocupado}
                          className="border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/10"
                          onClick={() => conferirItem(item.id)}
                        >
                          Conferir
                        </Button>
                      )}
                      {item.status === 'CONFERIDO' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={ocupado}
                          className="text-xs text-muted-foreground hover:text-foreground"
                          onClick={() => desfazerConferenciaItem(item.id)}
                        >
                          Desfazer
                        </Button>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  function conteudoEdicao() {
    return (
      <>
        <form
          className="grid grid-cols-2 gap-3 rounded-lg bg-muted/30 p-3 sm:grid-cols-3 lg:grid-cols-[minmax(0,2.25fr)_5.5rem_minmax(0,1.4fr)_7.5rem_9.5rem_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            adicionarAoRascunho();
          }}
        >
          <div className="col-span-2 space-y-1.5 sm:col-span-3 lg:col-span-1">
            <Label htmlFor="item-catalogo">Item do catálogo</Label>
            <select
              id="item-catalogo"
              required
              value={selItemId === '' ? '' : String(selItemId)}
              onChange={(e) =>
                selecionarItemDoCatalogo(
                  e.target.value === '' ? '' : Number(e.target.value),
                )
              }
              className={selectClasses}
            >
              <option value="">Selecione um item...</option>
              {opcoes.map((op) => (
                <option key={op.id} value={op.id}>
                  {op.nome}
                  {op.numeroPatrimonio ? ` — Patr. ${op.numeroPatrimonio}` : ''}
                  {op.unidade ? ` (${op.unidade})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="item-qtd">Qtd</Label>
            <Input
              id="item-qtd"
              type="number"
              required
              min="0.001"
              step="any"
              value={selQtd}
              onChange={(e) => setSelQtd(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
              <Label htmlFor="item-revendedor">Revendedor</Label>
            <select
              id="item-revendedor"
              value={selRevendedorId === '' ? '' : String(selRevendedorId)}
              onChange={(e) =>
                setSelRevendedorId(
                  e.target.value === '' ? '' : Number(e.target.value),
                )
              }
              className={selectClasses}
            >
              <option value="">—</option>
              {revendedores.map((f) => (
                <option key={f.id} value={f.id}>{f.nome}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="item-valor">Valor unit.</Label>
            <InputMoeda
              id="item-valor"
              value={selValorUnitario}
              onChange={(v) => setSelValorUnitario(v !== undefined ? String(v) : '')}
            />
          </div>
          <div className="space-y-1.5">
              <Label htmlFor="item-data">Data</Label>
            <Input
              id="item-data"
              type="date"
              required
              value={selDataCompra}
              onChange={(e) => setSelDataCompra(e.target.value)}
            />
          </div>
          <Button
            type="submit"
            className="col-span-2 h-11 self-end sm:col-span-1"
            disabled={ocupado || !podeCriar}
          >
            Adicionar
          </Button>
        </form>

        {rascunho.length === 0 ? (
          <p className="rounded-lg border bg-muted/20 px-4 py-6 text-center text-sm text-muted-foreground">
            Nenhum item no rascunho.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <th className="px-3 py-2">Item</th>
                  <th className="px-3 py-2">Revendedor</th>
                  <th className="px-3 py-2 text-right">Valor unit.</th>
                  <th className="px-3 py-2 text-right">Qtd</th>
                  <th className="px-3 py-2 text-right">Valor total</th>
                  <th className="px-3 py-2">Data</th>
                  <th className="px-3 py-2 text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {rascunho.map((r) => (
                  <tr key={r.itemId} className="border-b last:border-0">
                    <td className="px-3 py-2 font-medium">
                      {nomesRascunho.get(r.itemId) ?? `#${r.itemId}`}
                    </td>
                    <td className="px-3 py-2">
                      <select
                        value={r.revendedorId === null ? '' : String(r.revendedorId)}
                        onChange={(e) =>
                          atualizarRascunho(r.itemId, {
                            revendedorId:
                              e.target.value === '' ? null : Number(e.target.value),
                          })
                        }
                        className={selectClasses}
                        disabled={ocupado || !podeCriar}
                      >
                        <option value="">—</option>
                        {revendedores.map((f) => (
                          <option key={f.id} value={f.id}>{f.nome}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <InputMoeda
                        id={`rascunho-valor-${r.itemId}`}
                        value={r.valorUnitario ?? undefined}
                        onChange={(v) =>
                          atualizarRascunho(r.itemId, {
                            valorUnitario: v !== undefined ? v : null,
                          })
                        }
                        disabled={ocupado || !podeCriar}
                      />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Input
                        type="number"
                        min="0.001"
                        step="any"
                        value={String(r.quantidade)}
                        onChange={(e) => {
                          const qtd = Number(e.target.value);
                          if (Number.isFinite(qtd) && qtd > 0) {
                            atualizarRascunho(r.itemId, { quantidade: qtd });
                          }
                        }}
                        className="w-20 text-right"
                        disabled={ocupado || !podeCriar}
                      />
                    </td>
                    <td className="px-3 py-2 text-right font-medium">
                      {r.valorUnitario !== null
                        ? brl(r.valorUnitario * r.quantidade)
                        : '—'}
                    </td>
                    <td className="px-3 py-2">
                      <Input
                        type="date"
                        value={r.dataCompra ? r.dataCompra.slice(0, 10) : ''}
                        onChange={(e) =>
                          atualizarRascunho(r.itemId, {
                            dataCompra: e.target.value || null,
                          })
                        }
                        className="w-36"
                        disabled={ocupado || !podeCriar}
                      />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={ocupado || !podeCriar}
                        onClick={() =>
                          setRascunho((atual) =>
                            atual.filter((x) => x.itemId !== r.itemId),
                          )
                        }
                      >
                        Remover
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-t pt-3 sm:justify-end">
          {rascunhoVazio && (
            <p className="mr-auto text-xs text-muted-foreground">
              Adicione ao menos um item do catálogo para salvar ou enviar.
            </p>
          )}
          <Button
            onClick={salvarRascunho}
            disabled={ocupado || !podeCriar || rascunhoVazio}
          >
            Salvar
          </Button>
          <Button
            variant="secondary"
            onClick={enviar}
            disabled={
              ocupado ||
              !podeCriar ||
              !lista ||
              !podeEnviar(modo) ||
              rascunhoVazio
            }
          >
            Enviar para aprovação
          </Button>
        </div>
      </>
    );
  }

  function conteudoAprovacao() {
    const usuarioEhCriador = Boolean(user?.id && lista?.enviadoPor?.id === user.id);
    const bloqueadoAutoAprovacao = usuarioEhCriador && !ehAdmin;
    const acao = podeAprovarPerm && podeAprovar(modo) && !bloqueadoAutoAprovacao;
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-muted-foreground">
            {lista?.itens.length ?? 0} item(ns)
          </span>
          {acao ? (
            <div className="flex flex-wrap gap-2">
              <Button onClick={aprovar} disabled={ocupado || !lista}>
                Aprovar
              </Button>
              <Button
                variant="destructive"
                onClick={recusar}
                disabled={ocupado || !lista}
              >
                Recusar
              </Button>
            </div>
          ) : bloqueadoAutoAprovacao && podeAprovar(modo) ? (
            <span className="text-xs italic text-amber-600 dark:text-amber-400">
              Você enviou esta lista. A autorização deve ser feita por outro perfil.
            </span>
          ) : null}
        </div>

        {tabelaItens()}

        {podeCriar && (!novoItemAberto ? (
          <button
            type="button"
            className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            onClick={() => setNovoItemAberto(true)}
          >
            + novo item
          </button>
        ) : (
          <form
            className="grid grid-cols-2 gap-3 rounded-lg bg-muted/30 p-3 sm:grid-cols-3 lg:grid-cols-[minmax(0,2.25fr)_5.5rem_minmax(0,1.4fr)_7.5rem_9.5rem_auto]"
            onSubmit={(e) => {
              e.preventDefault();
              void adicionarItemNaAprovacao();
            }}
          >
            <div className="col-span-2 space-y-1.5 sm:col-span-3 lg:col-span-1">
              <Label htmlFor="novo-item-cat">Item do catálogo</Label>
              <select
                id="novo-item-cat"
                required
                value={novoItemId === '' ? '' : String(novoItemId)}
                onChange={(e) => {
                  const valor = e.target.value === '' ? '' : Number(e.target.value);
                  setNovoItemId(valor);
                  const op = opcoes.find((o) => o.id === valor);
                  setNovoItemRevendedorId(op?.revendedorId ?? '');
                  setNovoItemValor(
                    op?.custoUnitario != null ? String(op.custoUnitario) : '',
                  );
                  setNovoItemData(hoje());
                }}
                className={selectClasses}
              >
                <option value="">Selecione um item...</option>
                {opcoes.map((op) => (
                  <option key={op.id} value={op.id}>
                    {op.nome}
                    {op.numeroPatrimonio ? ` — Patr. ${op.numeroPatrimonio}` : ''}
                    {op.unidade ? ` (${op.unidade})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="novo-item-qtd">Qtd</Label>
              <Input
                id="novo-item-qtd"
                type="number"
                required
                min="0.001"
                step="any"
                value={novoItemQtd}
                onChange={(e) => setNovoItemQtd(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="novo-item-revendedor">Revendedor</Label>
              <select
                id="novo-item-revendedor"
                value={
                  novoItemRevendedorId === '' ? '' : String(novoItemRevendedorId)
                }
                onChange={(e) =>
                  setNovoItemRevendedorId(
                    e.target.value === '' ? '' : Number(e.target.value),
                  )
                }
                className={selectClasses}
              >
                <option value="">—</option>
                {revendedores.map((f) => (
                  <option key={f.id} value={f.id}>{f.nome}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="novo-item-valor">Valor unit.</Label>
              <InputMoeda
                id="novo-item-valor"
                value={novoItemValor}
                onChange={(v) => setNovoItemValor(v !== undefined ? String(v) : '')}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="novo-item-data">Data</Label>
              <Input
                id="novo-item-data"
                type="date"
                required
                value={novoItemData}
                onChange={(e) => setNovoItemData(e.target.value)}
              />
            </div>
            <div className="col-span-2 flex items-end gap-2 sm:col-span-1">
              <Button
                type="submit"
                className="h-11"
                disabled={ocupado || !podeCriar || !podeAprovar(modo)}
              >
                Adicionar
              </Button>
              <Button
                type="button"
                className="h-11"
                variant="ghost"
                onClick={() => setNovoItemAberto(false)}
              >
                Cancelar
              </Button>
            </div>
          </form>
        ))}
      </div>
    );
  }

  function conteudoCompra() {
    const acao = podeAprovarPerm && podeComprar(modo);
    const pendentes = itensPendentesCompra().length;
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-muted-foreground">
            {lista?.itens.length ?? 0} item(ns) · {pendentes} pendente(s)
          </span>
          {acao && (
            <Button
              onClick={comprarLista}
              disabled={ocupado || !lista || pendentes === 0}
            >
              Comprar
            </Button>
          )}
        </div>

        {acao && lista && (
          <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
            <PagamentoOrcamentoForm
              valorTotal={valorBasePagamento}
              valor={pagamento}
              onChange={setPagamento}
              disabled={ocupado}
            />
            <p className="text-xs text-muted-foreground">
              Vale para todos os itens desta compra. O pagamento é salvo
              automaticamente quando a preferência fica completa — e também
              no clique em &quot;Comprar&quot;.
            </p>
          </div>
        )}

        {tabelaItens()}
      </div>
    );
  }

  const tipoDespesaObj = tiposDespesas.find((t) => t.id === tipoDespesaId);
  const tituloExibido =
    tipo === 'DESPESAS_EXTRAS' && tipoDespesaObj
      ? `${titulo} - ${tipoDespesaObj.nome}`
      : titulo;

  const indiceRodada = lista
    ? rodadas.findIndex((r) => r.id === lista.id)
    : -1;
  const numeroRodada = indiceRodada >= 0 ? indiceRodada + 1 : null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {tituloExibido}
          </h1>
          <p className="text-sm text-muted-foreground">
            {rotuloSetor} · {MESES_CURTOS[mesAtual - 1]}/{ano}
          </p>
        </div>
      </header>

      {erro && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {erro}
        </p>
      )}

      {tipo === 'DESPESAS_EXTRAS' && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3 shadow-sm">
          <Label htmlFor="tipo-despesa-filtro" className="text-sm font-medium">
            Tipo de despesa:
          </Label>
          <select
            id="tipo-despesa-filtro"
            value={tipoDespesaId === '' ? '' : String(tipoDespesaId)}
            onChange={(e) =>
              setTipoDespesaId(
                e.target.value === '' ? '' : Number(e.target.value),
              )
            }
            className="h-9 min-w-64 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            disabled={ocupado}
          >
            <option value="">Selecione um tipo de despesa...</option>
            {tiposDespesas
              .filter((t) => t.ativo)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                </option>
              ))}
          </select>
        </div>
      )}

      <div className="flex flex-wrap gap-1">
        {SETORES.map((s) => (
          <button
            key={s.valor}
            type="button"
            disabled={ocupado}
            onClick={() => setSetor(s.valor)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              setor === s.valor
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:bg-muted/70'
            }`}
          >
            {s.rotulo}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            disabled={ocupado}
            onClick={() => setAno((a) => Math.min(2100, Math.max(2020, a - 1)))}
            aria-label="Ano anterior"
          >
            −
          </Button>
          <span className="w-14 text-center text-sm font-semibold">{ano}</span>
          <Button
            variant="outline"
            size="sm"
            disabled={ocupado}
            onClick={() => setAno((a) => Math.min(2100, Math.max(2020, a + 1)))}
            aria-label="Próximo ano"
          >
            +
          </Button>
        </div>
        <div className="flex flex-wrap gap-1">
          {MESES_CURTOS.map((nome, i) => {
            const numero = i + 1;
            return (
              <button
                key={nome}
                type="button"
                disabled={ocupado}
                onClick={() => setMesAtual(numero)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  mesAtual === numero
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-muted/70'
                }`}
              >
                {nome}
              </button>
            );
          })}
        </div>
      </div>

      {(tipo === 'MATERIAL' || tipo === 'EPI' || tipo === 'EQUIPAMENTO') &&
        podeCriar &&
        preLista.length > 0 && (
          <PreListaEstoqueMinimo
            itens={preLista}
            idsJaNaLista={idsJaNaLista}
            ocupado={ocupado}
            onIncluir={incluirDaPreLista}
          />
        )}

      {(rodadas.length > 0 || (podeCriar && lista !== null)) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3 shadow-sm">
          {rodadas.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Label htmlFor="rodada-filtro" className="text-sm font-medium">
                Compras no mês:
              </Label>
              <select
                id="rodada-filtro"
                value={criandoNova ? '' : lista ? String(lista.id) : ''}
                onChange={(e) => {
                  const escolhido = Number(e.target.value);
                  if (Number.isFinite(escolhido) && escolhido > 0) {
                    setCriandoNova(false);
                    setSelecaoRodada({ chave: chaveRodadas, id: escolhido });
                  }
                }}
                className={selectClasses}
                disabled={ocupado}
              >
                {criandoNova && (
                  <option value="">Nova compra (em criação)</option>
                )}
                {[...rodadas]
                  .sort((a, b) => b.id - a.id)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {`${formatarData(r.createdAt)} · ${ROTULOS_STATUS[r.status]}`}
                    </option>
                  ))}
              </select>
            </div>
          )}

          <div className="flex items-center gap-2">
            {podeCriar && !criandoNova && lista !== null && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={ocupado}
                onClick={iniciarNovaCompra}
              >
                + Nova compra
              </Button>
            )}
            {criandoNova && rodadas.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={ocupado}
                onClick={() => {
                  setCriandoNova(false);
                  void recarregarSilencioso();
                }}
              >
                Cancelar nova compra
              </Button>
            )}
          </div>
        </div>
      )}

      {carregando ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          Carregando...
        </p>
      ) : tipo === 'DESPESAS_EXTRAS' && tipoDespesaId === '' ? (
        <div className="space-y-3 rounded-lg border bg-card p-6 text-center">
          <p className="text-sm text-muted-foreground">
            Selecione um tipo de despesa acima para visualizar ou criar a lista de compras deste mês.
          </p>
        </div>
      ) : !lista ? (
        // Sem lista no mês: o editor é aberto direto. A linha `lista` só é
        // criada no primeiro "Salvar" com itens — nunca criamos lista vazia.
        podeCriar && podeEditarItens(modo) ? (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Itens da lista</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {conteudoEdicao()}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3 rounded-lg border bg-card p-6 text-center">
            <p className="text-sm text-muted-foreground">
              {tipo === 'DESPESAS_EXTRAS' && tipoDespesaObj
                ? `Nenhuma lista de "${tipoDespesaObj.nome}" para este mês`
                : 'Nenhuma lista para este mês'}
            </p>
          </div>
        )
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CardTitle className="text-base">
                  Itens da lista
                </CardTitle>
                <StatusBadge
                  status={lista.status}
                  labelOverride={ROTULOS_STATUS[lista.status]}
                  size="sm"
                />
              </div>
              <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                {estimado !== null && (
                  <span>
                    Estimado:{' '}
                    <strong className="text-foreground">{brl(estimado)}</strong>
                  </span>
                )}
                {temCustoReal && (
                  <span>
                    Gasto:{' '}
                    <strong className="text-foreground">{brl(gasto)}</strong>
                  </span>
                )}
                {modo === 'compra' && (
                  <span>
                    Progresso:{' '}
                    <strong className="text-foreground">
                      {progresso.comprados}/{progresso.total}
                    </strong>
                  </span>
                )}
                {(lista.formaPagamento || lista.metodoPagamento) && (
                  <span>
                    Pagamento:{' '}
                    <strong className="text-foreground">
                      {[lista.formaPagamento && rotuloFormaPagamento(lista.formaPagamento),
                        lista.numeroParcelas && lista.numeroParcelas > 1
                          ? `${lista.numeroParcelas}x`
                          : null,
                        lista.dataPrimeiraParcela
                          ? `1ª em ${formatarData(lista.dataPrimeiraParcela.slice(0, 10))}`
                          : null,
                        lista.metodoPagamento && rotuloMetodoPagamento(lista.metodoPagamento),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </strong>
                  </span>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={ocupado}
                  onClick={() =>
                    void gerarPdfListaCompras(
                      lista,
                      tituloExibido,
                      numeroRodada ?? undefined,
                    )
                  }
                >
                  Baixar PDF
                </Button>
              </div>
            </div>
            {lista.status === 'RECUSADA' && lista.motivoRecusa && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                Motivo da recusa: {lista.motivoRecusa}
              </p>
            )}
          </CardHeader>

          <CardContent className="space-y-4">
            {modo === 'edicao' && conteudoEdicao()}
            {modo === 'aprovacao' && conteudoAprovacao()}
            {modo === 'compra' && conteudoCompra()}
            {modo === 'historico' && tabelaItens()}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default ListaComprasView;

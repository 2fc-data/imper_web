import { useMemo, useState } from 'react';
import { api, AREA_UNIDADES, rotuloAreaUnidade } from '../../lib/api';
import { brl } from '../../lib/format';
import { Button } from '../ui/button';
import { Dialog } from '../ui/dialog';
import { InputMoeda } from '../ui/input-moeda';
import { CascataVocabulario } from '../orcamentos/CascataVocabulario';
import { EpisLinhaEditor } from '../orcamentos/EpisLinhaEditor';
import { MateriaisLinhaEditor } from '../orcamentos/MateriaisLinhaEditor';
import {
  cascataVazia,
  inputClasses,
  labelClasses,
  selectClasses,
  type EpiLinhaForm,
  type MaterialLinhaForm,
  type ValorCascata,
} from '../orcamentos/tipos';

interface ObraEtapaResumo {
  id: number;
  nome: string;
  atividades: Array<{ id: string; descricao: string; cancelada?: boolean }>;
}

interface NovoAditivoModalProps {
  obra: {
    id: number;
    etapas: ObraEtapaResumo[];
  };
  onClose: () => void;
  onSuccess: () => void;
}

type ModoAdicao = 'atividade' | 'material' | 'epi' | 'prestador';

interface ItemAditivoRascunho {
  uid: string;
  acrescimo: 'novaAtividade' | 'novoMaterial' | 'novoEpi' | 'prestadorTerceirizado';
  titulo: string;
  resumo: string;
  valorTotal: number;
  payload: Record<string, unknown>;
}

function calcularDiasLocacao(inicio: string, fim: string): number {
  if (!inicio || !fim) return 0;
  const d1 = new Date(`${inicio}T00:00:00`);
  const d2 = new Date(`${fim}T00:00:00`);
  if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return 0;
  const diff = Math.round((d2.getTime() - d1.getTime()) / 86400000);
  return diff >= 0 ? Math.max(1, diff) : 0;
}

function numVal(v: string): number {
  const n = Number(v.trim().replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function arred(v: number): number {
  return Math.round(v * 100) / 100;
}

export function NovoAditivoModal({
  obra,
  onClose,
  onSuccess,
}: NovoAditivoModalProps) {
  const [descricao, setDescricao] = useState('');
  const [modo, setModo] = useState<ModoAdicao>('atividade');
  const [itens, setItens] = useState<ItemAditivoRascunho[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Estado do rascunho de Nova Atividade (espelhando 2. Cobertura)
  const [cascata, setCascata] = useState<ValorCascata>(cascataVazia());
  const [ativDescricao, setAtivDescricao] = useState('');
  const [areaM2, setAreaM2] = useState('');
  const [areaUnidade, setAreaUnidade] = useState<'m' | 'm2' | 'm3' | 'un'>('m2');
  const [moValorHora, setMoValorHora] = useState<number | undefined>(undefined);
  const [moPessoas, setMoPessoas] = useState('1');
  const [moHoras, setMoHoras] = useState('');
  const [ativMateriais, setAtivMateriais] = useState<MaterialLinhaForm[]>([]);
  const [ativEpis, setAtivEpis] = useState<EpiLinhaForm[]>([]);

  // Estado de Material / EPI avulso vinculado a atividade existente
  const [obraAtividadeId, setObraAtividadeId] = useState('');
  const [matsAvulsos, setMatsAvulsos] = useState<MaterialLinhaForm[]>([]);
  const [episAvulsos, setEpisAvulsos] = useState<EpiLinhaForm[]>([]);

  // Estado de Empresa Prestadora / Locação de Equipamentos
  const [prestadorNome, setPrestadorNome] = useState('');
  const [prestadorFone, setPrestadorFone] = useState('');
  const [prestadorCep, setPrestadorCep] = useState('');
  const [prestadorItemNome, setPrestadorItemNome] = useState('');
  const [dataLocacao, setDataLocacao] = useState('');
  const [dataDevolucao, setDataDevolucao] = useState('');
  const [quantidadeDias, setQuantidadeDias] = useState('');
  const [valorDiaria, setValorDiaria] = useState<number | undefined>(undefined);

  const atividadesExistentes = useMemo(
    () =>
      obra.etapas.flatMap((et) =>
        et.atividades
          .filter((a) => !a.cancelada)
          .map((a) => ({
            id: a.id,
            label: `${et.nome} — ${a.descricao}`,
          })),
      ),
    [obra.etapas],
  );

  const subtotalAtividade = useMemo(() => {
    const mo = arred(
      (moValorHora ?? 0) *
        Math.max(1, Math.trunc(numVal(moPessoas)) || 1) *
        numVal(moHoras),
    );
    const mats = arred(
      ativMateriais.reduce(
        (s, m) => s + m.quantidade * (m.custoUnitario ?? 0),
        0,
      ),
    );
    const epis = arred(
      ativEpis.reduce(
        (s, e) => s + e.quantidade * (e.custoUnitario ?? 0),
        0,
      ),
    );
    return { mo, mats, epis, total: arred(mo + mats + epis) };
  }, [moValorHora, moPessoas, moHoras, ativMateriais, ativEpis]);

  const valorTotalPrestador = useMemo(() => {
    const dias = Math.max(0, Math.trunc(numVal(quantidadeDias)));
    return arred(dias * (valorDiaria ?? 0));
  }, [quantidadeDias, valorDiaria]);

  const valorTotalAditivo = useMemo(
    () => arred(itens.reduce((s, item) => s + item.valorTotal, 0)),
    [itens],
  );

  function adicionarAtividade() {
    setErro(null);
    if (!cascata.etapaId || !cascata.subServicoId || !cascata.verboId || !cascata.objetoId) {
      setErro('Selecione Etapa, Serviço, Verbo e Objeto para adicionar a atividade.');
      return;
    }
    const nomeGerado =
      ativDescricao.trim() ||
      [
        cascata.etapaNome,
        cascata.verboNome,
        cascata.objetoNome,
        cascata.localNome,
        cascata.caracteristicaNome,
      ]
        .filter(Boolean)
        .join(' · ') ||
      'Nova atividade';

    const matsPayload = ativMateriais
      .filter((m) => m.quantidade > 0)
      .map((m) => ({
        materialId: m.materialId,
        quantidade: m.quantidade,
        ...(m.custoUnitario != null ? { custoUnitario: m.custoUnitario } : {}),
      }));
    const episPayload = ativEpis
      .filter((e) => e.quantidade > 0)
      .map((e) => ({
        epiId: e.epiId,
        quantidade: e.quantidade,
        ...(e.custoUnitario != null ? { custoUnitario: e.custoUnitario } : {}),
      }));

    const areaNum = numVal(areaM2);
    const pessoasNum = Math.max(1, Math.trunc(numVal(moPessoas)) || 1);
    const horasNum = numVal(moHoras);

    setItens((prev) => [
      ...prev,
      {
        uid: `at-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        acrescimo: 'novaAtividade',
        titulo: nomeGerado,
        resumo: `MO ${brl(subtotalAtividade.mo)} · Mat ${brl(subtotalAtividade.mats)} · EPIs ${brl(subtotalAtividade.epis)}`,
        valorTotal: subtotalAtividade.total,
        payload: {
          acrescimo: 'novaAtividade',
          tipo: 'SERVICO',
          nome: nomeGerado,
          etapaId: cascata.etapaId,
          subServicoId: cascata.subServicoId,
          verboId: cascata.verboId,
          objetoId: cascata.objetoId,
          localId: cascata.localId ?? null,
          caracteristicaId: cascata.caracteristicaId ?? null,
          areaM2: areaNum > 0 ? areaNum : null,
          areaUnidade: areaNum > 0 ? areaUnidade : null,
          moValorHora: moValorHora ?? 0,
          moPessoas: pessoasNum,
          moHoras: horasNum,
          valorTotal: subtotalAtividade.total,
          materiais: matsPayload,
          epis: episPayload,
        },
      },
    ]);

    setCascata(cascataVazia());
    setAtivDescricao('');
    setAreaM2('');
    setMoValorHora(undefined);
    setMoPessoas('1');
    setMoHoras('');
    setAtivMateriais([]);
    setAtivEpis([]);
  }

  function adicionarMateriaisAvulsos() {
    setErro(null);
    const validos = matsAvulsos.filter((m) => m.quantidade > 0);
    if (validos.length === 0) {
      setErro('Adicione ao menos um material com quantidade maior que zero.');
      return;
    }
    const ativLabel = atividadesExistentes.find((a) => a.id === obraAtividadeId)?.label;
    const novos: ItemAditivoRascunho[] = validos.map((m) => {
      const qtd = m.quantidade;
      const unit = m.custoUnitario ?? 0;
      const total = arred(qtd * unit);
      return {
        uid: `mat-${m.materialId}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        acrescimo: 'novoMaterial',
        titulo: m.nome,
        resumo: `${qtd} un. × ${brl(unit)}${ativLabel ? ` · ${ativLabel}` : ''}`,
        valorTotal: total,
        payload: {
          acrescimo: 'novoMaterial',
          tipo: 'MATERIAL',
          materialId: m.materialId,
          nome: m.nome,
          quantidade: qtd,
          valorUnitario: unit,
          valorTotal: total,
          ...(obraAtividadeId ? { obraAtividadeId } : {}),
        },
      };
    });
    setItens((prev) => [...prev, ...novos]);
    setMatsAvulsos([]);
  }

  function adicionarEpisAvulsos() {
    setErro(null);
    const validos = episAvulsos.filter((e) => e.quantidade > 0);
    if (validos.length === 0) {
      setErro('Adicione ao menos um EPI com quantidade maior que zero.');
      return;
    }
    const ativLabel = atividadesExistentes.find((a) => a.id === obraAtividadeId)?.label;
    const novos: ItemAditivoRascunho[] = validos.map((e) => {
      const qtd = e.quantidade;
      const unit = e.custoUnitario ?? 0;
      const total = arred(qtd * unit);
      return {
        uid: `epi-${e.epiId}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        acrescimo: 'novoEpi',
        titulo: e.nome,
        resumo: `${qtd} un. × ${brl(unit)}${ativLabel ? ` · ${ativLabel}` : ''}`,
        valorTotal: total,
        payload: {
          acrescimo: 'novoEpi',
          tipo: 'EPI',
          epiId: e.epiId,
          nome: e.nome,
          quantidade: qtd,
          valorUnitario: unit,
          valorTotal: total,
          ...(obraAtividadeId ? { obraAtividadeId } : {}),
        },
      };
    });
    setItens((prev) => [...prev, ...novos]);
    setEpisAvulsos([]);
  }

  function atualizarDatasLocacao(novoInicio: string, novoFim: string) {
    setDataLocacao(novoInicio);
    setDataDevolucao(novoFim);
    const diasCalc = calcularDiasLocacao(novoInicio, novoFim);
    if (diasCalc > 0) {
      setQuantidadeDias(String(diasCalc));
    }
  }

  function adicionarPrestador() {
    setErro(null);
    if (!prestadorNome.trim()) {
      setErro('Informe o nome da empresa prestadora / locadora.');
      return;
    }
    const dias = Math.trunc(numVal(quantidadeDias));
    if (dias <= 0) {
      setErro('Informe a quantidade de dias (maior que zero).');
      return;
    }
    const diaria = valorDiaria ?? 0;
    if (diaria <= 0) {
      setErro('Informe o valor por dia.');
      return;
    }
    const total = arred(dias * diaria);
    const titulo = prestadorItemNome.trim()
      ? `${prestadorItemNome.trim()} — ${prestadorNome.trim()}`
      : prestadorNome.trim();
    const periodo =
      dataLocacao && dataDevolucao
        ? `${dataLocacao.split('-').reverse().join('/')} a ${dataDevolucao.split('-').reverse().join('/')}`
        : dataLocacao
          ? `A partir de ${dataLocacao.split('-').reverse().join('/')}`
          : '';
    const contato = [
      prestadorFone.trim() ? `Fone: ${prestadorFone.trim()}` : '',
      prestadorCep.trim() ? `CEP: ${prestadorCep.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    const resumo = [
      `${dias} dia(s) × ${brl(diaria)}`,
      periodo,
      contato,
    ]
      .filter(Boolean)
      .join(' · ');

    setItens((prev) => [
      ...prev,
      {
        uid: `prest-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        acrescimo: 'prestadorTerceirizado',
        titulo,
        resumo,
        valorTotal: total,
        payload: {
          acrescimo: 'prestadorTerceirizado',
          tipo: 'EQUIPAMENTO',
          nome: titulo.slice(0, 150),
          prestadorNome: prestadorNome.trim(),
          prestadorFone: prestadorFone.trim() || null,
          prestadorCep: prestadorCep.trim() || null,
          dataLocacao: dataLocacao || null,
          dataDevolucao: dataDevolucao || null,
          quantidadeDias: dias,
          valorDiaria: arred(diaria),
          quantidade: dias,
          valorUnitario: arred(diaria),
          valorTotal: total,
        },
      },
    ]);

    setPrestadorNome('');
    setPrestadorFone('');
    setPrestadorCep('');
    setPrestadorItemNome('');
    setDataLocacao('');
    setDataDevolucao('');
    setQuantidadeDias('');
    setValorDiaria(undefined);
  }

  async function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!descricao.trim()) {
      setErro('Informe a descrição do aditivo.');
      return;
    }
    if (itens.length === 0) {
      setErro('Adicione ao menos uma atividade, material, EPI ou locação ao aditivo.');
      return;
    }
    try {
      setSubmitting(true);
      setErro(null);
      await api.post(`/obras/${obra.id}/aditivos`, {
        descricao: descricao.trim(),
        valor: valorTotalAditivo,
        itens: itens.map((i) => i.payload),
      });
      onSuccess();
      onClose();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro ao criar aditivo');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open
      onClose={() => {
        if (!submitting) onClose();
      }}
      title="Novo Aditivo"
      description="Adicione atividades, materiais, EPIs ou empresas prestadoras/locadoras com cálculo automático de custos."
      size="xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <div className="text-sm font-semibold text-foreground">
            Valor Total do Aditivo:{' '}
            <span className="font-mono text-primary">
              {brl(valorTotalAditivo)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={submitting}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form="form-aditivo"
              disabled={submitting || !descricao.trim() || itens.length === 0}
            >
              {submitting ? 'Registrando...' : 'Registrar Aditivo'}
            </Button>
          </div>
        </div>
      }
    >
      <form
        id="form-aditivo"
        onSubmit={handleSubmit}
        className="max-h-[70vh] space-y-5 overflow-y-auto pr-1"
      >
        <div>
          <label htmlFor="aditivo-descricao" className={labelClasses}>
            Descrição do Aditivo *
          </label>
          <input
            id="aditivo-descricao"
            required
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder="Ex.: Inclusão de impermeabilização adicional e insumos"
            className={`${inputClasses} mt-1`}
          />
        </div>

        {/* Seletor de tipo de item a adicionar */}
        <div className="flex flex-wrap gap-2 border-b border-border/60 pb-3">
          {(
            [
              { id: 'atividade', rotulo: '+ Atividade Completa' },
              { id: 'material', rotulo: '+ Material Avulso' },
              { id: 'epi', rotulo: '+ EPI Avulso' },
              { id: 'prestador', rotulo: '+ Prestador / Locação' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setModo(tab.id);
                setErro(null);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                modo === tab.id
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border bg-background text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab.rotulo}
            </button>
          ))}
        </div>

        {modo === 'atividade' && (
          <div className="space-y-4 rounded-xl border border-border/70 bg-muted/20 p-4">
            <CascataVocabulario
              valor={cascata}
              onChange={setCascata}
            />

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label className={labelClasses}>Descrição personalizada</label>
                <input
                  type="text"
                  value={ativDescricao}
                  onChange={(e) => setAtivDescricao(e.target.value)}
                  placeholder="Opcional (gerada do vocabulário se vazio)"
                  className={`${inputClasses} mt-1`}
                />
              </div>
              <div>
                <label className={labelClasses}>Quantidade / Área</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={areaM2}
                  onChange={(e) => setAreaM2(e.target.value)}
                  placeholder="0"
                  className={`${inputClasses} mt-1`}
                />
              </div>
              <div>
                <label className={labelClasses}>Unidade</label>
                <select
                  value={areaUnidade}
                  onChange={(e) =>
                    setAreaUnidade(e.target.value as 'm' | 'm2' | 'm3' | 'un')
                  }
                  className={`${selectClasses} mt-1`}
                >
                  {AREA_UNIDADES.map((u) => (
                    <option key={u} value={u}>
                      {rotuloAreaUnidade(u)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="aditivo-mo-valor-hora"
                  className={labelClasses}
                >
                  Mão de Obra — R$/hora
                </label>
                <div className="mt-1">
                  <InputMoeda
                    id="aditivo-mo-valor-hora"
                    value={moValorHora}
                    onChange={setMoValorHora}
                  />
                </div>
              </div>
              <div>
                <label className={labelClasses}>Pessoas</label>
                <input
                  type="number"
                  min={1}
                  value={moPessoas}
                  onChange={(e) => setMoPessoas(e.target.value)}
                  className={`${inputClasses} mt-1`}
                />
              </div>
              <div>
                <label className={labelClasses}>Horas</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={moHoras}
                  onChange={(e) => setMoHoras(e.target.value)}
                  placeholder="0"
                  className={`${inputClasses} mt-1`}
                />
              </div>
            </div>

            <MateriaisLinhaEditor
              materiais={ativMateriais}
              onChange={setAtivMateriais}
            />
            <EpisLinhaEditor epis={ativEpis} onChange={setAtivEpis} />

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-3">
              <span className="text-xs text-muted-foreground">
                Subtotal: MO {brl(subtotalAtividade.mo)} + Materiais{' '}
                {brl(subtotalAtividade.mats)} + EPIs{' '}
                {brl(subtotalAtividade.epis)} ={' '}
                <strong className="text-foreground">
                  {brl(subtotalAtividade.total)}
                </strong>
              </span>
              <Button type="button" size="sm" onClick={adicionarAtividade}>
                Incluir Atividade no Aditivo
              </Button>
            </div>
          </div>
        )}

        {modo === 'material' && (
          <div className="space-y-4 rounded-xl border border-border/70 bg-muted/20 p-4">
            <div>
              <label className={labelClasses}>
                Vincular à Atividade da Obra (opcional)
              </label>
              <select
                value={obraAtividadeId}
                onChange={(e) => setObraAtividadeId(e.target.value)}
                className={`${selectClasses} mt-1`}
              >
                <option value="">Sem vínculo direto (apenas no aditivo)</option>
                {atividadesExistentes.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>
            <MateriaisLinhaEditor
              materiais={matsAvulsos}
              onChange={setMatsAvulsos}
            />
            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                onClick={adicionarMateriaisAvulsos}
              >
                Incluir Material(is) no Aditivo
              </Button>
            </div>
          </div>
        )}

        {modo === 'epi' && (
          <div className="space-y-4 rounded-xl border border-border/70 bg-muted/20 p-4">
            <div>
              <label className={labelClasses}>
                Vincular à Atividade da Obra (opcional)
              </label>
              <select
                value={obraAtividadeId}
                onChange={(e) => setObraAtividadeId(e.target.value)}
                className={`${selectClasses} mt-1`}
              >
                <option value="">Sem vínculo direto (apenas no aditivo)</option>
                {atividadesExistentes.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>
            <EpisLinhaEditor epis={episAvulsos} onChange={setEpisAvulsos} />
            <div className="flex justify-end">
              <Button type="button" size="sm" onClick={adicionarEpisAvulsos}>
                Incluir EPI(s) no Aditivo
              </Button>
            </div>
          </div>
        )}

        {modo === 'prestador' && (
          <div className="space-y-4 rounded-xl border border-border/70 bg-muted/20 p-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="sm:col-span-2 lg:col-span-1">
                <label className={labelClasses}>Empresa Prestadora / Locadora *</label>
                <input
                  type="text"
                  value={prestadorNome}
                  onChange={(e) => setPrestadorNome(e.target.value)}
                  placeholder="Ex.: Locadora de Equipamentos Silva"
                  className={`${inputClasses} mt-1`}
                />
              </div>
              <div>
                <label className={labelClasses}>Fone</label>
                <input
                  type="tel"
                  value={prestadorFone}
                  onChange={(e) => setPrestadorFone(e.target.value)}
                  placeholder="(00) 00000-0000"
                  className={`${inputClasses} mt-1`}
                />
              </div>
              <div>
                <label className={labelClasses}>CEP</label>
                <input
                  type="text"
                  value={prestadorCep}
                  onChange={(e) => setPrestadorCep(e.target.value)}
                  placeholder="00000-000"
                  className={`${inputClasses} mt-1`}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className={labelClasses}>Equipamento / Serviço Contratado</label>
                <input
                  type="text"
                  value={prestadorItemNome}
                  onChange={(e) => setPrestadorItemNome(e.target.value)}
                  placeholder="Ex.: Locação de andaime fachadeiro / Lavadora alta pressão"
                  className={`${inputClasses} mt-1`}
                />
              </div>
              <div>
                <label className={labelClasses}>Data da Locação</label>
                <input
                  type="date"
                  value={dataLocacao}
                  onChange={(e) => atualizarDatasLocacao(e.target.value, dataDevolucao)}
                  className={`${inputClasses} mt-1`}
                />
              </div>
              <div>
                <label className={labelClasses}>Data da Devolução</label>
                <input
                  type="date"
                  value={dataDevolucao}
                  onChange={(e) => atualizarDatasLocacao(dataLocacao, e.target.value)}
                  className={`${inputClasses} mt-1`}
                />
              </div>
              <div>
                <label className={labelClasses}>Quantidade de Dias *</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={quantidadeDias}
                  onChange={(e) => setQuantidadeDias(e.target.value)}
                  placeholder="0"
                  className={`${inputClasses} mt-1`}
                />
              </div>
              <div>
                <label htmlFor="prestador-valor-diaria" className={labelClasses}>
                  Valor por Dia *
                </label>
                <div className="mt-1">
                  <InputMoeda
                    id="prestador-valor-diaria"
                    value={valorDiaria}
                    onChange={setValorDiaria}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
              <span className="text-xs text-muted-foreground">
                Total da Locação / Serviço:{' '}
                <strong className="text-foreground">
                  {brl(valorTotalPrestador)}
                </strong>
              </span>
              <Button type="button" size="sm" onClick={adicionarPrestador}>
                Incluir Locação / Serviço no Aditivo
              </Button>
            </div>
          </div>
        )}

        {/* Lista de itens já incluídos no aditivo */}
        {itens.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Itens do Aditivo ({itens.length})
            </h4>
            <div className="space-y-2">
              {itens.map((item) => (
                <div
                  key={item.uid}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-background px-3 py-2 text-sm"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-foreground">
                      {item.titulo}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {item.resumo}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-mono text-sm font-semibold">
                      {brl(item.valorTotal)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setItens((prev) => prev.filter((x) => x.uid !== item.uid))
                      }
                      className="text-xs text-destructive hover:underline"
                    >
                      Remover
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {erro && (
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {erro}
          </div>
        )}
      </form>
    </Dialog>
  );
}

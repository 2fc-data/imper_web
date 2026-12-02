import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { AvaliacaoEstrelas } from '../../components/obras/AvaliacaoEstrelas';
import { CronogramaInfo } from '../../components/obras/CronogramaInfo';
import { GanttCronograma } from '../../components/obras/GanttCronograma';
import { Button } from '../../components/ui/button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '../../components/ui/card';
import type {
  AtividadePortalDetalhe,
  ColaboradorAvaliavelPortal,
  ObraPortalDetalhe,
} from '../../lib/api';
import {
  avaliarAtividadePortal,
  avaliarColaboradorPortal,
  listarColaboradoresAtividadePortal,
  obterObraPortal,
  solicitarRevisaoPortal,
} from '../../lib/api';
import {
  brl,
  formatarData,
  formatarDataHora,
  formatarEnderecoObra,
} from '../../lib/format';
import { atividadesDePortal, janelasDePortal } from '../../lib/gantt';
import {
  progressoObra,
  statusAtividadePortal,
} from './PortalObrasPage';

function resumoProgresso(obra: ObraPortalDetalhe): React.ReactNode {
  const { concluidas, total, percentual } = progressoObra(obra);
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-all"
          style={{ width: `${percentual}%` }}
        />
      </div>
      <span className="whitespace-nowrap text-xs text-muted-foreground">
        {concluidas}/{total} atividades ({Math.round(percentual)}%)
      </span>
    </div>
  );
}

function mensagemErro(err: unknown, padrao: string): string {
  return err instanceof Error ? err.message : padrao;
}

function AtividadePortalCard({
  obraId,
  atividade,
  onAtualizar,
}: {
  obraId: number;
  atividade: AtividadePortalDetalhe;
  onAtualizar: () => void;
}) {
  const concluida = atividade.execucoes.some((e) => e.status === 'CONCLUIDA');

  const [nota, setNota] = useState<number | null>(
    atividade.avaliacaoCliente ?? null,
  );
  const [comentario, setComentario] = useState(
    atividade.comentarioAvaliacao ?? '',
  );
  const [salvandoAvaliacao, setSalvandoAvaliacao] = useState(false);
  const [erroAvaliacao, setErroAvaliacao] = useState<string | null>(null);
  const [sucessoAvaliacao, setSucessoAvaliacao] = useState<string | null>(null);

  const [equipeAberta, setEquipeAberta] = useState(false);
  const [equipe, setEquipe] = useState<ColaboradorAvaliavelPortal[] | null>(
    null,
  );
  const [carregandoEquipe, setCarregandoEquipe] = useState(false);
  const [salvandoColaboradorId, setSalvandoColaboradorId] = useState<
    number | null
  >(null);
  const [erroEquipe, setErroEquipe] = useState<string | null>(null);

  const [revisaoAberta, setRevisaoAberta] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [enviandoRevisao, setEnviandoRevisao] = useState(false);
  const [erroRevisao, setErroRevisao] = useState<string | null>(null);

  useEffect(() => {
    setNota(atividade.avaliacaoCliente ?? null);
    setComentario(atividade.comentarioAvaliacao ?? '');
  }, [atividade.avaliacaoCliente, atividade.comentarioAvaliacao]);

  const salvarAvaliacao = async () => {
    if (nota == null) return;
    setSalvandoAvaliacao(true);
    setErroAvaliacao(null);
    setSucessoAvaliacao(null);
    try {
      await avaliarAtividadePortal(obraId, atividade.id, {
        nota,
        comentario: comentario.trim() || undefined,
      });
      setSucessoAvaliacao('Avaliação registrada com sucesso.');
      onAtualizar();
    } catch (err) {
      setErroAvaliacao(
        mensagemErro(err, 'Não foi possível registrar a avaliação'),
      );
    } finally {
      setSalvandoAvaliacao(false);
    }
  };

  const alternarEquipe = async () => {
    if (equipeAberta) {
      setEquipeAberta(false);
      return;
    }
    setEquipeAberta(true);
    if (equipe) return;
    setCarregandoEquipe(true);
    setErroEquipe(null);
    try {
      const res = await listarColaboradoresAtividadePortal(
        obraId,
        atividade.id,
      );
      setEquipe(res.colaboradores);
    } catch (err) {
      setErroEquipe(mensagemErro(err, 'Não foi possível carregar a equipe'));
    } finally {
      setCarregandoEquipe(false);
    }
  };

  const avaliarColaborador = async (
    colaboradorId: number,
    novaNota: number,
  ) => {
    const anterior = equipe;
    setErroEquipe(null);
    setEquipe(
      (prev) =>
        prev?.map((c) =>
          c.colaboradorId === colaboradorId ? { ...c, nota: novaNota } : c,
        ) ?? prev,
    );
    setSalvandoColaboradorId(colaboradorId);
    try {
      await avaliarColaboradorPortal(
        obraId,
        atividade.id,
        colaboradorId,
        novaNota,
      );
    } catch (err) {
      setEquipe(anterior);
      setErroEquipe(
        mensagemErro(err, 'Não foi possível registrar a avaliação'),
      );
    } finally {
      setSalvandoColaboradorId(null);
    }
  };

  const enviarRevisao = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const texto = motivo.trim();
    if (texto.length < 5) {
      setErroRevisao('Descreva o motivo com pelo menos 5 caracteres.');
      return;
    }
    setEnviandoRevisao(true);
    setErroRevisao(null);
    try {
      await solicitarRevisaoPortal(obraId, atividade.id, texto);
      setRevisaoAberta(false);
      setMotivo('');
      onAtualizar();
    } catch (err) {
      setErroRevisao(
        mensagemErro(err, 'Não foi possível solicitar a revisão'),
      );
    } finally {
      setEnviandoRevisao(false);
    }
  };

  return (
    <li className="space-y-2 rounded-md border bg-background p-3 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="text-muted-foreground">• {atividade.descricao}</span>
        <StatusBadge status={statusAtividadePortal(atividade)} size="sm" />
      </div>

      <CronogramaInfo cronograma={atividade.cronograma} />

      {atividade.revisaoSolicitada && (
        <div className="rounded-md border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-warning">
          <p className="font-semibold">Revisão solicitada</p>
          <p className="mt-0.5 whitespace-pre-line">{atividade.revisaoMotivo}</p>
          <p className="mt-1 text-[10px] opacity-80">
            Enviada em {formatarDataHora(atividade.revisaoSolicitadaEm)}
          </p>
        </div>
      )}

      {!atividade.revisaoSolicitada && atividade.revisaoRespondidaEm && (
        <div className="rounded-md border border-info/30 bg-info/5 px-3 py-2 text-xs text-info">
          <p className="font-semibold">
            Revisão respondida em{' '}
            {formatarDataHora(atividade.revisaoRespondidaEm)}
          </p>
          {atividade.revisaoResposta && (
            <p className="mt-0.5 whitespace-pre-line">
              {atividade.revisaoResposta}
            </p>
          )}
        </div>
      )}

      {concluida && (
        <div className="space-y-3 border-t pt-3">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-foreground">
                Sua avaliação da atividade
              </span>
              <AvaliacaoEstrelas
                valor={nota}
                onChange={setNota}
                disabled={salvandoAvaliacao}
                tamanho="sm"
              />
              {atividade.avaliadoEm && (
                <span className="text-[10px] text-muted-foreground">
                  Avaliada em {formatarData(atividade.avaliadoEm)}
                </span>
              )}
            </div>
            <textarea
              value={comentario}
              onChange={(e) => setComentario(e.target.value)}
              maxLength={1000}
              rows={2}
              placeholder="Comentário (opcional)"
              className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
            {erroAvaliacao && (
              <p className="text-xs text-destructive">{erroAvaliacao}</p>
            )}
            {sucessoAvaliacao && (
              <p className="text-xs text-success">{sucessoAvaliacao}</p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                onClick={salvarAvaliacao}
                disabled={nota == null || salvandoAvaliacao}
              >
                {salvandoAvaliacao ? 'Salvando...' : 'Salvar avaliação'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={alternarEquipe}
                disabled={carregandoEquipe}
              >
                {equipeAberta ? 'Ocultar equipe' : 'Avaliar equipe'}
              </Button>
              {!atividade.revisaoSolicitada && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setRevisaoAberta((v) => !v);
                    setErroRevisao(null);
                  }}
                >
                  {revisaoAberta ? 'Cancelar revisão' : 'Solicitar revisão'}
                </Button>
              )}
            </div>
          </div>

          {equipeAberta && (
            <div className="rounded-md border bg-muted/20 p-3">
              {carregandoEquipe ? (
                <p className="text-xs text-muted-foreground">
                  Carregando equipe...
                </p>
              ) : erroEquipe ? (
                <p className="text-xs text-destructive">{erroEquipe}</p>
              ) : !equipe || equipe.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Nenhum colaborador vinculado a esta atividade.
                </p>
              ) : (
                <ul className="space-y-2">
                  {equipe.map((colaborador) => (
                    <li
                      key={colaborador.colaboradorId}
                      className="flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-medium text-foreground">
                        {colaborador.nome}
                      </span>
                      <span className="flex items-center gap-2">
                        <AvaliacaoEstrelas
                          valor={colaborador.nota}
                          onChange={(valor) =>
                            avaliarColaborador(
                              colaborador.colaboradorId,
                              valor,
                            )
                          }
                          disabled={
                            salvandoColaboradorId === colaborador.colaboradorId
                          }
                          tamanho="sm"
                        />
                        {salvandoColaboradorId === colaborador.colaboradorId && (
                          <span className="text-[10px] text-muted-foreground">
                            Salvando...
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {revisaoAberta && !atividade.revisaoSolicitada && (
            <form
              onSubmit={enviarRevisao}
              className="space-y-2 rounded-md border bg-muted/20 p-3"
            >
              <label className="block text-xs font-medium text-foreground">
                Motivo da revisão
              </label>
              <textarea
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                maxLength={1000}
                rows={3}
                required
                minLength={5}
                placeholder="Descreva o que precisa ser revisto nesta atividade"
                className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
              {erroRevisao && (
                <p className="text-xs text-destructive">{erroRevisao}</p>
              )}
              <Button
                type="submit"
                size="sm"
                disabled={enviandoRevisao || motivo.trim().length < 5}
              >
                {enviandoRevisao ? 'Enviando...' : 'Enviar solicitação'}
              </Button>
            </form>
          )}
        </div>
      )}
    </li>
  );
}

export default function PortalObraDetalhePage() {
  const { id } = useParams<{ id: string }>();
  const numeroId = Number(id);
  const [obra, setObra] = useState<ObraPortalDetalhe | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [naoEncontrado, setNaoEncontrado] = useState(false);

  const carregar = useCallback(async () => {
    if (!Number.isFinite(numeroId) || numeroId <= 0) return;
    setLoading(true);
    setError(null);
    try {
      const dados = await obterObraPortal(numeroId);
      setObra(dados);
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 404) {
        setNaoEncontrado(true);
      } else {
        setError(mensagemErro(err, 'Erro ao carregar'));
      }
    } finally {
      setLoading(false);
    }
  }, [numeroId]);

  useEffect(() => {
    if (!Number.isFinite(numeroId) || numeroId <= 0) {
      setLoading(false);
      return;
    }
    carregar();
  }, [carregar, numeroId]);

  if (!Number.isFinite(numeroId) || numeroId <= 0) {
    return <Navigate to="/portal/obras" replace />;
  }

  const etapas = obra ? [...obra.etapas].sort((a, b) => a.ordem - b.ordem) : [];

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link
        to="/portal/obras"
        className="text-sm text-muted-foreground hover:text-primary"
      >
        ← Voltar para obras
      </Link>

      {loading && (
        <p className="text-sm text-muted-foreground">Carregando...</p>
      )}

      {!loading && naoEncontrado && (
        <div className="space-y-3 rounded-md bg-destructive/10 px-3 py-3 text-sm text-destructive">
          <p>Obra não encontrada.</p>
          <Link to="/portal/obras" className="font-medium underline">
            Voltar para obras
          </Link>
        </div>
      )}

      {!loading && error && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {!loading && !error && !naoEncontrado && obra && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-semibold">{obra.codigo}</h1>
            <StatusBadge status={obra.status} />
          </div>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-normal text-muted-foreground">
                Resumo
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p>
                <span className="text-muted-foreground">Valor contratado: </span>
                <span className="font-semibold">
                  {brl(obra.valorContratado)}
                </span>
              </p>
              <p>
                <span className="text-muted-foreground">Urgência: </span>
                {obra.urgencia || '—'}
              </p>
              <p>
                <span className="text-muted-foreground">Endereço: </span>
                {formatarEnderecoObra(obra.endereco)}
              </p>
              <div>
                <div className="mb-1 text-muted-foreground">Progresso</div>
                {resumoProgresso(obra)}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-normal text-muted-foreground">
                Cronograma
              </CardTitle>
            </CardHeader>
            <CardContent>
              <GanttCronograma
                atividades={atividadesDePortal(etapas)}
                janelasEtapa={janelasDePortal(etapas)}
                vazio={
                  <p className="text-sm text-muted-foreground">
                    O cronograma será exibido assim que as datas forem definidas
                    pela nossa equipe.
                  </p>
                }
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-normal text-muted-foreground">
                Etapas e atividades
              </CardTitle>
            </CardHeader>
            <CardContent>
              {etapas.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nenhuma etapa cadastrada.
                </p>
              ) : (
                <ol className="space-y-3">
                  {etapas.map((etapa) => (
                    <li
                      key={etapa.id}
                      className="rounded-md border bg-background p-3 text-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-foreground">
                          {etapa.ordem}. {etapa.nome}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {etapa.atividades.length} atividades
                        </span>
                      </div>
                      {etapa.janela?.inicio && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Período previsto: {formatarData(etapa.janela.inicio)} a{' '}
                          {formatarData(etapa.janela.fim)}
                        </p>
                      )}
                      {etapa.atividades.length > 0 && (
                        <ul className="mt-2 space-y-2 border-t pt-2">
                          {[...etapa.atividades]
                            .sort((a, b) => a.ordem - b.ordem)
                            .map((atividade) => (
                              <AtividadePortalCard
                                key={atividade.id}
                                obraId={obra.id}
                                atividade={atividade}
                                onAtualizar={carregar}
                              />
                            ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

import { useState, useEffect, useId, useImperativeHandle, forwardRef } from 'react';
import { CepInput, type CepDados } from '../ui/cep-input';
import { SlotPicker } from '../disponibilidade/SlotPicker';
import { inputClasses as campoInput, labelClasses as campoLabel } from '../ui/form-classes';

export interface AgendarDados {
  cep: string;
  endereco: string;
  bairro: string;
  cidade: string;
  estado: string;
  numero: string;
  complemento: string;
  slotIso: string;
}

export interface AgendarVisitaHandle {
  getDados: () => AgendarDados | null;
  isValid: () => boolean;
  isAgendar: () => boolean;
  tentarValidar: () => boolean;
}

/**
 * Tipo de atendimento escolhido pelo operador:
 * - ATENDIMENTO: apenas registra o atendimento (padrão);
 * - AGENDAR: abre os campos de endereço + slot da visita técnica;
 * - ORCAMENTO: segue direto para o orçamento, sem visita agendada.
 */
export type TipoAtendimento = 'ATENDIMENTO' | 'AGENDAR' | 'ORCAMENTO';

const OPCOES_ATENDIMENTO: { valor: TipoAtendimento; rotulo: string }[] = [
  { valor: 'ATENDIMENTO', rotulo: 'Atendimento' },
  { valor: 'AGENDAR', rotulo: 'Agendar visita técnica' },
  { valor: 'ORCAMENTO', rotulo: 'Orçamento sem agendamento' },
];

interface AgendarVisitaProps {
  disabled?: boolean;
  titulo?: string;
  modoReagendar?: boolean;
  onAgendarChange?: (agendar: boolean) => void;
  /** Dispara a cada troca do grupo de rádio (Atendimento / Agendar / Orçamento). */
  onOpcaoChange?: (opcao: TipoAtendimento) => void;
  enderecoInicial?: {
    logradouro?: string;
    bairro?: string;
    cidade?: string;
    estado?: string;
    numero?: string;
    complemento?: string;
    cep?: string;
  } | null;
}

export const AgendarVisita = forwardRef<AgendarVisitaHandle, AgendarVisitaProps>(
    function AgendarVisita(
    {
      disabled = false,
      titulo = 'Horários Disponíveis',
      modoReagendar = false,
      onAgendarChange,
      onOpcaoChange,
      enderecoInicial,
    },
    ref,
  ) {
    const grupoId = useId().replace(/:/g, '');
    const [opcao, setOpcao] = useState<TipoAtendimento>(
      modoReagendar ? 'AGENDAR' : 'ATENDIMENTO',
    );
    const agendar = opcao === 'AGENDAR';
    const [agendarSlot, setAgendarSlot] = useState('');
    const [cep, setCep] = useState(enderecoInicial?.cep || '');
    const [endereco, setEndereco] = useState(enderecoInicial?.logradouro || '');
    const [bairro, setBairro] = useState(enderecoInicial?.bairro || '');
    const [cidade, setCidade] = useState(enderecoInicial?.cidade || '');
    const [estado, setEstado] = useState(enderecoInicial?.estado || '');
    const [numero, setNumero] = useState(enderecoInicial?.numero || '');
    const [complemento, setComplemento] = useState(enderecoInicial?.complemento || '');
    const [cepValido, setCepValido] = useState(modoReagendar || Boolean(enderecoInicial?.cep));
    const [mostrarErros, setMostrarErros] = useState(false);

    useEffect(() => {
      if (modoReagendar) {
        setOpcao('AGENDAR');
        setCepValido(true);
        if (enderecoInicial) {
          if (enderecoInicial.cep) setCep(enderecoInicial.cep);
          if (enderecoInicial.logradouro) setEndereco(enderecoInicial.logradouro);
          if (enderecoInicial.bairro) setBairro(enderecoInicial.bairro);
          if (enderecoInicial.cidade) setCidade(enderecoInicial.cidade);
          if (enderecoInicial.estado) setEstado(enderecoInicial.estado);
          if (enderecoInicial.numero) setNumero(enderecoInicial.numero);
          if (enderecoInicial.complemento) setComplemento(enderecoInicial.complemento);
        }
      }
    }, [modoReagendar, enderecoInicial]);

    useEffect(() => {
      const valid = agendar ? !!agendarSlot && cepValido : false;
      if (valid || !agendar) setMostrarErros(false);
    }, [agendar, cepValido, agendarSlot]);

    useImperativeHandle(ref, () => ({
      getDados: () => {
        if (!agendar || !agendarSlot || !cepValido) return null;
        return { cep, endereco, bairro, cidade, estado, numero, complemento, slotIso: agendarSlot };
      },
      isValid: () => agendar && !!agendarSlot && cepValido,
      isAgendar: () => agendar,
      tentarValidar: () => {
        if (!agendar) return true;
        const valid = !!agendarSlot && cepValido;
        setMostrarErros(!valid);
        return valid;
      },
    }));

    function handleOpcaoChange(nova: TipoAtendimento) {
      if (nova === opcao) return;
      setOpcao(nova);
      onAgendarChange?.(nova === 'AGENDAR');
      onOpcaoChange?.(nova);
      setMostrarErros(false);
      if (nova !== 'AGENDAR') {
        setAgendarSlot('');
        setCep('');
        setEndereco('');
        setBairro('');
        setCidade('');
        setEstado('');
        setNumero('');
        setComplemento('');
        setCepValido(false);
      }
    }

    return (
      <div className="space-y-3">
        {modoReagendar ? (
          <div className="rounded-xl border border-border/80 bg-muted/30 p-3.5 text-xs space-y-1">
            <span className="font-bold text-foreground flex items-center gap-1.5">
              📍 Endereço da Visita (Mantido):
            </span>
            <p className="text-muted-foreground font-medium">
              {endereco || 'Logradouro não informado'}
              {numero ? `, ${numero}` : ''}
              {complemento ? ` (${complemento})` : ''}
              {bairro ? ` - ${bairro}` : ''}
              {cidade ? `, ${cidade}` : ''}
              {estado ? `/${estado}` : ''}
              {cep ? ` • CEP: ${cep}` : ''}
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-1.5">
              <span className={campoLabel}>Tipo de atendimento</span>
              <div
                role="radiogroup"
                aria-label="Tipo de atendimento"
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border border-border/80 bg-muted/30 px-3.5 py-2.5"
              >
                {OPCOES_ATENDIMENTO.map((op) => (
                  <label
                    key={op.valor}
                    htmlFor={`${grupoId}-${op.valor}`}
                    className={`flex select-none items-center gap-1.5 text-sm font-medium text-foreground ${
                      disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                    }`}
                  >
                    <input
                      type="radio"
                      id={`${grupoId}-${op.valor}`}
                      name={`${grupoId}-tipo-atendimento`}
                      checked={opcao === op.valor}
                      onChange={() => handleOpcaoChange(op.valor)}
                      disabled={disabled}
                      className="h-4 w-4 border-input text-primary focus:ring-primary"
                    />
                    {op.rotulo}
                  </label>
                ))}
              </div>
            </div>

            {agendar && (
              <div className="space-y-1.5">
                <label className={campoLabel}>CEP (Local da visita técnica)</label>
                <CepInput
                  value={cep}
                  onChange={setCep}
                  onConsulta={(dados: CepDados) => {
                    setEndereco(dados.logradouro);
                    setBairro(dados.bairro);
                    setCidade(dados.cidade);
                    setEstado(dados.estado);
                    setCepValido(true);
                  }}
                  onErro={() => setCepValido(false)}
                />
                {mostrarErros && !cepValido && (
                  <p className="text-xs text-destructive">Informe um CEP válido</p>
                )}
                <p className="text-xs text-muted-foreground">
                  Ao informar o CEP, preenchemos endereço, bairro, cidade e UF
                  automaticamente.
                </p>
              </div>
            )}

            {cepValido && (
              <>
                <div className="space-y-1.5">
                  <label className={campoLabel}>Endereço</label>
                  <input
                    type="text"
                    value={endereco}
                    onChange={(e) => setEndereco(e.target.value)}
                    className={campoInput}
                    placeholder="Rua, avenida..."
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-[1fr_1fr_120px]">
                  <div className="space-y-1.5">
                    <label className={campoLabel}>Bairro</label>
                    <input
                      type="text"
                      value={bairro}
                      onChange={(e) => setBairro(e.target.value)}
                      className={campoInput}
                      placeholder="Bairro"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className={campoLabel}>Cidade</label>
                    <input
                      type="text"
                      value={cidade}
                      onChange={(e) => setCidade(e.target.value)}
                      className={campoInput}
                      placeholder="Cidade"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className={campoLabel}>UF</label>
                    <input
                      type="text"
                      maxLength={2}
                      value={estado}
                      onChange={(e) => setEstado(e.target.value.toUpperCase())}
                      className={campoInput}
                      placeholder="UF"
                    />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className={campoLabel}>Número</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={numero}
                      onChange={(e) => setNumero(e.target.value)}
                      className={campoInput}
                      placeholder="Número"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className={campoLabel}>Complemento</label>
                    <input
                      type="text"
                      value={complemento}
                      onChange={(e) => setComplemento(e.target.value)}
                      className={campoInput}
                      placeholder="Apto, bloco..."
                    />
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {agendar && (
          <div className="space-y-1.5 rounded-lg border bg-muted/30 p-4">
            <label className={campoLabel}>{titulo}</label>
            <p className="text-xs text-muted-foreground mb-2">
              Selecione uma data e horário disponível para a visita técnica.
            </p>
            <SlotPicker
              value={agendarSlot}
              onChange={setAgendarSlot}
              disabled={disabled}
              erro={
                mostrarErros && !agendarSlot
                  ? 'Selecione um horário disponível'
                  : undefined
              }
            />
            {agendarSlot && (
              <p className="text-xs text-success font-medium mt-2">
                ✓ Agendamento selecionado: {new Date(agendarSlot).toLocaleString('pt-BR')}
              </p>
            )}
          </div>
        )}
      </div>
    );
  }
);

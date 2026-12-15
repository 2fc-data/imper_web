import {
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useAuth } from "../auth/AuthContext";
import { Button } from "../components/ui/button";
import { CepInput, type CepDados } from "../components/ui/cep-input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { CpfCnpjInput } from "../components/ui/cpf-cnpj-input";
import { ConfirmDialog, Dialog } from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { PhoneInput } from "../components/ui/phone-input";
import { SearchInput } from "../components/ui/search-input";
import { EmailInput } from "../components/ui/email-input";
import { MultiSelectPapeis } from "../components/MultiSelectPapeis";
import {
  atualizarCargo,
  atualizarUsuario,
  type Cargo,
  criarCargo,
  criarUsuario,
  definirPerfilUsuario,
  excluirUsuario,
  listarCargos,
  listarPapeis,
  listarUsuarios,
  resetarSenhaUsuario,
  type PapelRbac,
  type Usuario,
} from "../lib/api";
import { badgetColor, ROTULO_PAPEL } from "../lib/papeis-ui";
import { selectClasses } from "../components/ui/form-classes";

interface UsuariosAnalisesProps {
  usuarios: Usuario[];
}

export function UsuariosAnalises({ usuarios }: UsuariosAnalisesProps) {
  const total = usuarios.length;
  const ativos = usuarios.filter((u) => u.ativo).length;
  const inativos = usuarios.filter((u) => !u.ativo).length;
  const semPerfil = usuarios.filter(
    (u) => u.papeis.length === 0 || u.papeis.every((p) => p.nome === "CLIENTE"),
  ).length;

  const porPapel = usuarios.reduce(
    (acc, u) => {
      const nomes = u.papeis.length
        ? u.papeis.map((p) => p.nome)
        : ["Sem perfil"];
      for (const nome of nomes) {
        acc[nome] = (acc[nome] || 0) + 1;
      }
      return acc;
    },
    {} as Record<string, number>,
  );

  const porCargo = usuarios.reduce(
    (acc, u) => {
      const nome = u.cargo?.nome ?? "Sem cargo";
      acc[nome] = (acc[nome] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight">
          Análises de Usuários
        </h2>
        <p className="text-sm text-muted-foreground">
          Visão geral dos usuários cadastrados e seus perfis de acesso.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs font-medium text-muted-foreground">
            Total de Usuários
          </p>
          <p className="mt-2 text-2xl font-bold">{total}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs font-medium text-success">Ativos</p>
          <p className="mt-2 text-2xl font-bold">{ativos}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs font-medium text-warning">Inativos</p>
          <p className="mt-2 text-2xl font-bold">{inativos}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-xs font-medium text-muted-foreground">
            Sem Perfil Definido
          </p>
          <p className="mt-2 text-2xl font-bold">{semPerfil}</p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border bg-card p-5 shadow-sm space-y-3">
          <h3 className="font-semibold text-base">Distribuição por Perfil</h3>
          <div className="space-y-2">
            {Object.entries(porPapel).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum dado registrado.
              </p>
            ) : (
              Object.entries(porPapel).map(([papel, qtd]) => {
                const perc = total ? Math.round((qtd / total) * 100) : 0;
                return (
                  <div key={papel} className="space-y-1">
                    <div className="flex justify-between text-xs font-medium">
                      <span>{ROTULO_PAPEL[papel] ?? papel}</span>
                      <span>
                        {qtd} ({perc}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-primary/40 overflow-hidden">
                      <div
                        className="h-full bg-primary transition-all"
                        style={{ width: `${perc}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-sm space-y-3">
          <h3 className="font-semibold text-base">Distribuição por Cargo</h3>
          <div className="space-y-2">
            {Object.entries(porCargo).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum dado registrado.
              </p>
            ) : (
              Object.entries(porCargo).map(([cargo, qtd]) => {
                const perc = total ? Math.round((qtd / total) * 100) : 0;
                return (
                  <div key={cargo} className="space-y-1">
                    <div className="flex justify-between text-xs font-medium">
                      <span>{cargo}</span>
                      <span>
                        {qtd} ({perc}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-primary/40 overflow-hidden">
                      <div
                        className="h-full bg-warning transition-all"
                        style={{ width: `${perc}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface NovoUsuarioFormProps {
  onVoltar: () => void;
  onCriado: () => void;
}

function NovoUsuarioForm({ onVoltar, onCriado }: NovoUsuarioFormProps) {
  const { user } = useAuth();
  const podeAtivar = user?.permissoes.includes("ativar_usuario") ?? false;
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [telefone, setTelefone] = useState("");
  const [papelIds, setPapelIds] = useState<number[]>([]);
  const [cargoId, setCargoId] = useState<number | undefined>(undefined);
  const [papeis, setPapeis] = useState<PapelRbac[]>([]);
  const [cargos, setCargos] = useState<{ id: number; nome: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [cpfCnpj, setCpfCnpj] = useState("");
  const [rg, setRg] = useState("");
  const [cep, setCep] = useState("");
  const [endereco, setEndereco] = useState("");
  const [bairro, setBairro] = useState("");
  const [cidade, setCidade] = useState("");
  const [estado, setEstado] = useState("");
  const [numero, setNumero] = useState("");
  const [complemento, setComplemento] = useState("");
  const [cepValido, setCepValido] = useState(false);
  const [ativo, setAtivo] = useState(false);

  useEffect(() => {
    Promise.all([
      listarPapeis().catch(() => {}),
      listarCargos().catch(() => {}),
    ]).then(([papeisResult, cargosResult]) => {
      if (papeisResult) {
        setPapeis(papeisResult);
        const papelCliente = papeisResult.find((p) => p.nome === "CLIENTE");
        if (papelCliente) setPapelIds([papelCliente.id]);
      }
      if (cargosResult) setCargos(cargosResult);
    });
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!papelIds.length) {
      setError("Selecione ao menos um perfil");
      return;
    }
    setSaving(true);
    try {
      await criarUsuario({
        nome,
        email: email || undefined,
        senha,
        telefone: telefone || undefined,
        papelIds,
        cargoId: cargoId ?? undefined,
        ativo,
        cpfCnpj: cpfCnpj || undefined,
        rg: rg.trim() || undefined,
        cep: cep || undefined,
        endereco: endereco || undefined,
        bairro: bairro || undefined,
        cidade: cidade || undefined,
        estado: estado || undefined,
        numero: numero || undefined,
        complemento: complemento || undefined,
      });
      onCriado();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao criar usuário");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Novo Usuário
          </h1>
          <p className="text-sm text-muted-foreground">
            Cadastre um novo usuário no sistema
          </p>
        </div>
        <Button type="button" variant="outline" onClick={onVoltar}>
          ← Voltar para a lista
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Dados do Usuário</CardTitle>
          <CardDescription>
            Preencha as informações abaixo para criar uma nova conta.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="nome">Nome *</Label>
                <Input
                  id="nome"
                  autoComplete="off"
                  name="nome_novo"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Nome completo"
                  required
                  minLength={2}
                  disabled={saving}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <EmailInput
                  id="email"
                  name="email_novo"
                  value={email}
                  onChange={setEmail}
                  disabled={saving}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="senha">Senha *</Label>
                <Input
                  id="senha"
                  type="password"
                  autoComplete="new-password"
                  name="senha_novo"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  required
                  minLength={6}
                  disabled={saving}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="telefone">Telefone</Label>
                <PhoneInput
                  id="telefone"
                  name="telefone_novo"
                  value={telefone}
                  onChange={setTelefone}
                  disabled={saving}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="cpfCnpj">CPF/CNPJ</Label>
                <CpfCnpjInput
                  id="cpfCnpj"
                  name="cpfCnpj_novo"
                  value={cpfCnpj}
                  onChange={setCpfCnpj}
                  disabled={saving}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="rg_novo">RG</Label>
                <Input
                  id="rg_novo"
                  name="rg_novo"
                  value={rg}
                  onChange={(e) => setRg(e.target.value)}
                  maxLength={20}
                  disabled={saving}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="cep">CEP</Label>
                <CepInput
                  id="cep"
                  name="cep_novo"
                  value={cep}
                  onChange={setCep}
                  onConsulta={(dados: CepDados) => {
                    setEndereco(dados.logradouro);
                    setBairro(dados.bairro);
                    setCidade(dados.cidade);
                    setEstado(dados.estado);
                    setCepValido(true);
                  }}
                  disabled={saving}
                />
              </div>
            </div>

            {cepValido && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="endereco">Endereço</Label>
                  <Input
                    id="endereco"
                    autoComplete="street-address"
                    placeholder="Rua, avenida..."
                    value={endereco}
                    onChange={(e) => setEndereco(e.target.value)}
                    disabled={saving}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bairro">Bairro</Label>
                  <Input
                    id="bairro"
                    autoComplete="address-level2"
                    placeholder="Bairro"
                    value={bairro}
                    onChange={(e) => setBairro(e.target.value)}
                    disabled={saving}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cidade">Cidade</Label>
                  <Input
                    id="cidade"
                    autoComplete="address-level1"
                    placeholder="Cidade"
                    value={cidade}
                    onChange={(e) => setCidade(e.target.value)}
                    disabled={saving}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="estado">UF</Label>
                  <Input
                    id="estado"
                    autoComplete="address-level1"
                    maxLength={2}
                    placeholder="UF"
                    value={estado}
                    onChange={(e) => setEstado(e.target.value.toUpperCase())}
                    disabled={saving}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="numero">Número</Label>
                  <Input
                    id="numero"
                    inputMode="numeric"
                    autoComplete="address-line1"
                    placeholder="Número"
                    value={numero}
                    onChange={(e) => setNumero(e.target.value)}
                    disabled={saving}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="complemento">Complemento</Label>
                  <Input
                    id="complemento"
                    placeholder="Apto, bloco..."
                    value={complemento}
                    onChange={(e) => setComplemento(e.target.value)}
                    disabled={saving}
                  />
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="cargo">Cargo</Label>
                <select
                  id="cargo"
                  value={cargoId ?? ""}
                  onChange={(e) =>
                    setCargoId(
                      e.target.value ? Number(e.target.value) : undefined,
                    )
                  }
                  className={selectClasses}
                  disabled={saving}
                >
                  <option value="">Nenhum</option>
                  {cargos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="papel">Perfis de Acesso *</Label>
                <MultiSelectPapeis
                  id="papel"
                  papeis={papeis}
                  value={papelIds}
                  onChange={setPapelIds}
                  disabled={saving}
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="novo-ativo"
                checked={ativo}
                onChange={(e) => setAtivo(e.target.checked)}
                disabled={saving || !podeAtivar}
                className="h-4 w-4 rounded border-input"
              />
              <Label htmlFor="novo-ativo" className="font-normal">
                Ativo
              </Label>
            </div>
            {!podeAtivar && (
              <p className="text-xs text-muted-foreground">
                Sem a permissão &quot;ativar_usuario&quot; — o usuário será
                criado inativo e deverá ser ativado por um administrador.
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={onVoltar}
                disabled={saving}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Salvando..." : "Criar Usuário"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function ModalEditarUsuario({
  usuario,
  papeis,
  cargos,
  onFechar,
  onSalvo,
}: {
  usuario: Usuario;
  papeis: PapelRbac[];
  cargos: Cargo[];
  onFechar: () => void;
  onSalvo: () => void;
}) {
  const { user } = useAuth();
  const podeAtivar = user?.permissoes.includes("ativar_usuario") ?? false;
  const [nome, setNome] = useState(usuario.nome);
  const [email, setEmail] = useState(usuario.email ?? "");
  const [telefone, setTelefone] = useState(usuario.telefone ?? "");
  const [cpfCnpj, setCpfCnpj] = useState(usuario.cpfCnpj ?? "");
  const [rg, setRg] = useState(usuario.rg ?? "");
  const [papelIds, setPapelIds] = useState<number[]>(
    usuario.papeis?.map((p) => p.id) ?? [],
  );
  const [cargoId, setCargoId] = useState<number | undefined>(
    usuario.cargoId ?? undefined,
  );
  const [ativo, setAtivo] = useState(usuario.ativo);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const [cep, setCep] = useState(usuario.endereco?.cep ?? "");
  const [endereco, setEndereco] = useState(usuario.endereco?.logradouro ?? "");
  const [bairro, setBairro] = useState(usuario.endereco?.bairro ?? "");
  const [cidade, setCidade] = useState(usuario.endereco?.cidade ?? "");
  const [estado, setEstado] = useState(usuario.endereco?.estado ?? "");
  const [numero, setNumero] = useState(usuario.endereco?.numero ?? "");
  const [complemento, setComplemento] = useState(
    usuario.endereco?.complemento ?? "",
  );
  const [cepValido, setCepValido] = useState(!!usuario.endereco?.cep);
  const [mostrarEndereco, setMostrarEndereco] = useState(
    !!usuario.endereco?.cep,
  );

  const nomeRef = useRef<HTMLInputElement>(null);

  async function handleSalvar(e: FormEvent) {
    e.preventDefault();
    if (!papelIds.length) return;
    setSaving(true);
    setErr(null);
    try {
      await atualizarUsuario(usuario.id, {
        nome: nome.trim(),
        email: email.trim() || undefined,
        telefone: telefone.trim() || undefined,
        cpfCnpj: cpfCnpj.trim(),
        rg: rg.trim(),
        papelIds,
        cargoId: cargoId ?? null,
        ativo,
        ...(cep?.trim() && {
          cep: cep.trim(),
          endereco: endereco.trim() || undefined,
          bairro: bairro.trim() || undefined,
          cidade: cidade.trim() || undefined,
          estado: estado.trim() || undefined,
          numero: numero.trim() || undefined,
          complemento: complemento.trim() || undefined,
        }),
      });
      onSalvo();
      onFechar();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Falha ao salvar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={() => {
        if (!saving) onFechar();
      }}
      title="Editar Usuário"
      size="lg"
      className="lg:max-w-3xl"
      initialFocusRef={nomeRef}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={onFechar}
            disabled={saving}
          >
            Cancelar
          </Button>
          <Button type="submit" form="form-editar-usuario" disabled={saving}>
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        </>
      }
    >
      <form
        id="form-editar-usuario"
        onSubmit={handleSalvar}
        className="space-y-4"
      >
        {err && (
          <p
            role="alert"
            className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {err}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="edit-nome">Nome *</Label>
            <Input
              id="edit-nome"
              ref={nomeRef}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              required
              disabled={saving}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-telefone">Telefone</Label>
            <PhoneInput
              id="edit-telefone"
              value={telefone}
              onChange={setTelefone}
              disabled={saving}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-email">E-mail</Label>
            <EmailInput
              id="edit-email"
              value={email}
              onChange={setEmail}
              disabled={saving}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-cpfCnpj">CPF/CNPJ</Label>
            <CpfCnpjInput
              id="edit-cpfCnpj"
              name="cpfCnpj_edit"
              value={cpfCnpj}
              onChange={setCpfCnpj}
              disabled={saving}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-rg">RG</Label>
            <Input
              id="edit-rg"
              name="rg_edit"
              value={rg}
              onChange={(e) => setRg(e.target.value)}
              maxLength={20}
              disabled={saving}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-papel">Perfis de Acesso *</Label>
            <MultiSelectPapeis
              id="edit-papel"
              papeis={papeis}
              value={papelIds}
              onChange={setPapelIds}
              disabled={saving}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-cargo">Cargo</Label>
            <select
              id="edit-cargo"
              value={cargoId ?? ""}
              onChange={(e) =>
                setCargoId(e.target.value ? Number(e.target.value) : undefined)
              }
              className={selectClasses}
              disabled={saving}
            >
              <option value="">Nenhum</option>
              {cargos.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="border-t pt-3 space-y-2">
          <button
            type="button"
            className="flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
            onClick={() => setMostrarEndereco(!mostrarEndereco)}
            disabled={saving}
          >
            {mostrarEndereco ? "▼" : "▶"} Endereço
          </button>

          {mostrarEndereco && (
            <>
              <div className="space-y-2">
                <Label htmlFor="edit-cep">CEP</Label>
                <CepInput
                  id="edit-cep"
                  name="edit_cep"
                  value={cep}
                  onChange={setCep}
                  onConsulta={(dados: CepDados) => {
                    setEndereco(dados.logradouro);
                    setBairro(dados.bairro);
                    setCidade(dados.cidade);
                    setEstado(dados.estado);
                    setCepValido(true);
                  }}
                  disabled={saving}
                />
              </div>

              {cepValido && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="edit-endereco">Endereço</Label>
                    <Input
                      id="edit-endereco"
                      autoComplete="street-address"
                      placeholder="Rua, avenida..."
                      value={endereco}
                      onChange={(e) => setEndereco(e.target.value)}
                      disabled={saving}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-bairro">Bairro</Label>
                    <Input
                      id="edit-bairro"
                      autoComplete="address-level2"
                      placeholder="Bairro"
                      value={bairro}
                      onChange={(e) => setBairro(e.target.value)}
                      disabled={saving}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-cidade">Cidade</Label>
                    <Input
                      id="edit-cidade"
                      autoComplete="address-level1"
                      placeholder="Cidade"
                      value={cidade}
                      onChange={(e) => setCidade(e.target.value)}
                      disabled={saving}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-estado">UF</Label>
                    <Input
                      id="edit-estado"
                      autoComplete="address-level1"
                      maxLength={2}
                      placeholder="UF"
                      value={estado}
                      onChange={(e) => setEstado(e.target.value.toUpperCase())}
                      disabled={saving}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-numero">Número</Label>
                    <Input
                      id="edit-numero"
                      inputMode="numeric"
                      autoComplete="address-line1"
                      placeholder="Número"
                      value={numero}
                      onChange={(e) => setNumero(e.target.value)}
                      disabled={saving}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-complemento">Complemento</Label>
                    <Input
                      id="edit-complemento"
                      placeholder="Apto, bloco..."
                      value={complemento}
                      onChange={(e) => setComplemento(e.target.value)}
                      disabled={saving}
                    />
                  </div>
                </div>
              )}
            </>
          )}
        </div>
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="edit-ativo"
            checked={ativo}
            onChange={(e) => setAtivo(e.target.checked)}
            disabled={saving || (!podeAtivar && !ativo)}
            className="h-4 w-4 rounded border-input"
          />
          <Label htmlFor="edit-ativo" className="font-normal">
            Ativo
          </Label>
        </div>
        {!podeAtivar && (
          <p className="text-xs text-muted-foreground">
            Sem a permissão &quot;ativar_usuario&quot; — você pode desativar,
            mas não reativar um usuário.
          </p>
        )}
      </form>
    </Dialog>
  );
}

function CargosView({
  onVoltar,
  onError,
}: {
  onVoltar: () => void;
  onError: (msg: string | null) => void;
}) {
  const [cargos, setCargos] = useState<Cargo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [editando, setEditando] = useState<number | null>(null);
  const [novo, setNovo] = useState(false);
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [saving, setSaving] = useState(false);

  const recarregar = useCallback(async () => {
    setCarregando(true);
    try {
      const lista = await listarCargos();
      setCargos(lista);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Falha ao listar cargos");
    } finally {
      setCarregando(false);
    }
  }, [onError]);

  useEffect(() => {
    recarregar();
  }, [recarregar]);

  function iniciarCriacao() {
    setNovo(true);
    setEditando(null);
    setNome("");
    setDescricao("");
  }

  function iniciarEdicao(c: Cargo) {
    setNovo(false);
    setEditando(c.id);
    setNome(c.nome);
    setDescricao(c.descricao ?? "");
  }

  function cancelar() {
    setNovo(false);
    setEditando(null);
    setNome("");
    setDescricao("");
  }

  async function handleSalvar(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    onError(null);
    try {
      if (editando) {
        await atualizarCargo(editando, {
          nome: nome.trim(),
          descricao: descricao.trim() || undefined,
        });
      } else {
        await criarCargo({
          nome: nome.trim(),
          descricao: descricao.trim() || undefined,
        });
      }
      cancelar();
      await recarregar();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Falha ao salvar cargo");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleAtivo(c: Cargo) {
    try {
      await atualizarCargo(c.id, { ativo: !c.ativo });
      await recarregar();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Falha ao atualizar cargo");
    }
  }

  const showForm = novo || editando !== null;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Cargos</h1>
          <p className="text-sm text-muted-foreground">
            Gerencie os cargos disponíveis para vincular aos usuários.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onVoltar}>
            ← Voltar
          </Button>
          <Button onClick={iniciarCriacao}>Novo Cargo</Button>
        </div>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>{editando ? "Editar Cargo" : "Novo Cargo"}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSalvar} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="cargo-nome">Nome *</Label>
                <Input
                  id="cargo-nome"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Técnico Sênior"
                  required
                  disabled={saving}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cargo-desc">Descrição</Label>
                <Input
                  id="cargo-desc"
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Opcional"
                  disabled={saving}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={cancelar}
                  disabled={saving}
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Salvando..." : "Salvar"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {carregando ? (
        <p className="text-sm text-muted-foreground">Carregando...</p>
      ) : cargos.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhum cargo cadastrado.
        </p>
      ) : (
        <div className="grid gap-2">
          {cargos.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between rounded-lg border bg-card px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium">{c.nome}</p>
                {c.descricao && (
                  <p className="text-xs text-muted-foreground truncate">
                    {c.descricao}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleToggleAtivo(c)}
                >
                  {c.ativo ? "Desativar" : "Ativar"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => iniciarEdicao(c)}
                >
                  Editar
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function UsuariosPage({
  viewAtiva = "lista",
  onNavegar,
}: {
  viewAtiva?: "analises" | "lista" | "novo" | "cargos";
  onNavegar?: (v: "analises" | "lista" | "novo" | "cargos") => void;
}) {
  const { user } = useAuth();
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [papeis, setPapeis] = useState<PapelRbac[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [filtroLocal, setFiltroLocal] = useState<string>("CLIENTE");
  const [saving, setSaving] = useState<number | null>(null);
  const [selecoes, setSelecoes] = useState<Record<number, number[]>>({});
  const [refreshKey, setRefreshKey] = useState(0);
  const [editandoUsuario, setEditandoUsuario] = useState<Usuario | null>(null);
  const [resetandoUsuario, setResetandoUsuario] = useState<Usuario | null>(
    null,
  );
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [cargos, setCargos] = useState<Cargo[]>([]);
  const [excluindoUsuario, setExcluindoUsuario] = useState<Usuario | null>(
    null,
  );
  const [excluindo, setExcluindo] = useState(false);

  useEffect(() => {
    Promise.all([
      listarUsuarios().catch((err) =>
        setError(
          err instanceof Error ? err.message : "Falha ao listar usuários",
        ),
      ),
      listarPapeis().catch(() => {}),
      listarCargos().catch(() => {}),
    ]).then(([usuariosResult, papeisResult, cargosResult]) => {
      if (usuariosResult) setUsuarios(usuariosResult);
      if (papeisResult) setPapeis(papeisResult);
      if (cargosResult) setCargos(cargosResult);
    });
  }, [refreshKey]);

  const podeDefinirPerfil =
    user?.permissoes?.includes("editar_usuario") ||
    user?.permissoes?.includes("definir_perfil");

  const podeResetarSenha =
    user?.permissoes?.includes("resetar_senha_usuario") ?? false;

  const podeExcluir = user?.permissoes?.includes("excluir_usuario") ?? false;

  async function confirmarExclusao() {
    const alvo = excluindoUsuario;
    if (!alvo) return;
    setExcluindo(true);
    setError(null);
    setSucesso(null);
    try {
      await excluirUsuario(alvo.id);
      setExcluindoUsuario(null);
      setSucesso(`Usuário "${alvo.nome}" excluído com sucesso.`);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao excluir usuário");
      setExcluindoUsuario(null);
    } finally {
      setExcluindo(false);
    }
  }

  function valorDe(u: Usuario): number[] {
    return selecoes[u.id] ?? u.papeis.map((p) => p.id);
  }

  async function handleSalvarPerfil(id: number) {
    const ids = selecoes[id];
    if (!ids) return;
    setSaving(id);
    setError(null);
    try {
      const atualizado = await definirPerfilUsuario(id, ids);
      setUsuarios((prev) =>
        prev.map((u) =>
          u.id === atualizado.id ? { ...u, papeis: atualizado.papeis } : u,
        ),
      );
      setSelecoes((prev) => {
        const novo = { ...prev };
        delete novo[id];
        return novo;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao salvar perfis");
    } finally {
      setSaving(null);
    }
  }

  const filtrados = usuarios.filter((u) => {
    const matchesFiltro =
      !filtroLocal || u.papeis?.some((p) => p.nome === filtroLocal);
    const nomeMatch =
      typeof u.nome === "string" &&
      u.nome.toLowerCase().includes(busca.toLowerCase());
    const emailMatch =
      typeof u.email === "string" &&
      u.email.toLowerCase().includes(busca.toLowerCase());
    return matchesFiltro && (nomeMatch || emailMatch);
  });

  if (viewAtiva === "analises") {
    return (
      <div className="space-y-4">
        <UsuariosAnalises usuarios={usuarios} />
        {onNavegar && (
          <Button
            type="button"
            variant="outline"
            onClick={() => onNavegar("lista")}
          >
            ← Voltar para a lista
          </Button>
        )}
      </div>
    );
  }

  if (viewAtiva === "novo") {
    return (
      <NovoUsuarioForm
        onVoltar={() => onNavegar?.("lista")}
        onCriado={() => {
          setRefreshKey((k) => k + 1);
          onNavegar?.("lista");
        }}
      />
    );
  }

  if (viewAtiva === "cargos") {
    return (
      <CargosView onVoltar={() => onNavegar?.("lista")} onError={setError} />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Usuários</h1>
          <p className="text-sm text-muted-foreground">
            Gerencie os usuários do sistema e seus perfis de acesso.
          </p>
        </div>
      </div>

      {error && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {sucesso && (
        <p className="rounded-md bg-success/10 px-3 py-2 text-sm text-success">
          {sucesso}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput
          placeholder="Buscar por nome ou e-mail..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          wrapperClassName="sm:max-w-xs"
        />
        <select
          value={filtroLocal}
          onChange={(e) => setFiltroLocal(e.target.value)}
          className={`${selectClasses} sm:max-w-[200px]`}
        >
          <option value="">Todos os perfis</option>
          {papeis.map((p) => (
            <option key={p.id} value={p.nome}>
              {ROTULO_PAPEL[p.nome] ?? p.nome}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full table-fixed text-sm">
            <colgroup>
              <col className="w-[40%] sm:w-[32%] lg:w-[26%]" />
              <col className="hidden w-[26%] sm:table-column lg:w-[24%]" />
              <col className="hidden w-[13%] lg:table-column" />
              <col className="w-[35%] sm:w-[24%] lg:w-[21%]" />
              <col className="w-[25%] sm:w-[18%] lg:w-[16%]" />
            </colgroup>
            <caption className="px-3 pb-2 text-right text-xs text-muted-foreground sm:px-4">
              <span className="inline-flex items-center gap-1">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-success"
                />
                Ativo
              </span>
              <span className="ml-3 inline-flex items-center gap-1">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-destructive"
                />
                Inativo
              </span>
            </caption>
            <thead>
              <tr className="border-b bg-muted/50 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                <th className="px-3 py-3 sm:px-4">Nome</th>
                <th className="hidden px-3 py-3 sm:table-cell sm:px-4">
                  E-mail
                </th>
                <th className="hidden px-3 py-3 lg:table-cell sm:px-4">
                  Telefone
                </th>
                <th className="px-3 py-3 sm:px-4">Perfil</th>
                <th className="px-3 py-3 text-right sm:px-4">
                  Situação e ações
                </th>
              </tr>
            </thead>
            <tbody>
              {filtrados.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-muted-foreground"
                  >
                    Nenhum usuário encontrado.
                  </td>
                </tr>
              ) : (
                filtrados.map((u) => {
                  return (
                    <tr
                      key={u.id}
                      className="border-b last:border-b-0 hover:bg-muted/30 transition-colors"
                    >
                      <td className="px-3 py-3 font-medium sm:px-4">
                        <div className="truncate" title={u.nome}>
                          {u.nome}
                        </div>
                      </td>
                      <td className="hidden px-3 py-3 text-muted-foreground sm:table-cell sm:px-4">
                        <div className="truncate" title={u.email}>
                          {u.email}
                        </div>
                      </td>
                      <td className="hidden break-all px-3 py-3 leading-snug text-muted-foreground lg:table-cell sm:px-4">
                        {u.telefone ?? "—"}
                      </td>
                      <td className="px-3 py-3 align-middle sm:px-4">
                        {podeDefinirPerfil ? (
                          <div className="flex min-w-0 flex-col gap-1.5">
                            <MultiSelectPapeis
                              papeis={papeis}
                              value={valorDe(u)}
                              onChange={(ids) =>
                                setSelecoes((prev) => ({
                                  ...prev,
                                  [u.id]: ids,
                                }))
                              }
                              disabled={saving === u.id}
                            />
                            {selecoes[u.id] !== undefined && (
                              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                <Button
                                  type="button"
                                  variant="default"
                                  size="sm"
                                  className="h-6 text-xs px-2.5 font-medium"
                                  disabled={saving === u.id}
                                  onClick={() => handleSalvarPerfil(u.id)}
                                >
                                  {saving === u.id ? "Salvando…" : "Salvar"}
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-6 text-xs px-2 text-muted-foreground hover:text-foreground"
                                  disabled={saving === u.id}
                                  onClick={() =>
                                    setSelecoes((prev) => {
                                      const copy = { ...prev };
                                      delete copy[u.id];
                                      return copy;
                                    })
                                  }
                                >
                                  Cancelar
                                </Button>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="flex min-w-0 flex-wrap gap-1.5">
                            {u.papeis.map((p) => (
                              <span
                                key={p.id}
                                className={`inline-flex max-w-full items-center rounded-md border px-2 py-0.5 text-xs font-medium shadow-2xs [overflow-wrap:anywhere] ${badgetColor(p.nome)}`}
                              >
                                {ROTULO_PAPEL[p.nome] ?? p.nome}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 sm:px-4">
                        <div className="flex items-center justify-end gap-2">
                          <span
                            title={u.ativo ? "Ativo" : "Inativo"}
                            aria-label={u.ativo ? "Ativo" : "Inativo"}
                            className={`inline-flex h-2.5 w-2.5 shrink-0 rounded-full ${u.ativo ? "bg-success" : "bg-destructive"}`}
                          />
                          <select
                            aria-label={`Ações de ${u.nome}`}
                            defaultValue=""
                            disabled={saving === u.id}
                            className="h-7 min-w-0 max-w-[110px] rounded-md border border-input bg-background px-1.5 text-xs shadow-xs transition-elegant focus-gold disabled:cursor-not-allowed disabled:opacity-50 sm:px-2"
                            onChange={(e) => {
                              const acao = e.currentTarget.value;
                              // Volta ao placeholder após o disparo.
                              e.currentTarget.value = "";
                              if (acao === "senha") {
                                setSucesso(null);
                                setResetandoUsuario(u);
                              } else if (acao === "editar") {
                                setEditandoUsuario(u);
                              } else if (acao === "excluir") {
                                setSucesso(null);
                                setError(null);
                                setExcluindoUsuario(u);
                              }
                            }}
                          >
                            <option value="">...</option>
                            {podeResetarSenha && (
                              <option value="senha">Redefinir senha</option>
                            )}
                            <option value="editar">Editar</option>
                            {podeExcluir && user?.id !== u.id && (
                              <option value="excluir">Excluir</option>
                            )}
                          </select>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editandoUsuario && (
        <ModalEditarUsuario
          usuario={editandoUsuario}
          papeis={papeis}
          cargos={cargos}
          onFechar={() => setEditandoUsuario(null)}
          onSalvo={() => {
            setRefreshKey((k) => k + 1);
            setEditandoUsuario(null);
          }}
        />
      )}

      {resetandoUsuario && (
        <ModalResetarSenha
          usuario={resetandoUsuario}
          onFechar={() => setResetandoUsuario(null)}
          onSalvo={() => {
            setResetandoUsuario(null);
            setSucesso(
              `Senha de "${resetandoUsuario.nome}" redefinida com sucesso.`,
            );
          }}
        />
      )}

      <ConfirmDialog
        open={excluindoUsuario !== null}
        onClose={() => {
          if (!excluindo) setExcluindoUsuario(null);
        }}
        onConfirm={() => void confirmarExclusao()}
        title="Excluir usuário"
        description={
          excluindoUsuario
            ? `Confirma a exclusão de "${excluindoUsuario.nome}"? Esta ação não pode ser desfeita. Usuários com vínculos (orçamentos, obras, EPIs etc.) não podem ser excluídos — nesse caso, desative a conta.`
            : undefined
        }
        confirmLabel="Excluir"
        cancelLabel="Voltar"
        destructive
        loading={excluindo}
      />
    </div>
  );
}

function ModalResetarSenha({
  usuario,
  onFechar,
  onSalvo,
}: {
  usuario: Usuario;
  onFechar: () => void;
  onSalvo: () => void;
}) {
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const senhaRef = useRef<HTMLInputElement>(null);

  async function handleSalvar(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    if (novaSenha.length < 6) {
      setErr("A nova senha deve ter pelo menos 6 caracteres");
      return;
    }
    if (novaSenha !== confirmacao) {
      setErr("As senhas não conferem");
      return;
    }
    setSaving(true);
    try {
      await resetarSenhaUsuario(usuario.id, novaSenha);
      onSalvo();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Falha ao redefinir a senha");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={() => {
        if (!saving) onFechar();
      }}
      title="Redefinir senha"
      description={
        <>
          Usuário:{" "}
          <span className="font-medium text-foreground">{usuario.nome}</span> (
          {usuario.email})
        </>
      }
      size="sm"
      className="sm:max-w-md"
      initialFocusRef={senhaRef}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={onFechar}
            disabled={saving}
          >
            Cancelar
          </Button>
          <Button type="submit" form="form-resetar-senha" disabled={saving}>
            {saving ? "Salvando…" : "Redefinir senha"}
          </Button>
        </>
      }
    >
      <form
        id="form-resetar-senha"
        onSubmit={handleSalvar}
        className="space-y-4"
      >
        {err && (
          <p
            role="alert"
            className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {err}
          </p>
        )}
        <div className="space-y-2">
          <Label htmlFor="reset-nova-senha">Nova senha *</Label>
          <Input
            id="reset-nova-senha"
            ref={senhaRef}
            type="password"
            autoComplete="new-password"
            value={novaSenha}
            onChange={(e) => setNovaSenha(e.target.value)}
            required
            disabled={saving}
          />
          <p className="text-xs text-muted-foreground">
            Mínimo de 6 caracteres.
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="reset-confirmacao">Confirmar nova senha *</Label>
          <Input
            id="reset-confirmacao"
            type="password"
            autoComplete="new-password"
            value={confirmacao}
            onChange={(e) => setConfirmacao(e.target.value)}
            required
            disabled={saving}
          />
        </div>
      </form>
    </Dialog>
  );
}

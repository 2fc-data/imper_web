import { ListaComprasView } from '../components/compras/ListaComprasView';
import type { TipoListaCompra } from '../schemas';

export function ComprasPage({
  tipo,
  titulo,
}: {
  tipo: TipoListaCompra;
  titulo: string;
}) {
  return <ListaComprasView tipo={tipo} titulo={titulo} />;
}

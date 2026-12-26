import {
  caPurchaseGrantsEscuelaCompat,
  userHasEscuelaMembership,
} from './escuelaAccessRules.mjs';

type EscuelaAdquiridaClient = {
  escuelaId?:
    | {
        _id?: string;
        slug?: string;
        nombre?: string;
        trainingProductSlug?: string;
      }
    | string
    | null;
  status?: 'active' | 'expired' | 'revoked';
  expiresAt?: string | Date | null;
};

type CursoAdquiridoClient = {
  productoId?:
    | {
        _id?: string;
        cursoConfig?: { slug?: string } | null;
      }
    | string
    | null;
  status?: 'active' | 'expired' | 'revoked';
  expiresAt?: string | Date | null;
  fechaCompra?: string | Date | null;
};

type UserClient = {
  rol?: string;
  cursosAdquiridos?: CursoAdquiridoClient[];
  escuelasAdquiridas?: EscuelaAdquiridaClient[];
} | null | undefined;

export function userBelongsToEscuelaClient(user: UserClient): boolean {
  if (!user) return false;
  if (user.rol === 'Admin') return true;
  if (userHasEscuelaMembership(user)) return true;
  return caPurchaseGrantsEscuelaCompat(user, null);
}

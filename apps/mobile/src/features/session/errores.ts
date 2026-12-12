import type { ValidationErrorBody } from '@/features/sync/contract';
import { ApiError, SinSenalError } from '@/features/sync/http';

/** Copy of the «Entrar» sheet (docs/pantallas.md §7). The last four have no verbatim source there. */
export const MENSAJES = {
  credenciales: 'El correo o la contraseña no coinciden',
  correoExiste: 'Ya existe una cuenta con ese correo',
  contrasenaCorta: 'La contraseña necesita al menos 8 caracteres',
  correo: 'Escribe un correo válido',
  demasiados: 'Demasiados intentos. Espera un minuto y vuelve a intentar.',
  sinSenal: 'No hay señal. Para entrar necesitas conexión; lo demás funciona sin ella.',
  nombre: 'Escribe cómo te llamamos',
  contrasenaVacia: 'Escribe tu contraseña',
  generico: 'No pudimos entrar. Intenta de nuevo en un momento.',
  genericoCrear: 'No pudimos crear tu cuenta. Intenta de nuevo en un momento.',
} as const;

export type ModoSesion = 'entrar' | 'crear';
export type FormularioSesion = { modo: ModoSesion; nombre: string; correo: string; contrasena: string };

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MINIMO_CONTRASENA = 8;

/** Local checks before calling the API, with the same messages the server uses. */
export function validarFormulario(form: FormularioSesion): string | null {
  if (form.modo === 'crear' && !form.nombre.trim()) return MENSAJES.nombre;
  if (!CORREO.test(form.correo.trim())) return MENSAJES.correo;
  if (form.modo === 'crear' && form.contrasena.length < MINIMO_CONTRASENA) return MENSAJES.contrasenaCorta;
  if (!form.contrasena) return MENSAJES.contrasenaVacia;
  return null;
}

const CAMPOS = ['name', 'email', 'password'];

/** The first field message of a 422, in form order. */
function primerErrorDeCampo(body: unknown): string | null {
  const errors = (body as ValidationErrorBody | null)?.errors;
  if (!errors || typeof errors !== 'object') return null;
  const keys = [...CAMPOS.filter((k) => k in errors), ...Object.keys(errors).filter((k) => !CAMPOS.includes(k))];
  for (const key of keys) {
    const first = errors[key]?.[0];
    if (typeof first === 'string' && first) return first;
  }
  return null;
}

/** What the person reads when login or registration fails. */
export function mensajeDeError(error: unknown, modo: ModoSesion): string {
  const generico = modo === 'crear' ? MENSAJES.genericoCrear : MENSAJES.generico;
  if (error instanceof SinSenalError) return MENSAJES.sinSenal;
  if (!(error instanceof ApiError)) return generico;
  if (error.status === 401) return MENSAJES.credenciales;
  if (error.status === 429) return MENSAJES.demasiados;
  if (error.status === 422) return primerErrorDeCampo(error.body) ?? generico;
  return generico;
}

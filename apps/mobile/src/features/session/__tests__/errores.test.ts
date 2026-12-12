import { ApiError, SinSenalError } from '@/features/sync/http';

import { MENSAJES, mensajeDeError, validarFormulario } from '../errores';

const form = { modo: 'entrar' as const, nombre: '', correo: 'ana@correo.co', contrasena: 'secreta123' };

describe('validarFormulario', () => {
  it('accepts a valid login and a valid registration', () => {
    expect(validarFormulario(form)).toBeNull();
    expect(validarFormulario({ ...form, modo: 'crear', nombre: 'Ana' })).toBeNull();
  });

  it('asks for a valid email', () => {
    expect(validarFormulario({ ...form, correo: 'ana@' })).toBe('Escribe un correo válido');
    expect(validarFormulario({ ...form, correo: '  ' })).toBe('Escribe un correo válido');
  });

  it('asks for 8 characters only when creating an account', () => {
    expect(validarFormulario({ ...form, modo: 'crear', nombre: 'Ana', contrasena: '1234567' })).toBe(
      'La contraseña necesita al menos 8 caracteres',
    );
    expect(validarFormulario({ ...form, contrasena: '1234567' })).toBeNull();
  });

  it('asks for a name when creating an account and a password when entering', () => {
    expect(validarFormulario({ ...form, modo: 'crear', nombre: '  ' })).toBe(MENSAJES.nombre);
    expect(validarFormulario({ ...form, contrasena: '' })).toBe(MENSAJES.contrasenaVacia);
  });
});

describe('mensajeDeError', () => {
  it('maps a 401 on login to the generic credentials message', () => {
    expect(mensajeDeError(new ApiError(401, { message: 'whatever' }), 'entrar')).toBe('El correo o la contraseña no coinciden');
  });

  it('passes through the first server field message on 422', () => {
    const body = { message: 'The given data was invalid.', errors: { email: ['Ya existe una cuenta con ese correo'] } };
    expect(mensajeDeError(new ApiError(422, body), 'crear')).toBe('Ya existe una cuenta con ese correo');
  });

  it('never shows the top-level 422 message (English, «and N more error»)', () => {
    const body = { message: 'The email has already been taken. (and 1 more error)', errors: {} };
    expect(mensajeDeError(new ApiError(422, body), 'crear')).toBe(MENSAJES.genericoCrear);
    const conCampos = { message: 'The name field is required. (and 1 more error)', errors: { password: ['La contraseña necesita al menos 8 caracteres'], name: ['Escribe cómo te llamamos'] } };
    expect(mensajeDeError(new ApiError(422, conCampos), 'crear')).toBe('Escribe cómo te llamamos');
  });

  it('maps 429 by status even though the server body is English', () => {
    expect(mensajeDeError(new ApiError(429, { message: 'Too Many Attempts.' }), 'entrar')).toBe(MENSAJES.demasiados);
  });

  it('maps 429 and a network failure to the screen copy', () => {
    expect(mensajeDeError(new ApiError(429, null), 'entrar')).toBe('Demasiados intentos. Espera un minuto y vuelve a intentar.');
    expect(mensajeDeError(new SinSenalError(), 'entrar')).toBe('No hay señal. Para entrar necesitas conexión; lo demás funciona sin ella.');
  });

  it('falls back to a calm generic message, never an exclamation', () => {
    const texto = mensajeDeError(new ApiError(500, null), 'entrar');
    expect(texto).toBe(MENSAJES.generico);
    expect(texto).not.toMatch(/[!¡]/);
  });
});

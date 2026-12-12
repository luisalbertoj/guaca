import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { login, register } from '@/features/session/auth-api';
import { type FormularioSesion, type ModoSesion, mensajeDeError, validarFormulario } from '@/features/session/errores';
import { sesion } from '@/features/session/sesion';
import type { AuthResponse } from '@/features/sync/contract';
import { BotonPrincipal, Campo, Enlace, GrupoChips } from '@/ui/controles';
import { ErrorFormulario, HojaFormulario } from '@/ui/HojaFormulario';
import { Texto } from '@/ui/Texto';
import { spacing } from '@/ui/theme';

const MODOS: readonly { valor: ModoSesion; texto: string }[] = [
  { valor: 'entrar', texto: 'Entrar' },
  { valor: 'crear', texto: 'Crear cuenta' },
];

const esRespuestaValida = (r: AuthResponse | undefined): r is AuthResponse =>
  typeof r?.token === 'string' && r.token !== '' && typeof r.user?.email === 'string' && r.device != null;

/** «Entra a Guaca» (docs/pantallas.md §7). Signing in is optional; it turns on sync. */
export default function Entrar() {
  const [form, setForm] = useState<FormularioSesion>({ modo: 'entrar', nombre: '', correo: '', contrasena: '' });
  const [mostrar, setMostrar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const crear = form.modo === 'crear';

  const cambiar = (cambios: Partial<FormularioSesion>) => {
    setForm((f) => ({ ...f, ...cambios }));
    setError(null);
  };

  const enviar = async () => {
    // The keyboard's submit bypasses the disabled button.
    if (enviando) return;
    const invalido = validarFormulario(form);
    if (invalido) {
      setError(invalido);
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      const email = form.correo.trim();
      const respuesta = crear
        ? await register({ name: form.nombre.trim(), email, password: form.contrasena })
        : await login({ email, password: form.contrasena });
      if (!esRespuestaValida(respuesta)) throw new Error('Unexpected auth response');
      // Storing the session starts the first sync (MotorSincronizacion reacts to the new token).
      await sesion.iniciar({ token: respuesta.token, user: respuesta.user, device: respuesta.device });
    } catch (e) {
      setError(mensajeDeError(e, form.modo));
      setEnviando(false);
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <HojaFormulario titulo="Entra a Guaca">
      <Texto>Sincroniza tus cuentas entre el teléfono y la web.</Texto>
      <GrupoChips etiqueta="Entrar o crear cuenta" opciones={MODOS} valor={form.modo} onChange={(modo) => cambiar({ modo })} />
      {crear ? (
        <Campo
          etiqueta="Nombre"
          placeholder="Cómo te llamamos"
          value={form.nombre}
          onChangeText={(nombre) => cambiar({ nombre })}
          autoComplete="name"
          textContentType="name"
          testID="nombre-sesion"
        />
      ) : null}
      <Campo
        etiqueta="Correo"
        value={form.correo}
        onChangeText={(correo) => cambiar({ correo })}
        keyboardType="email-address"
        inputMode="email"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        testID="correo-sesion"
      />
      <View style={styles.contrasena}>
        <View style={styles.campo}>
          <Campo
            etiqueta="Contraseña"
            value={form.contrasena}
            onChangeText={(contrasena) => cambiar({ contrasena })}
            secureTextEntry={!mostrar}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={crear ? 'new-password' : 'current-password'}
            textContentType={crear ? 'newPassword' : 'password'}
            onSubmitEditing={enviar}
            testID="contrasena-sesion"
          />
        </View>
        <Enlace onPress={() => setMostrar((m) => !m)} testID="mostrar-contrasena">
          {mostrar ? 'Ocultar' : 'Mostrar'}
        </Enlace>
      </View>
      {crear ? (
        <Texto variante="nota" color="tintaSuave">
          Mínimo 8 caracteres
        </Texto>
      ) : null}
      <ErrorFormulario mensaje={error} />
      <BotonPrincipal onPress={enviar} disabled={enviando} testID="enviar-sesion">
        {enviando ? (crear ? 'Creando tu cuenta…' : 'Entrando…') : crear ? 'Crear cuenta' : 'Entrar'}
      </BotonPrincipal>
      <Texto variante="nota" color="tintaSuave">
        Lo que ya anotaste en este dispositivo se sube a tu cuenta.
      </Texto>
    </HojaFormulario>
  );
}

const styles = StyleSheet.create({
  contrasena: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing['3'] },
  campo: { flex: 1 },
});

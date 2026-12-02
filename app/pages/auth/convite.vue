<script setup lang="ts">
import { z } from 'zod'

definePageMeta({ middleware: [] })
useSeoMeta({ title: 'Aceitar convite — Pagino', robots: 'noindex, nofollow' })
const token = ref('')
const ready = ref(false)
const step = ref<'register' | 'verify' | 'login' | 'accept' | 'finished'>('register')
const form = reactive({ email: '', name: '', password: '' })
const login = reactive({ email: '', password: '' })
const busy = ref(false)
const error = ref('')
const notice = ref('')
const schema = z.strictObject({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  name: z.string().trim().min(1).max(120),
  password: z.string().min(12).max(128),
})
onMounted(() => {
  const candidate = window.location.hash.slice(1)
  const valid = /^[a-f0-9]{64}$/.test(candidate)
  window.history.replaceState(null, '', window.location.pathname)
  if (valid) token.value = candidate
  ready.value = true
})
async function register() {
  const parsed = schema.safeParse(form)
  if (!parsed.success) { error.value = 'Confira seu e-mail, nome e senha (mínimo de 12 caracteres).'; return }
  busy.value = true; error.value = ''
  try {
    await $fetch('/api/invitations/register', { method: 'POST', body: { token: token.value, ...parsed.data } })
    form.password = ''
    login.email = parsed.data.email
    step.value = 'verify'
    notice.value = 'Solicite a confirmação do e-mail em outra aba. Depois de verificar, volte a esta aba para entrar e aceitar o convite.'
  } catch (e: unknown) {
    const status = (e as { statusCode?: number }).statusCode
    form.password = ''
    if (status === 409) { login.email = parsed.data.email; step.value = 'login'; notice.value = 'Se você já tem uma conta, entre para aceitar o convite.' }
    else error.value = status === 503 ? 'Convites ainda não estão habilitados neste ambiente.' : status === 429 ? 'Muitas tentativas. Aguarde antes de tentar novamente.' : 'Convite inválido, expirado ou indisponível.'
  } finally { busy.value = false }
}
async function signIn() {
  busy.value = true; error.value = ''
  try {
    await $fetch('/api/auth/sign-in/email', { method: 'POST', body: { email: login.email, password: login.password } })
    login.password = ''
    step.value = 'accept'; notice.value = ''
  } catch (e: unknown) {
    login.password = ''
    const status = (e as { statusCode?: number }).statusCode
    error.value = status === 503 ? 'A autenticação não está disponível neste ambiente.' : status === 429 ? 'Muitas tentativas. Aguarde antes de entrar.' : 'Não foi possível entrar. Confirme o e-mail e confira suas credenciais.'
  } finally { busy.value = false }
}
async function accept() {
  busy.value = true; error.value = ''
  try {
    await $fetch('/api/invitations/accept', { method: 'POST', body: { token: token.value } })
    token.value = ''
    step.value = 'finished'
  } catch (e: unknown) {
    const status = (e as { statusCode?: number }).statusCode
    error.value = status === 401 ? 'Entre na sua conta para continuar.' : status === 403 ? 'Confirme seu e-mail antes de aceitar.' : status === 503 ? 'Aceite indisponível neste ambiente.' : 'Convite inválido, expirado ou já utilizado.'
  } finally { busy.value = false }
}
</script>
<template>
  <section class="login-section container">
    <div class="page-intro"><p class="eyebrow">ACESSO POR CONVITE</p><h1>Entre para administrar sua instituição.</h1><p>O convite é pessoal. Seu e-mail precisa ser confirmado antes da aceitação.</p></div>
    <div class="panel form-panel login-panel">
      <p v-if="!ready" role="status">Preparando convite…</p>
      <p v-else-if="!token && step !== 'finished'" role="alert">Convite ausente ou inválido. Solicite um novo link ao operador.</p>
      <template v-else>
        <p v-if="notice" role="status">{{ notice }}</p>
        <p v-if="error" role="alert" class="feedback feedback-error">{{ error }}</p>
        <form v-if="step === 'register'" :aria-busy="busy" @submit.prevent="register">
          <h2>Criar acesso por convite</h2>
          <AppField id="invited-email" v-model="form.email" label="E-mail convidado" type="email" autocomplete="email" :maxlength="254" />
          <AppField id="invited-name" v-model="form.name" label="Nome" :maxlength="120" />
          <AppField id="invited-password" v-model="form.password" label="Senha" type="password" autocomplete="new-password" :maxlength="128" />
          <button class="button button-primary" type="submit" :disabled="busy">{{ busy ? 'Registrando…' : 'Cadastrar acesso' }}</button>
          <button class="text-button" type="button" :disabled="busy" @click="step = 'login'">Já tenho uma conta</button>
        </form>
        <div v-else-if="step === 'verify'">
          <h2>Confirme seu e-mail</h2>
          <p>Você precisa confirmar o e-mail pelo link de verificação. Não há concessão de acesso automático.</p>
          <NuxtLink to="/auth/verificar-email" target="_blank" rel="noopener noreferrer" class="button button-primary">Solicitar verificação em nova aba</NuxtLink>
          <p class="field-hint">Mantenha esta aba de convite aberta. Abra também o link de confirmação recebido por e-mail em outra aba, sem copiar o convite.</p>
          <button class="text-button" type="button" @click="step = 'login'">Já confirmei meu e-mail</button>
        </div>
        <div v-else-if="step === 'login'">
          <h2>Entre na sua conta</h2>
          <p>Use a conta correspondente ao e-mail convidado. O login e o aceite acontecem nesta aba para preservar o convite apenas na memória.</p>
          <form :aria-busy="busy" @submit.prevent="signIn">
            <AppField id="invited-login-email" v-model="login.email" label="E-mail da conta" type="email" autocomplete="username" :maxlength="254" />
            <AppField id="invited-login-password" v-model="login.password" label="Senha" type="password" autocomplete="current-password" :maxlength="128" />
            <button class="button button-primary" type="submit" :disabled="busy">{{ busy ? 'Entrando…' : 'Entrar e continuar' }}</button>
          </form>
        </div>
        <div v-else-if="step === 'accept'">
          <h2>Confirmar vínculo</h2>
          <p>O servidor validará sua sessão, e-mail verificado e convite antes de conceder a função de proprietário.</p>
          <button class="button button-primary" type="button" :disabled="busy" @click="accept">{{ busy ? 'Validando…' : 'Aceitar convite' }}</button>
          <button class="text-button" type="button" @click="step = 'login'">Preciso entrar primeiro</button>
        </div>
        <div v-else role="status">
          <h2>Convite aceito.</h2>
          <p>Sua instituição foi vinculada à sua conta.</p>
          <NuxtLink to="/admin" class="button button-primary">Abrir painel</NuxtLink>
        </div>
      </template>
    </div>
  </section>
</template>

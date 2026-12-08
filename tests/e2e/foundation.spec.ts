import { test, expect } from '@playwright/test'

test('public and admin layouts render, navigate and fit the viewport', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /O trabalho de vocês merece/ })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await expect(page.getByText(/A plataforma ainda não está aberta para cadastros/)).toBeVisible()
  await page.getByRole('link', { name: /Conheça o projeto/ }).click()
  await expect(page.getByRole('heading', { name: 'Conexão com o backend' })).toBeVisible()
  await expect(page.getByText('Respondendo', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /Verificar novamente/ }).click()
  await expect(page.getByRole('button', { name: /Verificar novamente/ })).toBeEnabled()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  expect(errors).toEqual([])
})

test('validation shows accessible errors and confirms stateless server result', async ({ page }) => {
  await page.goto('/foundation/configuracao')
  await page.getByRole('button', { name: 'Validar campos' }).click()
  await expect(page.getByLabel('Nome da instituição')).toBeFocused()
  await expect(page.getByText('Informe um nome com pelo menos 2 caracteres.')).toBeVisible()
  await page.getByLabel('Nome da instituição').fill('Associação Horizonte')
  await page.getByLabel('Endereço do site').fill('admin')
  await page.getByRole('button', { name: 'Validar campos' }).click()
  await expect(page.getByText('Este endereço está reservado.')).toBeVisible()
  await page.getByLabel('Endereço do site').fill('associacao-horizonte')
  const response = page.waitForResponse('/api/setup/validate')
  await page.getByRole('button', { name: 'Validar campos' }).click()
  expect((await response).status()).toBe(200)
  await expect(page.getByRole('status')).toContainText('Nenhuma instituição foi criada')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.reload()
  await expect(page.getByLabel('Nome da instituição')).toHaveValue('')
})

test('API health and validation have safe, no-store contracts', async ({ request }) => {
  const health = await request.get('/api/health')
  expect(health.status()).toBe(200)
  expect(await health.json()).toEqual({ status: 'ok', service: 'pagino' })
  expect(health.headers()['cache-control']).toContain('no-store')
  expect(health.headers()['x-request-id']).toMatch(/^[a-f0-9-]{36}$/)
  const invalid = await request.post('/api/setup/validate', { data: { name: 'Teste', slug: 'admin', role: 'owner' } })
  expect(invalid.status()).toBe(422)
  expect((await invalid.json()).data.code).toBe('VALIDATION_ERROR')
  const valid = await request.post('/api/setup/validate', { data: { name: 'Teste', slug: 'teste' } })
  expect(await valid.json()).toEqual({ valid: true, persisted: false, data: { name: 'Teste', slug: 'teste' } })
  const crossOrigin = await request.post('/api/setup/validate', { headers: { origin: 'https://untrusted.example' }, data: { name: 'Teste', slug: 'teste' } })
  expect(crossOrigin.status()).toBe(403)
  const noJson = await request.post('/api/setup/validate', { data: 'text' })
  expect(noJson.status()).toBe(415)
  const malformed = await request.post('/api/setup/validate', { headers: { 'content-type': 'application/json' }, data: Buffer.from('{invalid') })
  expect(malformed.status()).toBe(400)
  const tooLarge = await request.post('/api/setup/validate', { data: { name: 'a'.repeat(9000), slug: 'teste' } })
  expect(tooLarge.status()).toBe(413)
})

test('unknown pages use a safe recovery screen', async ({ page }) => {
  const response = await page.goto('/pagina-inexistente')
  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { name: 'Esta página não foi encontrada.' })).toBeVisible()
  await page.getByRole('button', { name: /Voltar ao início/ }).click()
  await expect(page.getByRole('heading', { name: /O trabalho de vocês merece/ })).toBeVisible()
})

test('authentication stays closed when private configuration is absent', async ({ page }) => {
  await page.goto('/admin')
  await expect(page).toHaveURL(/\/auth\/login$/)
  await page.getByLabel('E-mail').fill('person@example.test')
  await page.getByLabel('Senha', { exact: true }).fill('synthetic-test-password')
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('ainda não está conectado')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})


test('private invitation clears URL fragment and refuses signup when onboarding is disabled', async ({ page }) => {
  const token = 'a'.repeat(64)
  await page.goto('/auth/convite#' + token)
  await expect(page.getByRole('heading', { name: 'Criar acesso por convite' })).toBeVisible()
  await expect(page).toHaveURL(/\/auth\/convite$/)
  expect(await page.evaluate(() => location.hash)).toBe('')
  await page.getByLabel('E-mail convidado').fill('invited@example.test')
  await page.getByLabel('Nome').fill('Conta Sintética')
  await page.getByLabel('Senha').fill('safe-synthetic-password')
  await page.getByRole('button', { name: 'Cadastrar acesso' }).click()
  await expect(page.getByRole('alert')).toContainText('Convites ainda não estão habilitados')
  expect(await page.evaluate(() => document.body.innerText.includes('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'))).toBe(false)
})

test('invitation verification and login keep the token only in this tab', async ({ page }) => {
  const token = 'c'.repeat(64)
  await page.route('**/api/invitations/register', route => route.fulfill({
    status: 200, contentType: 'application/json', body: '{"registered":true}',
  }))
  await page.goto('/auth/convite#' + token)
  await page.getByLabel('E-mail convidado').fill('invite@example.test')
  await page.getByLabel('Nome').fill('Pessoa Convidada')
  await page.getByLabel('Senha').fill('long-synthetic-password')
  await page.getByRole('button', { name: 'Cadastrar acesso' }).click()
  await expect(page.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeVisible()
  await expect(page.getByText('Depois de verificar, volte a esta aba', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Já confirmei meu e-mail' }).click()
  await expect(page.getByRole('heading', { name: 'Entre na sua conta' })).toBeVisible()
  await expect(page).toHaveURL(/\/auth\/convite$/)
  expect(await page.evaluate(() => location.hash)).toBe('')
})

test('private invitation never offers registration without a valid fragment', async ({ page }) => {
  await page.goto('/auth/convite#not-a-token')
  await expect(page.getByRole('alert')).toContainText('Convite ausente ou inválido')
  await expect(page).toHaveURL(/\/auth\/convite$/)
  await expect(page.getByRole('button', { name: 'Cadastrar acesso' })).toHaveCount(0)
})


test('invitation UI progresses through explicit login and acceptance with mocked HTTP', async ({ page }) => {
  // UI contract test only: it does NOT exercise Better Auth, RLS or remote onboarding.
  const token = 'b'.repeat(64)
  let registered = false, authenticated = false, accepted = false
  await page.route('**/api/invitations/register', async route => {
    const body = route.request().postDataJSON() as { token: string; email: string }
    expect(body.token).toBe(token)
    expect(body.email).toBe('owner@example.test')
    registered = true
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{"registered":true}' })
  })
  await page.route('**/api/auth/sign-in/email', async route => {
    const body = route.request().postDataJSON() as { email: string; password: string }
    expect(body.email).toBe('owner@example.test')
    expect(body.password).toBe('secure-synthetic-login')
    authenticated = true
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true}' })
  })
  await page.route('**/api/invitations/accept', async route => {
    expect(authenticated).toBe(true)
    const body = route.request().postDataJSON() as { token: string }
    expect(body.token).toBe(token)
    accepted = true
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{"institutionId":"00000000-0000-4000-8000-000000000001"}' })
  })
  await page.goto('/auth/convite#' + token)
  await expect(page).toHaveURL(/\/auth\/convite$/)
  await page.getByLabel('E-mail convidado').fill('owner@example.test')
  await page.getByLabel('Nome').fill('Proprietário Sintético')
  await page.getByLabel('Senha').fill('secure-synthetic-register')
  await page.getByRole('button', { name: 'Cadastrar acesso' }).click()
  await expect(page.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeVisible()
  expect(registered).toBe(true)
  await page.getByRole('button', { name: 'Já confirmei meu e-mail' }).click()
  await page.getByLabel('Senha').fill('secure-synthetic-login')
  await page.getByRole('button', { name: 'Entrar e continuar' }).click()
  await expect(page.getByRole('heading', { name: 'Confirmar vínculo' })).toBeVisible()
  expect(authenticated).toBe(true)
  await page.getByRole('button', { name: 'Aceitar convite' }).click()
  await expect(page.getByRole('heading', { name: 'Convite aceito.' })).toBeVisible()
  expect(accepted).toBe(true)
  await expect(page).toHaveURL(/\/auth\/convite$/)
})

test('invitation endpoints stay closed at the HTTP boundary without private configuration', async ({ request }) => {
  // Use the actual Nitro HTTP handlers; unit-only tests cannot prove the runtime gate.
  const token = 'd'.repeat(64)
  const endpoints = [
    { path: '/api/invitations/register', body: { token, email: 'synthetic@example.test', name: 'Synthetic Owner', password: 'synthetic-password-123', role: 'owner' } },
    { path: '/api/invitations/accept', body: { token, userId: 'forged-owner' } },
  ] as const
  for (const endpoint of endpoints) {
    const response = await request.post(endpoint.path, { data: endpoint.body })
    expect(response.status()).toBe(503)
    const body = await response.text()
    expect(body).not.toContain(token)
    expect(body).not.toContain('forged-owner')
    expect(body).not.toContain('synthetic-password-123')
  }
})

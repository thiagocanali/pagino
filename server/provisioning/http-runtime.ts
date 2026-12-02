import { getRequestIP, toWebRequest, type H3Event } from 'h3'
import { getAuthentication } from '../auth/runtime'
import { AccessError } from '../auth/service'
import { apiError } from '../utils/api-error'
import { handleInvitationRequest, type InvitationAction } from './http'

export async function invitationOperation(event: H3Event, action: InvitationAction) {
  const requestId = String(event.context?.requestId ?? '')
  const unavailable = () => apiError(503, { code: 'SERVICE_UNAVAILABLE', message: 'Convites indisponíveis neste ambiente.', requestId })
  try {
    const config = useRuntimeConfig(event)
    if (config.invitationOnboardingEnabled !== true || !config.invitationDatabaseUrl) throw new AccessError(503)
    return await handleInvitationRequest(await getAuthentication(event), toWebRequest(event), getRequestIP(event, { xForwardedFor: false }) ?? 'unknown', config.invitationDatabaseUrl, action)
  }
  catch (error) {
    const status = error instanceof AccessError ? error.status : 503
    const messages = { 400: 'Convite ou dados inválidos.', 401: 'Entre para continuar.', 403: 'Acesso não permitido.', 405: 'Método não permitido.', 409: 'Não foi possível concluir este cadastro. Utilize sua conta existente ou solicite ajuda.', 413: 'Dados excedem o limite.', 415: 'Envie JSON.', 429: 'Muitas tentativas. Aguarde um minuto.' } as const
    if (!Object.hasOwn(messages, status)) throw unavailable()
    throw apiError(status, { code: status === 401 ? 'UNAUTHORIZED' : status === 403 ? 'FORBIDDEN' : 'INVALID_REQUEST', message: messages[status as keyof typeof messages], requestId })
  }
}

import { z } from 'zod'
import { AccessError, consumeLoginAttempt, type Authentication } from '../auth/service'
import { invitationTokenSchema } from '../../shared/schemas/provisioning'
import { readInvitationInput } from './http-input'
import { registerInvitedOwner } from './register'
import { acceptInitialOwnerInvitation } from './accept'

const acceptSchema = z.strictObject({ token: invitationTokenSchema })
export type InvitationAction = 'register' | 'accept'

export async function handleInvitationRequest(runtime: Authentication, request: Request, clientIP: string, databaseUrl: string, action: InvitationAction) {
  const input = await readInvitationInput(request, runtime.origin)
  if (!await consumeLoginAttempt(runtime, clientIP, action === 'register' ? 'invitation-register' : 'invitation-accept')) throw new AccessError(429)
  if (action === 'register') {
    await registerInvitedOwner(runtime, input, databaseUrl)
    return { registered: true }
  }
  const parsed = acceptSchema.safeParse(input)
  if (!parsed.success) throw new AccessError(400)
  return acceptInitialOwnerInvitation(runtime, request.headers, parsed.data.token, databaseUrl)
}

import { defineEventHandler } from 'h3'
import { invitationOperation } from '../../provisioning/http-runtime'

export default defineEventHandler(event => invitationOperation(event, 'register'))

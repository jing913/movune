import { IdentifierClaim } from '../models/identifierClaimModel.js'
import {
  canonicalizeEmailIdentifier,
  canonicalizeUsernameIdentifier,
  type IdentifierKind,
} from '../utils/identifierPolicy.js'

type ClaimLookup = (query: {
  kind: IdentifierKind
  canonicalKey: string
  state: 'active'
}) => Promise<{ ownerUserId: unknown } | null>

const lookupClaim: ClaimLookup = async (query) => IdentifierClaim.findOne(query).lean()

export const resolveLoginOwner = async (identifier: string, lookup: ClaimLookup = lookupClaim) => {
  const kind: IdentifierKind = identifier.includes('@') ? 'email' : 'username'
  const canonical =
    kind === 'email'
      ? canonicalizeEmailIdentifier(identifier)
      : canonicalizeUsernameIdentifier(identifier)
  const claim = await lookup({ kind, canonicalKey: canonical.canonicalKey, state: 'active' })
  return claim?.ownerUserId ?? null
}

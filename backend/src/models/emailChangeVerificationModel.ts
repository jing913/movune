import { Schema, model, type Types } from 'mongoose'

export interface IEmailChangeVerification {
  user: Types.ObjectId
  email: string
  canonicalEmail: string
  tokenHash: string
  expiresAt: Date
}

const schema = new Schema<IEmailChangeVerification>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    email: { type: String, required: true },
    canonicalEmail: { type: String, required: true },
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, autoIndex: false, autoCreate: false },
)

schema.index({ user: 1 }, { unique: true })
schema.index({ canonicalEmail: 1 }, { unique: true })
schema.index({ tokenHash: 1 }, { unique: true })
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export const EmailChangeVerification = model<IEmailChangeVerification>(
  'EmailChangeVerification',
  schema,
)

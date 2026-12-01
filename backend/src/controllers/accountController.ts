import type { NextFunction, Request, Response } from 'express'
import { StatusCodes } from 'http-status-codes'
import { compare } from 'bcrypt'
import mongoose from 'mongoose'
import * as yup from 'yup'
import { User } from '../models/userModel.js'
import { RefreshToken } from '../models/refreshTokenModel.js'
import { IdentifierClaim } from '../models/identifierClaimModel.js'
import { EmailChangeVerification } from '../models/emailChangeVerificationModel.js'
import { canonicalizeEmailIdentifier, IdentifierPolicyError } from '../utils/identifierPolicy.js'
import { hash, random } from '../utils/refreshToken.js'
import { createFrontendApplicationUrl } from '../configs/frontendConfiguration.js'
import { sendEmailChangeVerificationEmail } from '../services/emailService.js'
import {
  AvatarAssetError,
  deleteAvatarAsset,
  uploadAvatarAsset,
} from '../services/avatarAssetService.js'
import { serializeCurrentUser } from './userController.js'

export const EMAIL_CHANGE_TOKEN_TTL_MS = 30 * 60 * 1000

const passwordSchema = yup.object({
  currentPassword: yup.string().required(),
  newPassword: yup.string().required().min(8),
  passwordConfirmation: yup
    .string()
    .required()
    .oneOf([yup.ref('newPassword')], 'Password confirmation does not match'),
})

const emailChangeSchema = yup.object({
  currentPassword: yup.string().required(),
  newEmail: yup.string().trim().required().email(),
})

const verifyEmailSchema = yup.object({ token: yup.string().required().max(256) })

const currentUserWithPassword = async (req: Request) =>
  req.user ? User.findById(req.user._id).select('+password') : null

const isDuplicateKeyError = (error: unknown): error is { code: 11000 } =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === 11000

export const changePassword = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = await passwordSchema.validate(req.body, { stripUnknown: true })
    const user = await currentUserWithPassword(req)
    if (!user) return res.status(StatusCodes.UNAUTHORIZED).json({ message: 'Unauthorized' })
    if (!(await compare(body.currentPassword, user.password))) {
      return res.status(StatusCodes.BAD_REQUEST).json({ message: '目前密碼不正確' })
    }
    user.password = body.newPassword
    await user.save()
    await RefreshToken.deleteMany({ user: user._id })
    return res.status(StatusCodes.OK).json({ message: '密碼已更新，請重新登入' })
  } catch (error) {
    next(error)
  }
}

export const requestEmailChange = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = await emailChangeSchema.validate(req.body, { stripUnknown: true })
    const user = await currentUserWithPassword(req)
    if (!user) return res.status(StatusCodes.UNAUTHORIZED).json({ message: 'Unauthorized' })
    if (!(await compare(body.currentPassword, user.password))) {
      return res.status(StatusCodes.BAD_REQUEST).json({ message: '目前密碼不正確' })
    }
    const email = canonicalizeEmailIdentifier(body.newEmail)
    if (email.canonicalKey === canonicalizeEmailIdentifier(user.email).canonicalKey) {
      return res
        .status(StatusCodes.BAD_REQUEST)
        .json({ message: '新電子郵件必須與目前電子郵件不同' })
    }
    const claim = await IdentifierClaim.findOne({ kind: 'email', canonicalKey: email.canonicalKey })
    if (claim) return res.status(StatusCodes.CONFLICT).json({ message: '此電子郵件無法使用' })

    const token = random()
    await EmailChangeVerification.findOneAndUpdate(
      { user: user._id },
      {
        user: user._id,
        email: email.representation,
        canonicalEmail: email.canonicalKey,
        tokenHash: hash(token),
        expiresAt: new Date(Date.now() + EMAIL_CHANGE_TOKEN_TTL_MS),
      },
      { upsert: true, runValidators: true },
    )
    const url = createFrontendApplicationUrl('verify-email')
    url.searchParams.set('token', token)
    await sendEmailChangeVerificationEmail(email.representation, url.toString())
    return res
      .status(StatusCodes.ACCEPTED)
      .json({ message: '驗證信已寄出，請於 30 分鐘內完成驗證' })
  } catch (error) {
    if (error instanceof IdentifierPolicyError) {
      return res.status(StatusCodes.BAD_REQUEST).json({ message: error.message })
    }
    if (isDuplicateKeyError(error)) {
      return res.status(StatusCodes.CONFLICT).json({ message: '此電子郵件無法使用' })
    }
    next(error)
  }
}

export const verifyEmailChange = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { token } = await verifyEmailSchema.validate(req.body, { stripUnknown: true })
    let changed = false
    await mongoose.connection.transaction(async (session) => {
      const verification = await EmailChangeVerification.findOneAndDelete({
        tokenHash: hash(token),
        expiresAt: { $gt: new Date() },
      }).session(session)
      if (!verification) return
      const user = await User.findById(verification.user).session(session)
      if (!user) return
      const current = canonicalizeEmailIdentifier(user.email)
      await IdentifierClaim.updateOne(
        {
          kind: 'email',
          canonicalKey: current.canonicalKey,
          ownerUserId: user._id,
          state: 'active',
        },
        { state: 'reserved' },
        { session },
      )
      await IdentifierClaim.create(
        [
          {
            kind: 'email',
            canonicalKey: verification.canonicalEmail,
            ownerUserId: user._id,
            state: 'active',
          },
        ],
        { session },
      )
      user.email = verification.email
      await user.save({ session })
      await RefreshToken.deleteMany({ user: user._id }).session(session)
      changed = true
    })
    if (!changed) {
      return res.status(StatusCodes.BAD_REQUEST).json({ message: '電子郵件驗證連結無效或已過期' })
    }
    return res.status(StatusCodes.OK).json({ message: '電子郵件已更新，請重新登入' })
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return res.status(StatusCodes.CONFLICT).json({ message: '此電子郵件無法使用' })
    }
    next(error)
  }
}

export const uploadAvatar = async (req: Request, res: Response, next: NextFunction) => {
  if (!req.user) return res.status(StatusCodes.UNAUTHORIZED).json({ message: 'Unauthorized' })
  try {
    const asset = await uploadAvatarAsset(
      req.user._id.toString(),
      Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0),
      req.header('content-type'),
    )
    req.user.avatar = asset.url
    req.user.avatarPublicId = asset.publicId
    await req.user.save()
    return res
      .status(StatusCodes.OK)
      .json({ user: await serializeCurrentUser(req.user, new Date()) })
  } catch (error) {
    if (error instanceof AvatarAssetError) {
      return res.status(StatusCodes.BAD_REQUEST).json({ message: error.message })
    }
    next(error)
  }
}

export const restoreDefaultAvatar = async (req: Request, res: Response, next: NextFunction) => {
  if (!req.user) return res.status(StatusCodes.UNAUTHORIZED).json({ message: 'Unauthorized' })
  try {
    const user = await User.findById(req.user._id).select('+avatarPublicId')
    if (!user) return res.status(StatusCodes.UNAUTHORIZED).json({ message: 'Unauthorized' })
    if (user.avatarPublicId) await deleteAvatarAsset(user.avatarPublicId)
    user.set({ avatar: undefined, avatarPublicId: undefined })
    await user.save()
    return res.status(StatusCodes.OK).json({ user: await serializeCurrentUser(user, new Date()) })
  } catch (error) {
    if (error instanceof AvatarAssetError) {
      return res.status(StatusCodes.SERVICE_UNAVAILABLE).json({ message: error.message })
    }
    next(error)
  }
}

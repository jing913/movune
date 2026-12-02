import type { Request, Response } from 'express'
import { User } from '../models/userModel.js'
import { StatusCodes } from 'http-status-codes'
import * as yup from 'yup'
import { compare } from 'bcrypt'
import jwt from 'jsonwebtoken'
import { RefreshToken } from '../models/refreshTokenModel.js'
import { PasswordResetToken } from '../models/passwordResetTokenModel.js'
import {
  random,
  hash,
  refreshCookieOptions,
  getRefreshCookieOptions,
  REFRESH_TOKEN_TTL_MS,
} from '../utils/refreshToken.js'
import {
  EmailDeliveryError,
  getSafeEmailFailureDetails,
  sendPasswordResetEmail,
} from '../services/emailService.js'
import { createFrontendApplicationUrl } from '../configs/frontendConfiguration.js'
import {
  RegistrationConflictError,
  RegistrationConsentError,
  registerUser,
} from '../services/registrationService.js'
import { IdentifierPolicyError } from '../utils/identifierPolicy.js'
import { resolveLoginOwner } from '../services/loginIdentityService.js'
import { PRIVACY_POLICY_VERSION } from '../constants/privacyPolicy.js'

export const PASSWORD_RESET_TOKEN_TTL_MS = 30 * 60 * 1000
export const FORGOT_PASSWORD_MESSAGE = '如果此 Email 已註冊，我們會寄送密碼重設連結。'
export const INVALID_RESET_TOKEN_MESSAGE = '密碼重設連結無效或已過期'

const registerSchema = yup.object({
  account: yup.string().required(),
  email: yup.string().trim().required().email(),
  password: yup.string().required().min(8),
  privacyPolicyAccepted: yup
    .mixed<true>()
    .oneOf([true], '請先閱讀並同意隱私權政策。')
    .required('請先閱讀並同意隱私權政策。'),
  privacyPolicyVersion: yup
    .string()
    .oneOf([PRIVACY_POLICY_VERSION], '隱私權政策版本已更新，請重新閱讀並同意。')
    .required('隱私權政策版本已更新，請重新閱讀並同意。'),
})

const loginSchema = yup
  .object({
    identifier: yup.string().max(254),
    email: yup.string().email(),
    password: yup.string().required(),
    rememberMe: yup.boolean().default(false),
  })
  .test('identifier-required', 'identifier is required', (value) =>
    Boolean(value.identifier || value.email),
  )

const forgotPasswordSchema = yup.object({
  email: yup.string().required().email(),
})

const resetPasswordSchema = yup.object({
  token: yup.string().required().max(256),
  password: yup.string().required().min(8),
  passwordConfirmation: yup
    .string()
    .required()
    .oneOf([yup.ref('password')], 'Password confirmation does not match'),
})

export const register = async (req: Request, res: Response) => {
  const parsedBody = await registerSchema.validate(req.body, { stripUnknown: true })

  try {
    await registerUser(parsedBody)
  } catch (error) {
    if (error instanceof IdentifierPolicyError) {
      res.status(StatusCodes.BAD_REQUEST).json({ message: error.message })
      return
    }
    if (error instanceof RegistrationConsentError) {
      res.status(StatusCodes.BAD_REQUEST).json({ message: '請先閱讀並同意隱私權政策。' })
      return
    }
    if (error instanceof RegistrationConflictError) {
      res.status(StatusCodes.CONFLICT).json({ message: error.message, code: error.code })
      return
    }
    throw error
  }

  res.status(StatusCodes.CREATED).json({
    message: 'Register successful',
  })
}

export const login = async (req: Request, res: Response) => {
  const parsedBody = await loginSchema.validate(req.body, {
    stripUnknown: true,
  })

  const { password, rememberMe } = parsedBody
  const identifier = parsedBody.identifier ?? parsedBody.email!
  let ownerUserId
  try {
    ownerUserId = await resolveLoginOwner(identifier)
  } catch (error) {
    if (!(error instanceof IdentifierPolicyError)) throw error
  }
  const user = ownerUserId ? await User.findById(ownerUserId).select('+password') : null

  if (!user) {
    res.status(StatusCodes.UNAUTHORIZED).json({
      message: 'Invalid identifier or password',
    })

    return
  }
  const isPasswordValid = await compare(password, user.password)

  if (!isPasswordValid) {
    res.status(StatusCodes.UNAUTHORIZED).json({
      message: 'Invalid identifier or password',
    })

    return
  }

  const accessToken = jwt.sign({ userId: user._id }, process.env.JWT_SECRET!, {
    expiresIn: '15m',
  })

  const refreshToken = random()
  const hashedRefreshToken = hash(refreshToken)

  await RefreshToken.create({
    user: user._id,
    refreshToken: hashedRefreshToken,
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
    rememberMe,
  })

  res
    .status(StatusCodes.OK)
    .cookie('refresh', refreshToken, getRefreshCookieOptions(rememberMe))
    .json({
      message: 'Login successful',
      accessToken,
    })
}

export const refresh = async (req: Request, res: Response) => {
  // 取原始 RT
  const refreshToken = req.cookies.refresh

  // 沒有 RT
  if (!refreshToken) {
    res.status(StatusCodes.UNAUTHORIZED).json({
      message: 'Invalid refresh token',
    })

    return
  }
  const hashedRefreshToken = hash(refreshToken)

  const storedRefreshToken = await RefreshToken.findOne({
    refreshToken: hashedRefreshToken,
  })

  if (!storedRefreshToken) {
    res.status(StatusCodes.UNAUTHORIZED).json({
      message: 'Invalid refresh token',
    })

    return
  }

  // RT 已過期
  if (storedRefreshToken.expiresAt < new Date()) {
    // 清除這筆 RT
    await storedRefreshToken.deleteOne()

    res.status(StatusCodes.UNAUTHORIZED).json({
      message: 'Invalid refresh token',
    })

    return
  }

  // 簽發新的 AT
  const accessToken = jwt.sign({ userId: storedRefreshToken.user }, process.env.JWT_SECRET!, {
    expiresIn: '15m',
  })
  await storedRefreshToken.deleteOne()

  // 新 RT
  const newRefreshToken = random()
  const newHashedRefreshToken = hash(newRefreshToken)
  const rememberMe = storedRefreshToken.rememberMe ?? true

  await RefreshToken.create({
    user: storedRefreshToken.user,
    refreshToken: newHashedRefreshToken,
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
    rememberMe,
  })

  // .cookie 存新 RT 進 cookie
  // .json 將新的 AT response body 回傳給前端
  res
    .status(StatusCodes.OK)
    .cookie('refresh', newRefreshToken, getRefreshCookieOptions(rememberMe))
    .json({
      message: 'Refresh successful',
      accessToken,
    })
}

// 登出
export const logout = async (req: Request, res: Response) => {
  const refreshToken = req.cookies.refresh

  if (refreshToken) {
    const hashedRefreshToken = hash(refreshToken)

    // 有就刪除
    await RefreshToken.findOneAndDelete({
      refreshToken: hashedRefreshToken,
    })
  }
  // 清除 cookie
  res.status(StatusCodes.OK).clearCookie('refresh', refreshCookieOptions).json({
    message: 'Logout successful',
  })
}

type PasswordResetUser = {
  id: string
  email: string
}

type PasswordResetDependencies = {
  findUserByEmail(email: string): Promise<PasswordResetUser | null>
  upsertResetToken(userId: string, tokenHash: string, expiresAt: Date): Promise<void>
  createToken(): string
  hashToken(token: string): string
  createResetUrl(token: string): string
  sendResetEmail(recipient: string, resetUrl: string): Promise<unknown>
  now(): number
}

const passwordResetDependencies: PasswordResetDependencies = {
  async findUserByEmail(email) {
    const user = await User.findOne({ email }).select('_id email').lean()
    return user ? { id: user._id.toString(), email: user.email } : null
  },
  async upsertResetToken(userId, tokenHash, expiresAt) {
    await PasswordResetToken.findOneAndUpdate(
      { user: userId },
      { tokenHash, expiresAt },
      { upsert: true, runValidators: true },
    )
  },
  createToken: random,
  hashToken: hash,
  createResetUrl(token) {
    const resetUrl = createFrontendApplicationUrl('reset-password')
    resetUrl.searchParams.set('token', token)
    return resetUrl.toString()
  },
  sendResetEmail: sendPasswordResetEmail,
  now: Date.now,
}

export const issuePasswordReset = async (
  email: string,
  overrides: Partial<PasswordResetDependencies> = {},
) => {
  const dependencies = { ...passwordResetDependencies, ...overrides }
  const user = await dependencies.findUserByEmail(email)

  if (!user) {
    return
  }

  const rawToken = dependencies.createToken()
  const tokenHash = dependencies.hashToken(rawToken)
  const expiresAt = new Date(dependencies.now() + PASSWORD_RESET_TOKEN_TTL_MS)

  await dependencies.upsertResetToken(user.id, tokenHash, expiresAt)

  await dependencies.sendResetEmail(user.email, dependencies.createResetUrl(rawToken))
}

const logPasswordResetFailure = (error: unknown) => {
  if (error instanceof EmailDeliveryError) {
    console.error('Password reset email delivery failed', getSafeEmailFailureDetails(error))
    return
  }

  console.error('Password reset request processing failed', { category: 'unexpected' })
}

export const createForgotPasswordHandler =
  (processRequest: (email: string) => Promise<void> = issuePasswordReset) =>
  async (req: Request, res: Response) => {
    const { email } = await forgotPasswordSchema.validate(req.body, {
      stripUnknown: true,
    })

    void processRequest(email).catch(logPasswordResetFailure)

    res.status(StatusCodes.OK).json({
      message: FORGOT_PASSWORD_MESSAGE,
    })
  }

export const forgotPassword = createForgotPasswordHandler()

export const resetPassword = async (req: Request, res: Response) => {
  const { token, password } = await resetPasswordSchema.validate(req.body, {
    stripUnknown: true,
  })

  const resetToken = await PasswordResetToken.findOneAndDelete({
    tokenHash: hash(token),
    expiresAt: {
      $gt: new Date(),
    },
  })

  if (!resetToken) {
    res.status(StatusCodes.BAD_REQUEST).json({
      message: INVALID_RESET_TOKEN_MESSAGE,
    })
    return
  }

  const user = await User.findById(resetToken.user)

  if (!user) {
    res.status(StatusCodes.BAD_REQUEST).json({
      message: INVALID_RESET_TOKEN_MESSAGE,
    })
    return
  }

  user.password = password
  await user.save()
  await RefreshToken.deleteMany({ user: user._id })

  res.status(StatusCodes.OK).json({
    message: '密碼重設成功，請重新登入',
  })
}

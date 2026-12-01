import express from 'express'
import {
  getEncounterCandidates,
  getBlockedUsers,
  getUser,
  getUsers,
  getMe,
  getMyEnforcementNotices,
  getMessagingPrivacy,
  getMoviePeople,
  getMovieSpace,
  updateFavoriteVisibility,
  updateProfile,
  patchMessagingPrivacy,
} from '../controllers/userController.js'
import passport from 'passport'
import { getMovieDna } from '../controllers/movieDnaController.js'
import { getDnaMatch } from '../controllers/dnaMatchController.js'
import { getFormalRecommendations } from '../controllers/formalRecommendationController.js'
import { blockUser, unblockUser } from '../controllers/blockController.js'
import { reportUser } from '../controllers/reportController.js'
import { rateLimit } from 'express-rate-limit'
import {
  changePassword,
  requestEmailChange,
  restoreDefaultAvatar,
  uploadAvatar,
  verifyEmailChange,
} from '../controllers/accountController.js'

const router = express.Router()
const requireAuth = passport.authenticate('jwt', { session: false })
const sensitiveActionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: '請稍後再試。' },
})
const avatarUploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 12,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: '頭像上傳次數過多，請稍後再試。' },
})

router.get('/', requireAuth, getUsers)
router.get('/recommendations', requireAuth, getFormalRecommendations)
router.get('/me', requireAuth, getMe)
router.get('/me/enforcement-notices', requireAuth, getMyEnforcementNotices)
router.get('/me/privacy', requireAuth, getMessagingPrivacy)
router.patch('/me/privacy', requireAuth, patchMessagingPrivacy)
router.get('/me/blocked-users', requireAuth, getBlockedUsers)
router.post('/encounter', requireAuth, getEncounterCandidates)
router.patch('/me/favorite-visibility', requireAuth, updateFavoriteVisibility)
router.patch('/me/profile', requireAuth, updateProfile)
router.post('/me/password', sensitiveActionLimiter, requireAuth, changePassword)
router.post('/me/email-change', sensitiveActionLimiter, requireAuth, requestEmailChange)
router.post('/email-change/verify', sensitiveActionLimiter, verifyEmailChange)
router.post(
  '/me/avatar',
  avatarUploadLimiter,
  requireAuth,
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '5mb' }),
  uploadAvatar,
)
router.delete('/me/avatar', requireAuth, restoreDefaultAvatar)
router.put('/:userId/block', requireAuth, blockUser)
router.delete('/:userId/block', requireAuth, unblockUser)
router.post('/:userId/report', requireAuth, reportUser)
router.get('/movie/:tmdbId/people', requireAuth, getMoviePeople)
router.get('/:id/movie-space', requireAuth, getMovieSpace)
router.get('/:id/movie-dna', requireAuth, getMovieDna)
router.get('/:id/dna-match', requireAuth, getDnaMatch)
router.get('/:id', requireAuth, getUser)

export default router

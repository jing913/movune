<template>
  <Dialog :open="props.open" @update:open="handleOpenChange">
    <DialogContent
      class="max-h-[calc(100dvh-2rem)] overflow-x-hidden overflow-y-auto overscroll-contain p-4 sm:max-h-none sm:max-w-md sm:overflow-visible sm:p-6"
    >
      <DialogHeader>
        <DialogTitle>{{ dialogTitle }}</DialogTitle>
        <DialogDescription>{{ dialogDescription }}</DialogDescription>
      </DialogHeader>

      <form class="space-y-4 sm:space-y-6" novalidate @submit="onSubmit">
        <FieldGroup class="gap-4 sm:gap-5">
          <Field v-if="mode === 'register'" :data-invalid="Boolean(errors.account)">
            <FieldLabel for="auth-account">帳號</FieldLabel>
            <Input
              id="auth-account"
              v-model="account"
              v-bind="accountAttrs"
              type="text"
              placeholder="請輸入帳號"
              autocomplete="username"
              :aria-invalid="Boolean(errors.account)"
              :aria-describedby="errors.account ? 'auth-account-error' : undefined"
            />
            <FieldDescription>可用於登入，建立後無法修改。</FieldDescription>
            <FieldError id="auth-account-error" :errors="[errors.account]" />
          </Field>

          <Field v-if="mode === 'login'" :data-invalid="Boolean(errors.identifier)">
            <FieldLabel for="auth-identifier">帳號或電子郵件</FieldLabel>
            <Input
              id="auth-identifier"
              v-model="identifier"
              v-bind="identifierAttrs"
              type="text"
              placeholder="請輸入帳號或電子郵件"
              autocomplete="username"
              :aria-invalid="Boolean(errors.identifier)"
            />
            <FieldError :errors="[errors.identifier]" />
          </Field>

          <Field v-else :data-invalid="Boolean(errors.email)">
            <FieldLabel for="auth-email">電子郵件</FieldLabel>
            <Input
              id="auth-email"
              v-model="email"
              v-bind="emailAttrs"
              type="email"
              placeholder="請輸入電子郵件"
              autocomplete="email"
              :aria-invalid="Boolean(errors.email)"
              :aria-describedby="errors.email ? 'auth-email-error' : undefined"
            />
            <FieldError id="auth-email-error" :errors="[errors.email]" />
            <FieldDescription v-if="mode === 'register'">用於登入與帳號安全。</FieldDescription>
          </Field>

          <Field v-if="mode !== 'forgot'" :data-invalid="Boolean(errors.password)">
            <FieldLabel for="auth-password">密碼</FieldLabel>
            <div class="relative">
              <Input
                id="auth-password"
                v-model="password"
                v-bind="passwordAttrs"
                :type="showPassword ? 'text' : 'password'"
                placeholder="請輸入密碼"
                :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
                class="pr-10"
                :aria-invalid="Boolean(errors.password)"
                :aria-describedby="passwordDescribedBy"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                class="absolute top-0 right-0 h-9 w-9 text-muted-foreground hover:bg-transparent hover:text-foreground"
                :aria-label="showPassword ? '隱藏密碼' : '顯示密碼'"
                :aria-pressed="showPassword"
                @click="showPassword = !showPassword"
              >
                <EyeOffIcon v-if="showPassword" />
                <EyeIcon v-else />
              </Button>
            </div>
            <FieldDescription v-if="mode === 'register'" id="auth-password-description">
              密碼至少 8 個字元
            </FieldDescription>
            <FieldError id="auth-password-error" :errors="[errors.password]" />
          </Field>

          <Field
            v-if="mode === 'register'"
            orientation="horizontal"
            class="items-start gap-2"
            :data-invalid="Boolean(errors.privacyPolicyAccepted)"
          >
            <Checkbox
              id="auth-privacy-policy-accepted"
              v-model="privacyPolicyAccepted"
              v-bind="privacyPolicyAcceptedAttrs"
              required
              :aria-invalid="Boolean(errors.privacyPolicyAccepted)"
              aria-labelledby="auth-privacy-policy-label"
              aria-describedby="auth-privacy-policy-requirement auth-privacy-policy-error"
              class="mt-1"
            />
            <div class="min-w-0 text-sm leading-[1.6] text-muted-foreground">
              <p id="auth-privacy-policy-label">
                我已閱讀並了解 Movune 的
                <a
                  :href="privacyPolicyUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="text-accent-caramel underline underline-offset-2 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                  @click.stop
                  >隱私權政策</a
                >，並同意 Movune 依該政策所述之目的及方式蒐集、處理與利用我的個人資料。
              </p>
              <p id="auth-privacy-policy-requirement" class="mt-1 text-xs">
                必填：勾選後才能註冊。
              </p>
              <FieldError id="auth-privacy-policy-error" :errors="[errors.privacyPolicyAccepted]" />
            </div>
          </Field>
        </FieldGroup>

        <div v-if="mode === 'login'" class="flex items-center justify-between gap-4">
          <Field orientation="horizontal" class="w-auto items-center gap-2">
            <Checkbox
              id="auth-remember-me"
              v-model="rememberMe"
              v-bind="rememberMeAttrs"
              :aria-invalid="Boolean(errors.rememberMe)"
            />
            <FieldLabel for="auth-remember-me">記住我</FieldLabel>
          </Field>
          <Button
            type="button"
            variant="link"
            class="h-auto p-0"
            :disabled="isSubmitting"
            @click="switchMode('forgot')"
          >
            忘記密碼？
          </Button>
        </div>

        <p
          v-if="successMessage"
          role="status"
          class="text-sm text-emerald-600 dark:text-emerald-400"
        >
          {{ successMessage }}
        </p>
        <p v-if="errorMessage" role="alert" class="text-destructive text-sm">
          {{ errorMessage }}
        </p>

        <Button
          type="submit"
          class="w-full"
          :disabled="isSubmitting || (mode === 'register' && privacyPolicyAccepted !== true)"
        >
          {{ submitLabel }}
        </Button>

        <div v-if="mode !== 'forgot'" class="flex items-center justify-center gap-1 text-sm">
          <span class="text-muted-foreground">
            {{ mode === 'login' ? '還沒有帳號？' : '已經有帳號？' }}
          </span>
          <Button
            type="button"
            variant="link"
            class="h-auto p-0"
            :disabled="isSubmitting"
            @click="switchMode(mode === 'login' ? 'register' : 'login')"
          >
            {{ mode === 'login' ? '註冊' : '返回登入' }}
          </Button>
        </div>
        <div v-else class="flex justify-center">
          <Button
            type="button"
            variant="link"
            class="h-auto p-0"
            :disabled="isSubmitting"
            @click="switchMode('login')"
          >
            返回登入
          </Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { EyeIcon, EyeOffIcon } from '@lucide/vue'
import { toTypedSchema } from '@vee-validate/yup'
import axios from 'axios'
import { useForm } from 'vee-validate'
import * as yup from 'yup'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useUserStore } from '@/stores/user'
import { PRIVACY_POLICY_VERSION } from '@/constants/privacyPolicy'

type AuthMode = 'login' | 'register' | 'forgot'

interface AuthFormValues {
  identifier: string
  account: string
  email: string
  password: string
  rememberMe: boolean
  privacyPolicyAccepted: boolean
}

interface ApiErrorResponse {
  message: string
}

const emptyFormValues: AuthFormValues = {
  identifier: '',
  account: '',
  email: '',
  password: '',
  rememberMe: false,
  privacyPolicyAccepted: false,
}

const props = defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
}>()

const mode = ref<AuthMode>('login')
const showPassword = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

const dialogTitle = computed(() => {
  if (mode.value === 'forgot') {
    return '忘記密碼'
  }

  return mode.value === 'login' ? '登入' : '註冊'
})

const dialogDescription = computed(() => {
  if (mode.value === 'forgot') return '輸入註冊電子郵件，我們會提供密碼重設方式。'
  if (mode.value === 'register') return '建立 Movune 帳號，從收藏電影開始整理你的電影品味。'
  return '登入後即可管理收藏、Movie DNA 與探索電影同好。'
})

const submitLabel = computed(() => {
  if (mode.value === 'forgot') {
    return '寄送重設連結'
  }

  return mode.value === 'login' ? '登入' : '註冊'
})

const loginSchema = toTypedSchema(
  yup.object({
    identifier: yup.string().required('請輸入帳號或電子郵件'),
    account: yup.string().default(''),
    email: yup.string().default(''),
    password: yup.string().required('請輸入密碼'),
    rememberMe: yup.boolean().required(),
    privacyPolicyAccepted: yup.boolean().default(false),
  }),
)

const registerSchema = toTypedSchema(
  yup.object({
    identifier: yup.string().default(''),
    account: yup.string().required('請輸入帳號'),
    email: yup.string().required('請輸入電子郵件').email('電子郵件格式不正確'),
    password: yup.string().required('請輸入密碼').min(8, '密碼至少需要 8 個字元'),
    rememberMe: yup.boolean().default(false),
    privacyPolicyAccepted: yup
      .boolean()
      .oneOf([true], '請先閱讀並同意隱私權政策。')
      .required('請先閱讀並同意隱私權政策。'),
  }),
)

const forgotPasswordSchema = toTypedSchema(
  yup.object({
    identifier: yup.string().default(''),
    account: yup.string().default(''),
    email: yup.string().required('請輸入電子郵件').email('電子郵件格式不正確'),
    password: yup.string().default(''),
    rememberMe: yup.boolean().default(false),
    privacyPolicyAccepted: yup.boolean().default(false),
  }),
)

const validationSchema = computed(() => {
  if (mode.value === 'forgot') {
    return forgotPasswordSchema
  }

  return mode.value === 'login' ? loginSchema : registerSchema
})

const { defineField, errors, handleSubmit, isSubmitting, resetForm } = useForm<AuthFormValues>({
  validationSchema,
  initialValues: emptyFormValues,
})

const [account, accountAttrs] = defineField('account')
const [identifier, identifierAttrs] = defineField('identifier')
const [email, emailAttrs] = defineField('email')
const [password, passwordAttrs] = defineField('password')
const [rememberMe, rememberMeAttrs] = defineField('rememberMe')
const [privacyPolicyAccepted, privacyPolicyAcceptedAttrs] = defineField('privacyPolicyAccepted')
const privacyPolicyUrl = `${import.meta.env.BASE_URL}privacy-policy?v=${encodeURIComponent(PRIVACY_POLICY_VERSION)}`

const passwordDescribedBy = computed(() => {
  const descriptions: string[] = []

  if (mode.value === 'register') {
    descriptions.push('auth-password-description')
  }

  if (errors.value.password) {
    descriptions.push('auth-password-error')
  }

  return descriptions.join(' ') || undefined
})

const userStore = useUserStore()

function clearMessages() {
  errorMessage.value = ''
  successMessage.value = ''
}

function resetAuthForm() {
  resetForm({ values: { ...emptyFormValues } })
  showPassword.value = false
}

function resetDialogState() {
  mode.value = 'login'
  resetAuthForm()
  clearMessages()
}

function switchMode(newMode: AuthMode) {
  mode.value = newMode
  resetAuthForm()
  clearMessages()
}

function handleOpenChange(open: boolean) {
  if (!open) {
    resetDialogState()
  }

  emit('update:open', open)
}

const onSubmit = handleSubmit(
  async (values) => {
    clearMessages()
    const submittedMode = mode.value

    try {
      if (submittedMode === 'login') {
        await userStore.login(values.identifier, values.password, values.rememberMe)
        resetDialogState()
        emit('update:open', false)
        return
      }

      if (submittedMode === 'register') {
        if (values.privacyPolicyAccepted !== true) return
        await userStore.register(values.account, values.email, values.password, true)
        mode.value = 'login'
        resetAuthForm()
        clearMessages()
        successMessage.value = '註冊成功，請登入'
        return
      }

      const message = await userStore.forgotPassword(values.email)
      resetAuthForm()
      clearMessages()
      successMessage.value = message
    } catch (error) {
      if (submittedMode === 'login') {
        if (axios.isAxiosError<ApiErrorResponse>(error) && error.response?.status === 401) {
          errorMessage.value = '帳號、電子郵件或密碼不正確'
        } else {
          errorMessage.value = '登入失敗，請稍後再試'
        }
        return
      }

      if (
        submittedMode === 'register' &&
        axios.isAxiosError<ApiErrorResponse>(error) &&
        (error.response?.status === 400 || error.response?.status === 409)
      ) {
        errorMessage.value = error.response.data.message
      } else if (submittedMode === 'register') {
        errorMessage.value = '註冊失敗，請稍後再試'
      } else {
        errorMessage.value = '寄送失敗，請稍後再試'
      }
    }
  },
  () => clearMessages(),
)

watch(
  () => props.open,
  () => resetDialogState(),
  { immediate: true },
)
</script>

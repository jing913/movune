import { ref } from 'vue'

const loginDialogOpen = ref(false)
const passwordChangeSuccessOpen = ref(false)

export function useAuthDialogState() {
  function showPasswordChangeSuccess() {
    if (!passwordChangeSuccessOpen.value) passwordChangeSuccessOpen.value = true
  }

  function continueToLogin() {
    passwordChangeSuccessOpen.value = false
    loginDialogOpen.value = true
  }

  return {
    loginDialogOpen,
    passwordChangeSuccessOpen,
    showPasswordChangeSuccess,
    continueToLogin,
  }
}

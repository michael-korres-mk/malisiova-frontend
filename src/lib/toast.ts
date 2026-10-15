import { enqueueSnackbar } from 'notistack'
import i18n from './i18n'
import { apiErrorMessage } from './api'

export const successToast = (message: string) => enqueueSnackbar(message, { variant: 'success' })
export const errorToast = (message: string) => enqueueSnackbar(message, { variant: 'error' })

/** Shows the API's validation message (already in Greek) or a generic one. */
export const toastApiError = (error: unknown) =>
  errorToast(apiErrorMessage(error) || i18n.t('Something went wrong, please try again'))

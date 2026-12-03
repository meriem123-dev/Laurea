import { reactive, ref } from 'vue'
import * as api from '../api/notifications.api'
import type {
  NotificationPreferences,
  NotificationPreferencesPatch,
} from '../api/notifications.api'
import { getErrorMessage } from '../utils/apiError'

// même forme qu'avant : useNotifications et la carte des préférences n'ont pas à changer de lecture
export type Settings = NotificationPreferences

const defaults = (): Settings => ({
  emailNotifications: true, // doit rester aligné sur DEFAULT_PREFERENCE du back
  notifyTypes: { defense: true, project: true, jury: true, result: true, system: true },
})

function assign(target: Settings, value: Settings) {
  target.emailNotifications = value.emailNotifications
  Object.assign(target.notifyTypes, value.notifyTypes)
}

// État partagé : préférences de l'utilisateur connecté, enregistrées côté serveur
const settings = reactive<Settings>(defaults())
const loading = ref(false)
const error = ref<string | null>(null)
let loadedToken: string | null = null

// chargé une fois par compte (rechargé si un autre compte se connecte)
async function load() {
  const token = localStorage.getItem('token')
  if (!token || token === loadedToken) return
  loadedToken = token
  assign(settings, defaults())
  loading.value = true
  error.value = null
  try {
    assign(settings, await api.fetchNotificationPreferences())
  } catch (e) {
    loadedToken = null // on réessaiera au prochain affichage
    error.value = getErrorMessage(e, 'Impossible de charger vos préférences.')
  } finally {
    loading.value = false
  }
}

// mise à jour immédiate de l'écran, puis enregistrement ; retour arrière en cas d'erreur
async function update(patch: NotificationPreferencesPatch) {
  const previous: Settings = { ...settings, notifyTypes: { ...settings.notifyTypes } }
  const { emailNotifications, ...types } = patch
  if (emailNotifications !== undefined) settings.emailNotifications = emailNotifications
  Object.assign(settings.notifyTypes, types)
  error.value = null
  try {
    assign(settings, await api.updateNotificationPreferences(patch))
  } catch (e) {
    assign(settings, previous)
    error.value = getErrorMessage(e, 'Enregistrement impossible. Réessayez.')
  }
}

export function useSettings() {
  void load()
  return { settings, loading, error, update }
}
<script setup lang="ts">
import BaseCard from '../common/BaseCard.vue'
import BaseSwitch from '../forms/BaseSwitch.vue'
import { useSettings } from '../../composables/useSettings'
import type { NotificationType } from '../../types/notification'
import { NOTIFICATION_META } from '../../utils/notification'

type ConfigurableType = Exclude<NotificationType, 'system'>

// Les notifications « système » restent toujours actives.
// Les descriptions dépendent de l'espace (admin, enseignant…).
defineProps<{
  descriptions: Record<ConfigurableType, string>
}>()

const { settings, error, update } = useSettings()

const types: ConfigurableType[] = ['defense', 'project', 'jury', 'result']
</script>

<template>
  <BaseCard title="Notifications" subtitle="Choisissez ce que vous souhaitez recevoir">
    <div class="-mt-4 divide-y divide-border">
      <BaseSwitch
        id="setting-email"
        :modelValue="settings.emailNotifications"
        label="Recevoir aussi par e-mail"
        description="Copie par e-mail des notifications Projets et Résultats. Les convocations aux soutenances et les invitations au jury sont toujours envoyées par e-mail."
        @update:modelValue="update({ emailNotifications: $event })"
      />
      <BaseSwitch
        v-for="type in types"
        :id="`setting-notify-${type}`"
        :key="type"
        :modelValue="settings.notifyTypes[type]"
        :label="NOTIFICATION_META[type].label"
        :description="descriptions[type]"
        @update:modelValue="update({ [type]: $event })"
      />
    </div>

    <p
      v-if="error"
      role="alert"
      class="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
    >
      {{ error }}
    </p>
  </BaseCard>
</template>
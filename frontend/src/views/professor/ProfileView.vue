<script setup lang="ts">
import { computed } from "vue";
import BaseBadge from "../../components/common/BaseBadge.vue";
import BaseCard from "../../components/common/BaseCard.vue";
import InitialsAvatar from "../../components/common/InitialsAvatar.vue";
import PageHeader from "../../components/layout/PageHeader.vue";
import AppearanceCard from "../../components/settings/AppearanceCard.vue";
import NotificationPreferencesCard from "../../components/settings/NotificationPreferencesCard.vue";
import SecurityCard from "../../components/settings/SecurityCard.vue";
import { ROLE_LABELS } from "../../utils/roles";
import { fullName, initials } from "../../utils/student";
import { useAuthStore } from "../auth/store.js";
import { onMounted, ref } from "vue";

import {
  fetchMyProfile,
  type BusyMap,
  type TeacherMeDto,
} from "./api/profile.api";
import type { BadgeTone } from "../../types/ui.js";

const auth = useAuthStore();

const professor = ref<TeacherMeDto | null>(null);
const busy = ref<BusyMap>({});
const loading = ref(true);
const error = ref<string | null>(null);

onMounted(async () => {
  try {
    const [me] = await Promise.all([
      fetchMyProfile(),
    ]);
    professor.value = me;
  } catch (e: any) {
    error.value =
      e?.response?.data?.message ?? "Impossible de charger votre profil.";
  } finally {
    loading.value = false;
  }
});

const name = computed(() => {
  if (auth.user) return fullName(auth.user);
  return professor.value ? fullName(professor.value.user) : "";
});
const avatar = computed(() => {
  if (auth.user) return initials(auth.user);
  return professor.value ? initials(professor.value.user) : "";
});
const email = computed(
  () => auth.user?.email ?? professor.value?.user.email ?? "",
);

// compteurs : somme des deux relations de chaque côté
const juryCount = computed(() =>
  professor.value
    ? professor.value._count.presidedDefenses +
      professor.value._count.juryMemberships
    : 0,
);
const projectCount = computed(() =>
  professor.value
    ? professor.value._count.supervised + professor.value._count.coSupervised
    : 0,
);


const notifyDescriptions = {
  defense: "Planification et modification de vos soutenances.",
  project: "Nouveaux dépôts et changements de statut de vos projets.",
  jury: "Affectations à un jury.",
  result: "Évaluations à compléter et résultats publiés.",
};

const labelClass =
  "text-[0.6875rem] font-bold uppercase tracking-[0.14em] text-text-secondary";
</script>

<template>
  <div class="mx-auto flex w-full max-w-3xl flex-col gap-6">
    <p v-if="loading" class="text-sm text-text-secondary">Chargement…</p>
    <p v-else-if="error" class="text-sm text-red-600">{{ error }}</p>
    <PageHeader
      eyebrow="Espace enseignant"
      title="Mon profil"
      subtitle="Gérez votre compte, l’apparence et vos notifications."
    />

    <BaseCard
      v-if="name"
      title="Profil"
      subtitle="Informations de votre compte"
    >
      <div class="flex items-center gap-4">
        <InitialsAvatar :initials="avatar" size="lg" />
        <div class="min-w-0">
          <p class="truncate font-display text-xl text-ink">{{ name }}</p>
          <p class="truncate text-sm text-text-secondary">{{ email }}</p>
        </div>
      </div>

      <dl
        class="mt-5 grid grid-cols-1 gap-5 border-t border-border pt-5 sm:grid-cols-2"
      >
        <div class="min-w-0">
          <dt :class="labelClass">Rôle</dt>
          <dd class="mt-1 text-sm text-ink">{{ ROLE_LABELS.TEACHER }}</dd>
        </div>
        <div class="min-w-0">
          <dt :class="labelClass">Adresse e-mail</dt>
          <dd class="mt-1 break-words text-sm text-ink">{{ email }}</dd>
        </div>

        <template v-if="professor">
          <div class="min-w-0">
            <dt :class="labelClass">Spécialité</dt>
            <dd class="mt-1 text-sm text-ink">{{ professor.specialty }}</dd>
          </div>
          <div class="min-w-0">
            <dt :class="labelClass">Jurys</dt>
            <dd class="mt-1 text-sm tabular-nums text-ink">{{ juryCount }}</dd>
          </div>
          <div class="min-w-0">
            <dt :class="labelClass">Projets encadrés</dt>
            <dd class="mt-1 text-sm tabular-nums text-ink">
              {{ projectCount }}
            </dd>
          </div>
        </template>
      </dl>
    </BaseCard>

    <AppearanceCard />
    <NotificationPreferencesCard :descriptions="notifyDescriptions" />
    <SecurityCard :email="email" />
  </div>
</template>

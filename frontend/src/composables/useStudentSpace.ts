import { computed, ref } from 'vue'
import {
  fetchMyProject,
  updateProjectDescription,
  type StudentSpaceDto,
} from '../views/student/api/space.api'

// État partagé au niveau du module, rempli depuis le backend
const data = ref<StudentSpaceDto | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)

async function load() {
  loading.value = true
  error.value = null
  try {
    data.value = await fetchMyProject()
  } catch (e: any) {
    error.value = e?.response?.data?.message ?? 'Impossible de charger votre projet.'
  } finally {
    loading.value = false
  }
}

// Plus de studentId en paramètre : le backend sait qui est connecté grâce au token
export function useStudentSpace() {
  const student = computed(() => data.value?.student)
  const project = computed(() => data.value?.project)
  const team = computed(() => data.value?.team ?? [])
  const supervisor = computed(() => data.value?.supervisor)
  const defense = computed(() => data.value?.defense ?? null)
  const description = computed(() => data.value?.project.description ?? '')

  async function setDescription(text: string) {
    if (!data.value) return
    const updated = await updateProjectDescription(data.value.project.id, text)
    data.value = {
      ...data.value,
      project: { ...data.value.project, description: updated.description },
    }
  }

  return {
    student, project, team, supervisor, defense,
    description, setDescription,
    loading, error, load,
  }
}
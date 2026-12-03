import { computed, ref } from 'vue'
import { http } from '../api/http'
import type { Professor } from '../types/professor'
import type { Project } from '../types/project'
import type { DefenseResult, PublicationState } from '../types/result'
import type { Student } from '../types/student'
import { finalGrade, publicationState } from '../utils/result'
import { useDefensesData } from './useDefensesData'

// État partagé au niveau du module, rempli depuis le backend
const results = ref<DefenseResult[]>([])
const loading = ref(false)
const error = ref<string | null>(null)

// Une ligne par étudiant (une soutenance de binôme donne deux lignes)
export interface ResultView {
  defenseId: number
  result: DefenseResult
  student: Student | undefined
  project: Project | undefined
  state: PublicationState
  finalGrade: number | null
  graders: { professor: Professor | undefined; value: number }[]
}

// On réutilise les listes déjà chargées par useDefensesData
const { students, projects, professors } = useDefensesData()

function toView(result: DefenseResult): ResultView {
  return {
    defenseId: result.id ?? result.id,
    result,
    student: students.value.find((s) => s.id === result.studentId),
    project: projects.value.find((p) => p.studentIds.includes(result.studentId)),
    state: publicationState(result),
    finalGrade: finalGrade(result),
    graders: result.grades.map((grade) => ({
      professor: professors.value.find((p) => p.id === grade.professorId),
      value: grade.value,
    })),
  }
}

async function fetchResults() {
  loading.value = true
  error.value = null
  try {
    const { data } = await http.get<DefenseResult[]>('/results')
    results.value = data
  } catch (e: any) {
    error.value = e?.response?.data?.message ?? e?.message ?? 'Erreur inconnue'
  } finally {
    loading.value = false
  }
}

export function useResultsData() {
  const views = computed(() => results.value.map(toView))

  async function publish(id: number) {
    const { data: updated } = await http.patch<DefenseResult>(`/results/${id}`, {
      published: true,
    })
    results.value = results.value.map((r) => (r.id === id ? updated : r))
  }

  return { views, loading, error, fetchResults, publish }
}
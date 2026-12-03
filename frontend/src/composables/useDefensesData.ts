import { computed, ref } from 'vue'
import { http } from '../api/http'
import type { Defense } from '../types/defense'
import type { Professor } from '../types/professor'
import type { Project } from '../types/project'
import type { Room } from '../types/room'
import type { Student } from '../types/student'
import { teamMembers } from '../utils/project'
import { fullName } from '../utils/student'

const defenses = ref<Defense[]>([])
const projects = ref<Project[]>([])
const professors = ref<Professor[]>([])
const students = ref<Student[]>([])
const rooms = ref<Room[]>([])
const loading = ref(false)
const error = ref<string | null>(null)

export interface DefenseView {
  defense: Defense
  project: Project | undefined
  students: Student[]
  studentNames: string
  room: Room | undefined
  president: Professor | undefined
  members: Professor[]
}

function toView(defense: Defense): DefenseView {
  const project = projects.value.find((p) => p.id === defense.projectId)
  const team = project ? teamMembers(project, students.value) : []

  return {
    defense,
    project,
    students: team,
    studentNames: team.map((s) => fullName(s)).join(', '),
    room: rooms.value.find((r) => r.id === defense.roomId),
    president: professors.value.find((p) => p.id === defense.presidentId),
    members: defense.memberIds
      .map((id) => professors.value.find((p) => p.id === id))
      .filter((p): p is Professor => p !== undefined),
  }
}

async function fetchAll() {
  loading.value = true
  error.value = null
  try {
    const [d, p, pr, s, r] = await Promise.all([
      http.get<Defense[]>('/defenses'),
      http.get<Project[]>('/projects'),
      http.get<Professor[]>('/professors'),
      http.get<Student[]>('/students'),
      http.get<Room[]>('/rooms'),
    ])
    defenses.value = d.data
    projects.value = p.data
    professors.value = pr.data
    students.value = s.data
    rooms.value = r.data
  } catch (e: any) {
    error.value = e?.response?.data?.message ?? e?.message ?? 'Erreur inconnue'
  } finally {
    loading.value = false
  }
}

export function useDefensesData() {
  const views = computed(() =>
    [...defenses.value]
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
      .map(toView),
  )

  async function addDefense(data: Omit<Defense, 'id'>): Promise<Defense> {
    const { data: created } = await http.post<Defense>('/defenses', data)
    defenses.value = [...defenses.value, created]
    return created
  }

  async function updateDefense(id: number, data: Partial<Omit<Defense, 'id'>>) {
    const { data: updated } = await http.patch<Defense>(`/defenses/${id}`, data)
    defenses.value = defenses.value.map((d) => (d.id === id ? updated : d))
  }

  async function removeDefense(id: number) {
    await http.delete(`/defenses/${id}`)
    defenses.value = defenses.value.filter((d) => d.id !== id)
  }

  return {
    defenses, views, projects, professors, students, rooms,
    loading, error, fetchAll, toView,
    addDefense, updateDefense, removeDefense,
  }
}
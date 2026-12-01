import { http } from "../../../api/http";

export interface TeacherMeDto {
  id: string;
  userId: string;
  title: string | null;
  specialty: string;
  user: { id: string; email: string; firstName: string; lastName: string };
  _count: {
    supervised: number;
    coSupervised: number;
    presidedDefenses: number;
    juryMemberships: number;
  };
}

// teacherId -> soutenance en cours (seuls les profs occupés sont dans l'objet)
export type BusyMap = Record<string, { defenseId: number; until: string }>;

export async function fetchMyProfile(): Promise<TeacherMeDto> {
  const { data } = await http.get<TeacherMeDto>("api/teachers/me");
  return data;
}
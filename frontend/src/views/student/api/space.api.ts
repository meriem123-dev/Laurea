import { http } from "../../../api/http";

export interface StudentSpaceDto {
  student: { id: string; firstName: string; lastName: string; email: string };
  project: {
    id: string;
    title: string;
    domain: string;
    status: string;
    description: string | null;
    validatedOn: string; // date ISO : validation du sujet
    reportDeadline: string; // date ISO : dépôt du rapport final
  };
  team: { id: string; firstName: string; lastName: string }[];
  supervisor: {
    id: string;
    title: string | null;
    firstName: string;
    lastName: string;
  };
  defense: {
    id: number;
    date: string;
    time: string;
    duration: number;
    room: { id: string; name: string; block: string; pole: string };
    president: {
      id: string;
      title: string | null;
      firstName: string;
      lastName: string;
    };
    members: {
      id: string;
      title: string | null;
      firstName: string;
      lastName: string;
    }[];
  } | null;
}

export async function fetchMyProject(): Promise<StudentSpaceDto> {
  const { data } = await http.get<StudentSpaceDto>("api/students/me/project");
  return data;
}

export async function updateProjectDescription(
  projectId: string,
  description: string,
) {
  const { data } = await http.patch<{ description: string | null }>(
    `api/projects/${projectId}/description`,
    { description },
  );
  return data;
}

import { ProjectWorkspace } from "@/components/dashboard/project-workspace";

export const metadata = {
  title: "Project Workspace | FreelanceTime Pro",
};

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return <ProjectWorkspace projectId={id} />;
}

import { createFileRoute } from "@tanstack/react-router";
import { Students } from "@/components/admin/Students";

export const Route = createFileRoute("/admin/alunos")({
  component: () => <Students title="Alunos" description="Todos os compradores e a situação de acesso de cada um." />,
});

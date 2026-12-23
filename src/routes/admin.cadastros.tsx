import { createFileRoute } from "@tanstack/react-router";
import { Students } from "@/components/admin/Students";

export const Route = createFileRoute("/admin/cadastros")({
  component: () => (
    <Students title="Cadastros" description="Pessoas que se cadastraram e ainda não concluíram o pagamento." fixedFilter="pending" />
  ),
});

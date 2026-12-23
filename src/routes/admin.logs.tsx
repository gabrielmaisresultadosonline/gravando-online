import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Empty, Loading, PageHeader, Pager, Panel } from "@/components/admin/kit";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getLogs } from "@/lib/admin.functions";
import { formatDate } from "@/lib/types";

export const Route = createFileRoute("/admin/logs")({ component: Logs });

type LogType = "audit" | "webhooks" | "logins";

function Logs() {
  const fetchLogs = useServerFn(getLogs);
  const [type, setType] = useState<LogType>("audit");
  const [page, setPage] = useState(1);
  const { data } = useQuery({ queryKey: ["admin-logs", type, page], queryFn: () => fetchLogs({ data: { type, page } }), refetchInterval: 15_000 });
  return (
    <>
      <PageHeader title="Logs do sistema" description="Ações administrativas, notificações de pagamento recebidas e tentativas de login." />
      <Tabs value={type} onValueChange={(v) => { setType(v as LogType); setPage(1); }}>
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="audit">Auditoria</TabsTrigger>
          <TabsTrigger value="webhooks">Notificações de pagamento</TabsTrigger>
          <TabsTrigger value="logins">Logins</TabsTrigger>
        </TabsList>
      </Tabs>
      <div className="mt-4">
        {!data ? (
          <Loading />
        ) : data.rows.length === 0 ? (
          <Empty>Nenhum registro.</Empty>
        ) : (
          <Panel>
            <ul className="divide-y divide-border text-sm">
              {data.rows.map((r) => (
                <li key={r.id} className="py-2.5">
                  <p className="font-semibold">
                    {r.title} <span className="font-normal text-muted-foreground">· {formatDate(r.ts)}</span>
                  </p>
                  <p className="break-words text-muted-foreground">{r.detail}</p>
                </li>
              ))}
            </ul>
            <Pager page={page} total={data.total} pageSize={data.pageSize} onPage={setPage} />
          </Panel>
        )}
      </div>
    </>
  );
}

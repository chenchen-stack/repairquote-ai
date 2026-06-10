import { useEffect, useState } from "react";
import { Table, Tag, Typography, message } from "antd";
import { api } from "../api";

interface AuditLog {
  id: string;
  actor: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  after_json: string | null;
  created_at: string;
}

const ACTOR_COLORS: Record<string, string> = {
  user: "blue", system: "default", admin: "purple", ai: "green",
};

export function AuditPage() {
  const [rows, setRows] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        setRows(await api<AuditLog[]>("/audit-logs"));
      } catch (e) {
        message.error((e as Error).message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <>
      <Typography.Title level={4}>Audit Logs</Typography.Title>
      <Typography.Paragraph type="secondary">
        Append-only trail of state transitions, AI actions, consent changes and blocked
        outreach attempts. Retained (anonymized) after account deletion.
      </Typography.Paragraph>
      <Table
        rowKey="id"
        loading={loading}
        dataSource={rows}
        expandable={{
          expandedRowRender: (r) => <pre style={{ margin: 0 }}>{r.after_json ?? "(no payload)"}</pre>,
        }}
        columns={[
          { title: "Time", dataIndex: "created_at", render: (v: string) => new Date(v).toLocaleString(), width: 180 },
          { title: "Actor", dataIndex: "actor", render: (v: string) => <Tag color={ACTOR_COLORS[v]}>{v}</Tag> },
          { title: "Action", dataIndex: "action" },
          { title: "Entity", render: (_, r) => `${r.entity_type}${r.entity_id ? ` (${r.entity_id.slice(0, 8)}…)` : ""}` },
        ]}
      />
    </>
  );
}

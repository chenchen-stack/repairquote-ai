import { useEffect, useState } from "react";
import { Table, Tag, Typography, message } from "antd";
import { api } from "../api";

interface Outreach {
  id: string;
  repair_request_id: string;
  channel: string;
  status: string;
  message_body: string;
  raw_reply: string | null;
  parsed_quote_amount: number | null;
  confidence_score: number | null;
  vendor?: { name: string };
}

const STATUS_COLORS: Record<string, string> = {
  draft: "default", manually_sent: "blue", live_sent: "purple",
  replied: "green", blocked: "red",
};

export function OutreachPage() {
  const [rows, setRows] = useState<Outreach[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const requests = await api<Array<{ id: string }>>("/repair-requests");
        const all = await Promise.all(
          requests.map((r) => api<Outreach[]>(`/repair-requests/${r.id}/outreach`))
        );
        setRows(all.flat());
      } catch (e) {
        message.error((e as Error).message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <>
      <Typography.Title level={4}>Outreach Drafts & Replies</Typography.Title>
      <Typography.Paragraph type="secondary">
        Review drafts before users send them. Live sending is gated by OUTREACH_MODE,
        ENABLE_LIVE_OUTREACH and vendor opt-in; blocked attempts appear in Audit Logs.
      </Typography.Paragraph>
      <Table
        rowKey="id"
        loading={loading}
        dataSource={rows}
        expandable={{
          expandedRowRender: (r) => (
            <div style={{ whiteSpace: "pre-wrap" }}>
              <b>Draft:</b> {r.message_body}
              {r.raw_reply && (<><br /><b>Reply:</b> {r.raw_reply}</>)}
            </div>
          ),
        }}
        columns={[
          { title: "Vendor", render: (_, r) => r.vendor?.name ?? r.repair_request_id },
          { title: "Channel", dataIndex: "channel", render: (v: string) => <Tag>{v}</Tag> },
          { title: "Status", dataIndex: "status", render: (v: string) => <Tag color={STATUS_COLORS[v]}>{v}</Tag> },
          { title: "Parsed quote", dataIndex: "parsed_quote_amount", render: (v: number | null) => (v != null ? `$${v}` : "—") },
          {
            title: "Confidence", dataIndex: "confidence_score",
            render: (v: number | null) =>
              v == null ? "—" : <Tag color={v >= 0.6 ? "green" : "orange"}>{v < 0.6 ? `needs review (${v})` : v}</Tag>,
          },
        ]}
      />
    </>
  );
}

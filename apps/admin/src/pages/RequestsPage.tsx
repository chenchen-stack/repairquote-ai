import { useEffect, useState } from "react";
import { Table, Tag, Drawer, Descriptions, Form, Input, Button, message, Typography } from "antd";
import { api } from "../api";

interface RepairRequest {
  id: string;
  repair_category: string;
  problem_description: string;
  urgency: string;
  status: string;
  ai_issue_summary: string | null;
  ai_suggested_vendor_type: string | null;
  ai_risk_flags: string[];
  created_at: string;
  property?: { city: string; state: string };
}

const STATUS_COLORS: Record<string, string> = {
  submitted: "default", structured: "blue", vendors_found: "cyan",
  outreach_drafted: "geekblue", outreach_in_progress: "purple",
  replies_received: "orange", quotes_ranked: "gold",
  vendor_selected: "green", closed: "default", cancelled: "red",
};

export function RequestsPage() {
  const [rows, setRows] = useState<RepairRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<RepairRequest | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      setRows(await api<RepairRequest[]>("/repair-requests"));
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  /** Manual correction of the AI structure output. */
  const saveCorrection = async (values: { ai_issue_summary: string; ai_suggested_vendor_type: string }) => {
    if (!selected) return;
    try {
      await api(`/repair-requests/${selected.id}`, { method: "PATCH", body: values });
      message.success("AI fields corrected");
      setSelected(null);
      load();
    } catch (e) {
      message.error((e as Error).message);
    }
  };

  return (
    <>
      <Typography.Title level={4}>Repair Requests</Typography.Title>
      <Table
        rowKey="id"
        loading={loading}
        dataSource={rows}
        onRow={(r) => ({ onClick: () => setSelected(r), style: { cursor: "pointer" } })}
        columns={[
          { title: "Category", dataIndex: "repair_category" },
          { title: "Summary", dataIndex: "ai_issue_summary", ellipsis: true,
            render: (v: string | null, r) => v ?? r.problem_description },
          { title: "Urgency", dataIndex: "urgency",
            render: (v: string) => <Tag color={v === "emergency" ? "red" : v === "high" ? "orange" : "default"}>{v}</Tag> },
          { title: "Status", dataIndex: "status",
            render: (v: string) => <Tag color={STATUS_COLORS[v]}>{v}</Tag> },
          { title: "Location", render: (_, r) => r.property ? `${r.property.city}, ${r.property.state}` : "—" },
          { title: "Created", dataIndex: "created_at", render: (v: string) => new Date(v).toLocaleString() },
        ]}
      />
      <Drawer open={!!selected} onClose={() => setSelected(null)} width={560} title="Request detail / AI correction">
        {selected && (
          <>
            <Descriptions column={1} size="small" bordered>
              <Descriptions.Item label="ID">{selected.id}</Descriptions.Item>
              <Descriptions.Item label="Description">{selected.problem_description}</Descriptions.Item>
              <Descriptions.Item label="Risk flags">
                {selected.ai_risk_flags.length > 0
                  ? selected.ai_risk_flags.map((f, i) => <Tag color="orange" key={i}>{f}</Tag>)
                  : "None"}
              </Descriptions.Item>
            </Descriptions>
            <Typography.Title level={5} style={{ marginTop: 16 }}>Correct AI output</Typography.Title>
            <Form
              layout="vertical"
              initialValues={{
                ai_issue_summary: selected.ai_issue_summary ?? "",
                ai_suggested_vendor_type: selected.ai_suggested_vendor_type ?? "",
              }}
              onFinish={saveCorrection}
            >
              <Form.Item name="ai_issue_summary" label="Issue summary">
                <Input.TextArea rows={3} />
              </Form.Item>
              <Form.Item name="ai_suggested_vendor_type" label="Suggested vendor type">
                <Input />
              </Form.Item>
              <Button type="primary" htmlType="submit">Save correction</Button>
            </Form>
          </>
        )}
      </Drawer>
    </>
  );
}

import { useEffect, useState } from "react";
import { Table, Tag, Select, Button, Modal, Input, message, Typography, Space } from "antd";
import { api } from "../api";

interface Vendor {
  id: string;
  name: string;
  category: string;
  city: string | null;
  state: string | null;
  phone: string | null;
  email: string | null;
  rating: number | null;
  review_count: number | null;
  source: string;
  consent_status: string;
}

const CONSENT_COLORS: Record<string, string> = {
  unknown: "default", opted_in: "green", opted_out: "red",
};

const CSV_TEMPLATE = `name,category,phone,email,city,state,zip,rating,review_count,consent_status
Acme Plumbing,plumbing,+15125559999,info@acme.example.com,Austin,TX,78704,4.5,120,opted_in`;

export function VendorsPage() {
  const [rows, setRows] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [csv, setCsv] = useState(CSV_TEMPLATE);

  const load = async () => {
    setLoading(true);
    try {
      setRows(await api<Vendor[]>("/vendors"));
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const updateConsent = async (id: string, consent_status: string) => {
    try {
      await api(`/vendors/${id}/consent-status`, { method: "PATCH", body: { consent_status } });
      message.success("Consent status updated (audit-logged)");
      load();
    } catch (e) {
      message.error((e as Error).message);
    }
  };

  const importCsv = async () => {
    try {
      const res = await api<{ imported: number; skipped: number }>("/vendors/import-csv", {
        method: "POST", body: { csv },
      });
      message.success(`Imported ${res.imported}, skipped ${res.skipped} (duplicates/invalid)`);
      setImportOpen(false);
      load();
    } catch (e) {
      message.error((e as Error).message);
    }
  };

  return (
    <>
      <Space style={{ marginBottom: 16, justifyContent: "space-between", width: "100%" }}>
        <Typography.Title level={4} style={{ margin: 0 }}>Vendors</Typography.Title>
        <Button type="primary" onClick={() => setImportOpen(true)}>Import CSV</Button>
      </Space>
      <Table
        rowKey="id"
        loading={loading}
        dataSource={rows}
        columns={[
          { title: "Name", dataIndex: "name" },
          { title: "Category", dataIndex: "category", render: (v: string) => <Tag>{v}</Tag> },
          { title: "Location", render: (_, r) => (r.city ? `${r.city}, ${r.state}` : "—") },
          { title: "Phone", dataIndex: "phone", render: (v: string | null) => v ?? "—" },
          { title: "Rating", render: (_, r) => (r.rating != null ? `${r.rating} (${r.review_count})` : "—") },
          { title: "Source", dataIndex: "source", render: (v: string) => <Tag color="blue">{v}</Tag> },
          {
            title: "Consent",
            dataIndex: "consent_status",
            render: (v: string, r) => (
              <Select
                size="small"
                value={v}
                style={{ width: 120 }}
                onChange={(nv) => updateConsent(r.id, nv)}
                options={["unknown", "opted_in", "opted_out"].map((s) => ({
                  value: s,
                  label: <Tag color={CONSENT_COLORS[s]}>{s}</Tag>,
                }))}
              />
            ),
          },
        ]}
      />
      <Modal
        open={importOpen}
        title="Import vendors from CSV"
        onOk={importCsv}
        onCancel={() => setImportOpen(false)}
        width={680}
      >
        <Typography.Paragraph type="secondary">
          Header row required. Columns: name, category, phone, email, website, address, city,
          state, zip, rating, review_count, consent_status. Duplicates (same name + phone/city) are skipped.
        </Typography.Paragraph>
        <Input.TextArea rows={10} value={csv} onChange={(e) => setCsv(e.target.value)} />
      </Modal>
    </>
  );
}

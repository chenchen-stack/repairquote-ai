/**
 * RepairQuote AI — Admin / Operator console.
 * Internal web tool only. NOT part of the App Store submission.
 * Auth: operators log in with a normal account (demo account works locally).
 */
import { useEffect, useState } from "react";
import {
  Layout, Menu, Card, Form, Input, Button, message, Typography, Tag, Space,
} from "antd";
import { api, getToken, setToken } from "./api";
import { RequestsPage } from "./pages/RequestsPage";
import { VendorsPage } from "./pages/VendorsPage";
import { OutreachPage } from "./pages/OutreachPage";
import { AuditPage } from "./pages/AuditPage";

const { Header, Content, Sider } = Layout;

function LoginForm({ onLogin }: { onLogin: () => void }) {
  const [loading, setLoading] = useState(false);
  const submit = async (values: { email: string; password: string }) => {
    setLoading(true);
    try {
      const res = await api<{ token: string }>("/auth/login", { method: "POST", body: values });
      setToken(res.token);
      onLogin();
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  };
  return (
    <div style={{ display: "flex", justifyContent: "center", paddingTop: 120 }}>
      <Card title="RepairQuote AI — Admin Console" style={{ width: 380 }}>
        <Form layout="vertical" onFinish={submit} initialValues={{ email: "demo@repairquote.app" }}>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: "email" }]}>
            <Input placeholder="demo@repairquote.app" />
          </Form.Item>
          <Form.Item name="password" label="Password" rules={[{ required: true }]}>
            <Input.Password placeholder="Demo1234!" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={loading} block>
            Sign in
          </Button>
          <Typography.Paragraph type="secondary" style={{ marginTop: 12, fontSize: 12 }}>
            Local demo: demo@repairquote.app / Demo1234! (run the seed script first)
          </Typography.Paragraph>
        </Form>
      </Card>
    </div>
  );
}

export default function App() {
  const [authed, setAuthed] = useState(Boolean(getToken()));
  const [page, setPage] = useState("requests");
  const [health, setHealth] = useState<{ outreach_mode?: string; mode?: string }>({});

  useEffect(() => {
    api<{ outreach_mode: string; mode: string }>("/health").then(setHealth).catch(() => {});
  }, []);

  if (!authed) return <LoginForm onLogin={() => setAuthed(true)} />;

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Header style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Typography.Text style={{ color: "white", fontSize: 18, fontWeight: 600 }}>
          RepairQuote AI — Operator Console
        </Typography.Text>
        <Space>
          <Tag color="blue">vendor provider: {health.mode ?? "?"}</Tag>
          <Tag color={health.outreach_mode === "live" ? "red" : "green"}>
            outreach: {health.outreach_mode ?? "?"}
          </Tag>
          <Button size="small" onClick={() => { setToken(null); setAuthed(false); }}>
            Sign out
          </Button>
        </Space>
      </Header>
      <Layout>
        <Sider width={200} theme="light">
          <Menu
            mode="inline"
            selectedKeys={[page]}
            onClick={(e) => setPage(e.key)}
            items={[
              { key: "requests", label: "Repair Requests" },
              { key: "vendors", label: "Vendors" },
              { key: "outreach", label: "Outreach" },
              { key: "audit", label: "Audit Logs" },
            ]}
          />
        </Sider>
        <Content style={{ padding: 24, background: "#F8FAFC" }}>
          {page === "requests" && <RequestsPage />}
          {page === "vendors" && <VendorsPage />}
          {page === "outreach" && <OutreachPage />}
          {page === "audit" && <AuditPage />}
        </Content>
      </Layout>
    </Layout>
  );
}

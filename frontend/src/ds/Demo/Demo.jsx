import { useState } from 'react';
import {
  Button, Card, Input, Field, Select, Textarea, StatCard, Skeleton, Modal,
  ToastProvider, useToast, Pagination, ErrorBoundary, ChartContainer, AppShell,
  Badge, Alert, EmptyState, SegmentedControl,
} from '..';
import './Demo.css';

const TONES = ['neutral', 'brand', 'success', 'danger', 'warning', 'info'];

function Section({ title, subtitle, children }) {
  return (
    <section className="demo-section">
      <div className="demo-section__head">
        <h2 className="demo-section__title">{title}</h2>
        {subtitle && <p className="demo-section__sub">{subtitle}</p>}
      </div>
      <div className="demo-section__body">{children}</div>
    </section>
  );
}

const Row = ({ children }) => <div className="demo-row">{children}</div>;

/* a component that throws, for the ErrorBoundary demo */
function Boom({ crash }) {
  if (crash) throw new Error('Demo crash: something broke in render.');
  return <p className="demo-muted">Component is healthy. Trigger a crash to see the boundary.</p>;
}

function FakeBars() {
  const bars = [40, 65, 30, 80, 55, 70, 45];
  return (
    <div className="demo-bars">
      {bars.map((h, i) => <span key={i} style={{ height: `${h}%` }} />)}
    </div>
  );
}

function DemoInner() {
  const toast = useToast();
  const [modalSize, setModalSize] = useState(null);
  const [page, setPage] = useState(3);
  const [crash, setCrash] = useState(false);
  const [seg, setSeg] = useState('expense');

  return (
    <>
      {/* Buttons */}
      <Section title="Button" subtitle="variant × size × state">
        <Row>
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
        </Row>
        <Row>
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
        </Row>
        <Row>
          <Button loading>Loading</Button>
          <Button disabled>Disabled</Button>
          <Button variant="secondary" disabled>Disabled</Button>
          <Button as="a" href="#demo" variant="ghost">As link</Button>
          <Button leftIcon={<span>↑</span>}>With icon</Button>
        </Row>
        <Row><Button fullWidth>Full width</Button></Row>
      </Section>

      {/* Inputs */}
      <Section title="Input / Field / Select / Textarea" subtitle="label · hint · error · optional · icon · sizes">
        <div className="demo-grid demo-grid--2">
          <Input label="Email" placeholder="you@example.com" hint="We never share it." />
          <Input label="Amount" optional placeholder="0.00" leadingIcon={<span>£</span>} />
          <Input label="Username" defaultValue="taken_name" error="That username is taken." />
          <Input label="Disabled" placeholder="Can't edit" disabled />
          <Select label="Currency" defaultValue="GBP">
            <option>GBP</option><option>USD</option><option>EUR</option>
          </Select>
          <Input label="Small" size="sm" placeholder="sm" />
        </div>
        <Textarea label="Notes" optional rows={3} placeholder="Longer free text…" />
      </Section>

      {/* Cards */}
      <Section title="Card" subtitle="padding · interactive · header/title/hint">
        <div className="demo-grid demo-grid--3">
          <Card padding="sm"><Card.Title>Small pad</Card.Title><p className="demo-muted">padding="sm"</p></Card>
          <Card padding="md">
            <Card.Header><Card.Title>With header</Card.Title><Card.Hint>hint</Card.Hint></Card.Header>
            <p className="demo-muted">padding="md" (default)</p>
          </Card>
          <Card padding="lg" interactive><Card.Title>Interactive</Card.Title><p className="demo-muted">hover me</p></Card>
        </div>
      </Section>

      {/* StatCards */}
      <Section title="StatCard" subtitle="tone · loading">
        <div className="demo-grid demo-grid--4">
          <StatCard label="Income" value="£4,250" tone="positive" sub="+12% vs last month" />
          <StatCard label="Expenses" value="£3,180" tone="negative" sub="-4% vs last month" />
          <StatCard label="Balance" value="£1,070" tone="neutral" />
          <StatCard label="Loading" loading />
        </div>
      </Section>

      {/* Skeleton */}
      <Section title="Skeleton" subtitle="width · height · circle · count">
        <Row>
          <Skeleton width={160} height={14} />
          <Skeleton circle height={40} />
        </Row>
        <div style={{ maxWidth: 320 }}><Skeleton count={3} height={12} /></div>
      </Section>

      {/* Badge */}
      <Section title="Badge" subtitle="tone × soft/solid · dot">
        <Row>{TONES.map((t) => <Badge key={t} tone={t}>{t}</Badge>)}</Row>
        <Row>{TONES.map((t) => <Badge key={t} tone={t} variant="solid">{t}</Badge>)}</Row>
        <Row><Badge tone="success" dot>live</Badge><Badge tone="warning" dot>paused</Badge></Row>
      </Section>

      {/* SegmentedControl */}
      <Section title="SegmentedControl" subtitle="controlled">
        <div style={{ maxWidth: 280 }}>
          <SegmentedControl
            value={seg}
            onChange={setSeg}
            options={[{ label: 'Expense', value: 'expense' }, { label: 'Income', value: 'income' }]}
          />
        </div>
        <div style={{ maxWidth: 360, marginTop: 10 }}>
          <SegmentedControl
            size="sm"
            value="week"
            onChange={() => {}}
            options={[
              { label: 'Day', value: 'day' },
              { label: 'Week', value: 'week' },
              { label: 'Month', value: 'month', disabled: true },
            ]}
          />
        </div>
      </Section>

      {/* Alert */}
      <Section title="Alert" subtitle="tone · title · icon · dismissible · action">
        <div className="demo-stack">
          <Alert tone="info" icon="i" title="Heads up">This is an informational banner.</Alert>
          <Alert tone="success" icon="✓">Saved successfully.</Alert>
          <Alert tone="warning" icon="!" title="Over budget" action={<Button size="sm" variant="secondary">Review</Button>}>
            Groceries exceeded its limit by £42.
          </Alert>
          <Alert tone="danger" icon="✕" dismissible onDismiss={() => toast.info('Dismissed')}>
            Could not reach the server.
          </Alert>
        </div>
      </Section>

      {/* Toast */}
      <Section title="Toast" subtitle="useToast() · 4 variants · auto-dismiss">
        <Row>
          <Button variant="secondary" onClick={() => toast.success('Transaction saved')}>success</Button>
          <Button variant="secondary" onClick={() => toast.error('Something failed')}>error</Button>
          <Button variant="secondary" onClick={() => toast.warning('Approaching limit')}>warning</Button>
          <Button variant="secondary" onClick={() => toast.info('Synced', { duration: 8000 })}>info (8s)</Button>
        </Row>
      </Section>

      {/* Modal */}
      <Section title="Modal" subtitle="size · overlay/ESC close · footer">
        <Row>
          {['sm', 'md', 'lg'].map((s) => (
            <Button key={s} variant="secondary" onClick={() => setModalSize(s)}>Open {s}</Button>
          ))}
        </Row>
        <Modal
          open={!!modalSize}
          size={modalSize || 'md'}
          title="Review transaction"
          onClose={() => setModalSize(null)}
          footer={<>
            <Button variant="secondary" onClick={() => setModalSize(null)}>Cancel</Button>
            <Button fullWidth onClick={() => { setModalSize(null); toast.success('Confirmed'); }}>Confirm</Button>
          </>}
        >
          <div className="demo-stack">
            <Input label="Merchant" defaultValue="Tesco" />
            <Input label="Amount" defaultValue="42.50" leadingIcon={<span>£</span>} />
            <p className="demo-muted">Press ESC or click the overlay to close.</p>
          </div>
        </Modal>
      </Section>

      {/* Pagination */}
      <Section title="Pagination" subtitle="windowed · count line">
        <Card padding="md">
          <p className="demo-muted" style={{ marginBottom: 10 }}>Showing page {page} of 12</p>
          <Pagination page={page} pageCount={12} total={142} itemLabel="transaction" onPageChange={setPage} />
        </Card>
      </Section>

      {/* ChartContainer */}
      <Section title="ChartContainer" subtitle="title · actions · loading · empty · content">
        <div className="demo-grid demo-grid--3">
          <ChartContainer title="Spending" actions={<Badge tone="brand">live</Badge>} height={140}><FakeBars /></ChartContainer>
          <ChartContainer title="Loading" loading height={140} />
          <ChartContainer title="Empty" height={140} empty="No data for this period" />
        </div>
      </Section>

      {/* EmptyState */}
      <Section title="EmptyState" subtitle="icon · title · description · action · error tone">
        <div className="demo-grid demo-grid--2">
          <Card padding="md">
            <EmptyState icon="◦" title="No transactions yet" description="Add your first transaction to get started."
              action={<Button size="sm">Add transaction</Button>} />
          </Card>
          <Card padding="md">
            <EmptyState tone="error" icon="!" title="Failed to load" description="Check your connection and try again."
              action={<Button size="sm" variant="secondary">Retry</Button>} />
          </Card>
        </div>
      </Section>

      {/* ErrorBoundary */}
      <Section title="ErrorBoundary" subtitle="catch render errors · reset">
        <Card padding="md">
          <ErrorBoundary
            onReset={() => setCrash(false)}
            fallback={({ error, reset }) => (
              <div className="demo-stack">
                <Alert tone="danger" icon="✕" title="Boundary caught it">{error.message}</Alert>
                <div><Button size="sm" onClick={reset}>Reset</Button></div>
              </div>
            )}
          >
            <Boom crash={crash} />
          </ErrorBoundary>
          {!crash && <div style={{ marginTop: 10 }}><Button size="sm" variant="danger" onClick={() => setCrash(true)}>Trigger crash</Button></div>}
        </Card>
      </Section>

      {/* AppShell */}
      <Section title="AppShell (Layout / Nav)" subtitle="sidebar & topbar orientations">
        <div className="demo-shell-preview">
          <AppShell
            orientation="topbar"
            brand={<AppShell.Brand>Finance</AppShell.Brand>}
            nav={<>
              <AppShell.NavItem active>Dashboard</AppShell.NavItem>
              <AppShell.NavItem>Portfolio</AppShell.NavItem>
              <AppShell.NavItem>Insights</AppShell.NavItem>
            </>}
            userMenu={<Button size="sm" variant="secondary">Sign out</Button>}
          >
            <p className="demo-muted">Top-bar main content.</p>
          </AppShell>
        </div>
        <div className="demo-shell-preview" style={{ marginTop: 12 }}>
          <AppShell
            orientation="sidebar"
            brand={<AppShell.Brand>DeepWork</AppShell.Brand>}
            nav={<>
              <AppShell.NavItem active>Today</AppShell.NavItem>
              <AppShell.NavItem>Week</AppShell.NavItem>
              <AppShell.NavItem>Monthly</AppShell.NavItem>
            </>}
            userMenu={<Button size="sm" variant="ghost">Sign out</Button>}
          >
            <p className="demo-muted" style={{ padding: 16 }}>Sidebar main content.</p>
          </AppShell>
        </div>
      </Section>
    </>
  );
}

/**
 * Demo — a gallery of every component in every state, with a light/dark toggle.
 * Mount at any route: <Route path="/design-system" element={<Demo />} />
 */
export default function Demo() {
  const [theme, setTheme] = useState('light');
  return (
    <ToastProvider>
      <div className="demo-root" data-theme={theme}>
        <header className="demo-topbar">
          <div className="demo-brand"><span className="demo-brand__dot" /> Design System</div>
          <SegmentedControl
            value={theme}
            onChange={setTheme}
            fullWidth={false}
            options={[{ label: 'Light', value: 'light' }, { label: 'Dark', value: 'dark' }]}
          />
        </header>
        <main className="demo-main">
          <DemoInner />
        </main>
      </div>
    </ToastProvider>
  );
}

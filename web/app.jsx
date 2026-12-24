import { workspace } from '../src/scope.js';
let session = '';
import React, {
  useState as use,
  useEffect as effect,
  useRef as ref,
  useContext,
  createContext,
} from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  Boxes,
  Package,
  ArrowLeftRight,
  ShieldAlert,
  History,
  ChevronDown,
  ChevronRight,
  Plus,
  ScanLine,
  ArrowUpRight,
  Check,
  X,
  Copy,
  AlertTriangle,
  Box,
  Search,
  Pill,
  QrCode,
  Download,
  Camera,
  Upload,
  ArrowRight,
  ShieldCheck,
  CircleAlert,
  LayoutDashboard,
  ClipboardCheck,
  UserPlus,
  Wallet,
  Building2,
  Bell,
  Undo2,
  Printer,
} from 'lucide-react';
import QR from 'qrcode';
import jsQR from 'jsqr';
import { BrowserProvider, Contract } from 'ethers';
import './style.css';

const C = createContext(),
  ctx = () => useContext(C);
const roles = ['Administrator', 'Manufacturer', 'Distributor', 'Pharmacy'];
const date = (s) =>
  new Date(s * 1000).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
const iso = () => new Date().toISOString().slice(0, 10);
const short = (x) => (x ? x.slice(0, 6) + '…' + x.slice(-4) : '—');
const status = (b) =>
  b.recalled ? 'Recalled' : b.until * 1000 <= Date.now() ? 'Expired' : 'Active';
const tabs = {
  Overview: LayoutDashboard,
  Inventory: Boxes,
  Transfers: ArrowLeftRight,
  Recalls: ShieldAlert,
  Activity: History,
};
const actions = {
  Enrolled: ['Participant enrolled', Building2],
  Registered: ['Batch registered', Box],
  Offered: ['Transfer offered', ArrowUpRight],
  Accepted: ['Custody accepted', ClipboardCheck],
  Cancelled: ['Offer cancelled', Undo2],
  Recalled: ['Batch recalled', ShieldAlert],
};
const by = (items, key) => Object.entries(Object.groupBy(items, key));
async function api(url, data) {
  const response = await fetch(
    '/api/' + url,
    data
      ? {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(session ? { Authorization: 'Bearer ' + session } : {}),
          },
          body: JSON.stringify(data),
        }
      : session
        ? { headers: { Authorization: 'Bearer ' + session } }
        : {},
  );
  const result = await response.json();
  if (!response.ok) throw Object.assign(Error(result.error), { status: response.status });
  return result;
}
function App() {
  const [state, set] = use(),
    [tab, go] = use('Overview'),
    [modal, open] = use(null),
    [busy, wait] = use(false),
    [err, error] = use(''),
    [notice, toast] = use(''),
    [offline, down] = use(false),
    [account, select] = use(''),
    [address, setAddress] = use('');
  const version = ref(0);
  const generation = ref(0);
  function disconnect() {
    generation.current++;
    version.current++;
    if (session) api('logout', {}).catch(() => {});
    session = '';
    setAddress('');
    set((old) => (old?.local ? old : old && workspace(old, null)));
    go('Overview');
    open(null);
    toast('');
  }
  async function refresh() {
    const v = ++version.current;
    try {
      const data = await api('state');
      if (v === version.current) {
        set(data);
        down(false);
      }
    } catch (e) {
      if (v === version.current && e.status === 401) {
        disconnect();
        toast(e.message);
        return;
      }
      if (v === version.current) down(true);
    }
  }
  effect(() => {
    refresh();
    const tick = setInterval(refresh, 12000);
    const route = () => {
      if (location.hash.startsWith('#verify/'))
        open({ type: 'verify', id: location.hash.slice(8) });
    };
    route();
    window.addEventListener('hashchange', route);
    const changed = disconnect;
    window.ethereum?.on?.('accountsChanged', changed);
    window.ethereum?.on?.('chainChanged', changed);
    return () => {
      clearInterval(tick);
      window.removeEventListener('hashchange', route);
      window.ethereum?.removeListener?.('accountsChanged', changed);
      window.ethereum?.removeListener?.('chainChanged', changed);
    };
  }, []);
  effect(() => {
    if (notice) {
      let t = setTimeout(() => toast(''), 4300);
      return () => clearTimeout(t);
    }
  }, [notice]);
  if (!state)
    return (
      <main className="loading">
        <img src="/mark.svg" />
        <h2>{offline ? 'Ledger unavailable' : 'Reading the ledger…'}</h2>
        {offline && <button onClick={refresh}>Retry</button>}
      </main>
    );
  const { orgs, batches, packs, events, local, accounts } = state;
  const actor = local ? account || accounts[1] : address;
  const org = (addr) => orgs.find((o) => o.account === addr);
  const name = (addr) => org(addr)?.org || short(addr);
  const me = org(actor) || { org: actor ? short(actor) : 'Connect wallet', role: -1 };
  const batch = (id) => batches.find((b) => b.batch === id);
  function show(type, params = {}) {
    error('');
    open(type ? { type, ...params } : null);
    if (location.hash) history.replaceState(null, '', location.pathname);
  }
  function nav(t) {
    go(t);
    show(null);
    window.scrollTo(0, 0);
  }
  async function connect() {
    try {
      if (!window.ethereum) throw Error('Install an EVM wallet to sign transactions.');
      const provider = new BrowserProvider(window.ethereum);
      if (Number((await provider.getNetwork()).chainId) !== state.chainId)
        throw Error('Switch wallet to chain ' + state.chainId);
      const signer = await provider.getSigner();
      const g = ++generation.current;
      const { nonce, message } = await api('challenge', { address: signer.address });
      if (g !== generation.current) return;
      toast('Sign the wallet message to open your dashboard.');
      const signature = await signer.signMessage(message);
      if (g !== generation.current) return;
      const { key } = await api('login', { nonce, signature });
      if (g !== generation.current) return;
      session = key;
      version.current++;
      set(workspace(state, null));
      setAddress(signer.address);
      go('Overview');
      toast('Loading your workspace…');
      await refresh();
      if (g !== generation.current) return;
      toast('');
      show(null);
    } catch (e) {
      toast(e.shortMessage || e.message);
    }
  }
  async function tx(method, args) {
    if (busy) return;
    const epoch = generation.current;
    wait(true);
    error('');
    try {
      let hash;
      if (local) ({ hash } = await api('demo', { actor, method, args }));
      else {
        const provider = new BrowserProvider(window.ethereum);
        if (Number((await provider.getNetwork()).chainId) !== state.chainId)
          throw Error('Wrong network');
        const signer = await provider.getSigner();
        if (signer.address !== actor) throw Error('Reconnect your wallet');
        const c = new Contract(state.address, state.abi, signer);
        const receipt = await (await c[method](...args)).wait();
        hash = receipt.hash;
      }
      if (epoch !== generation.current) return;
      await refresh();
      if (epoch !== generation.current) return;
      show(method === 'register' ? 'batch' : null, { id: args[0] });
      toast('Confirmed on chain · ' + short(hash));
    } catch (e) {
      error(e.reason || e.shortMessage || e.message);
    } finally {
      wait(false);
    }
  }

  const vals = {
    ...(local ? workspace(state, actor) : state),
    connect,
    actor,
    me,
    org,
    name,
    batch,
    nav,
    show,
    modal,
    busy,
    error,
    err,
    toast,
    refresh,
    tx,
    offline,
  };
  return (
    <C.Provider value={vals}>
      <header>
        <div className="wrap head">
          <button className="brand bare" onClick={() => nav('Overview')}>
            <img src="/mark.svg" />
            PharmaTrace
          </button>
          <nav hidden={me.role < 0}>
            {Object.entries(
              me.role < 0
                ? {}
                : me.role === 0
                  ? { Overview: LayoutDashboard, Participants: Building2, ...tabs }
                  : tabs,
            ).map(([t, I]) => (
              <button
                key={t}
                aria-current={tab === t ? 'page' : undefined}
                className={tab === t ? 'on' : ''}
                onClick={() => nav(t)}
              >
                <I />
                {t}
              </button>
            ))}
          </nav>
          <div className="user">
            {me.role === 0 && (
              <button
                className="bare bell"
                title="Reports and scan alerts"
                onClick={() => show('alerts')}
              >
                <Bell />
                {state.alerts.length > 0 && <i />}
              </button>
            )}
            <button
              className="bare"
              onClick={() => (local || actor ? show('account') : connect())}
              aria-label="Switch account"
            >
              <b className="avatar">
                {actor ? (
                  me.org
                    .split(' ')
                    .map((x) => x[0])
                    .join('')
                    .slice(0, 2)
                ) : (
                  <Wallet />
                )}
              </b>
              <div className="identity">
                <strong>{me.org}</strong>
                <small>{roles[me.role] || 'Public viewer'}</small>
              </div>
              <ChevronDown />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap" data-role={me.role}>
        {offline && (
          <p className="warning">
            Ledger unavailable. Showing the last snapshot. <button onClick={refresh}>Retry</button>
          </p>
        )}
        <div className={tab === 'Overview' ? 'heading spotlight' : 'heading'}>
          {tab === 'Overview' && <PackArt />}
          <div>
            <div className="network">
              <i className={offline ? 'off' : ''} />
              {local
                ? 'Local EVM'
                : state.chainId === 11155111
                  ? 'Ethereum Sepolia'
                  : 'Chain ' + state.chainId}{' '}
              <span>·</span> Block #{state.block}
            </div>
            {tab === 'Overview' && (
              <div className="role-tag">{roles[me.role] || 'Public verification'}</div>
            )}
            <h1>
              {tab === 'Overview'
                ? ['Network overview', 'My production', 'Distribution hub', 'Pharmacy stock'][
                    me.role
                  ] || 'Verify a pack'
                : tab}
            </h1>
            {tab === 'Overview' && (
              <p className="intro">
                {[
                  'Enroll organizations and review their activity.',
                  'Register a batch to create a QR label for each pack.',
                  'Receive packs and send shipments to pharmacies.',
                  'Check incoming packs and confirm delivery.',
                ][me.role] ||
                  (actor
                    ? 'Your wallet is viewing public records. Ask the admin to enroll your address.'
                    : 'Check a pack’s history, expiry and recall status without a wallet.')}
              </p>
            )}
          </div>
          <div className="row">
            {tab === 'Overview' && (
              <button
                className={me.role <= 1 && me.role >= 0 ? '' : 'primary'}
                onClick={() => show('verify')}
              >
                <ScanLine />
                Scan or enter ID
              </button>
            )}
            {tab === 'Overview' && me.role >= 2 && (
              <button onClick={() => nav('Transfers')}>
                View shipments <ArrowRight />
              </button>
            )}
            {tab === 'Overview' && !actor && (
              <button onClick={connect}>
                <Wallet />
                Connect wallet
              </button>
            )}
            {tab !== 'Overview' && (
              <button onClick={() => show('verify')}>
                <ScanLine />
                Verify pack
              </button>
            )}
            {me.role === 1 && ['Overview', 'Inventory'].includes(tab) && (
              <button className="primary" onClick={() => show('register')}>
                <Plus />
                Register batch
              </button>
            )}
            {me.role === 0 && (
              <button className="primary" onClick={() => show('enroll')}>
                <UserPlus />
                Enroll participant
              </button>
            )}
            {me.role === 1 && tab === 'Recalls' && (
              <button className="danger" onClick={() => show('recall')}>
                <ShieldAlert />
                Recall batch
              </button>
            )}
            {[1, 2].includes(me.role) && tab === 'Transfers' && (
              <button className="primary" onClick={() => show('offer')}>
                <ArrowUpRight />
                New transfer
              </button>
            )}
          </div>
        </div>
        {tab === 'Overview' && (me.role < 0 ? <PublicHome /> : <Overview />)}
        {tab === 'Participants' && me.role === 0 && <Directory />}
        {me.role >= 0 && tab === 'Inventory' && <Inventory />}
        {me.role >= 0 && tab === 'Transfers' && <Transfers />}
        {me.role >= 0 && tab === 'Recalls' && <Recalls />}
        {me.role >= 0 && tab === 'Activity' && <Ledger />}
        <footer>
          <span>
            PharmaTrace &nbsp; / &nbsp; {local ? 'Local demo' : 'Test deployment'} · Simulated
            medicines
          </span>
          <button className="link" onClick={() => show('contract')}>
            Contract {short(state.address)} <ArrowUpRight />
          </button>
        </footer>
      </main>
      {modal && (
        <Dialog key={modal.type + (modal.id || '')}>
          {modal.type === 'account' && (
            <>
              <h2>{local ? 'Switch demo account' : 'Connected wallet'}</h2>
              <p>
                {local
                  ? 'Each account signs with its own local test wallet.'
                  : 'Switch accounts in your wallet, then reconnect.'}
              </p>
              {orgs
                .filter((o) => local || o.account === actor)
                .map((o) => (
                  <button
                    key={o.account}
                    className="choice"
                    disabled={!accounts?.includes(o.account)}
                    onClick={() => {
                      select(o.account);
                      nav('Overview');
                    }}
                  >
                    <Building2 />
                    <div className="grow">
                      <strong>{o.org}</strong>
                      <small>
                        {roles[o.role]} · {short(o.account)}
                      </small>
                    </div>
                    {actor === o.account && <Check />}
                  </button>
                ))}
              {!local && (
                <div className="row">
                  <button onClick={connect}>Reconnect</button>
                  <button onClick={disconnect}>Sign out</button>
                </div>
              )}
              {local && (
                <p>
                  Available test address for enrollment
                  <br />
                  <code>
                    {orgs.some((o) => o.account === accounts[5])
                      ? 'All test wallets assigned'
                      : accounts[5]}
                  </code>
                </p>
              )}
            </>
          )}
          {modal.type === 'contract' && (
            <>
              <h2>Contract details</h2>
              <p>
                Chain {state.chainId} · Block #{state.block}
              </p>
              <Hash value={state.address} />
              {me.role === 0 && (
                <>
                  <h3>Participants</h3>
                  {orgs.map((o) => (
                    <p key={o.account}>
                      {o.org} · {roles[o.role]}
                      <br />
                      <code>{o.account}</code>
                    </p>
                  ))}
                </>
              )}
            </>
          )}
          {modal.type === 'alerts' && me.role === 0 && (
            <>
              <h2>Reports & scan alerts</h2>
              <p>Unconfirmed reports for review. No automatic recalls.</p>
              {!state.alerts.length && <Empty>No reports yet.</Empty>}
              {state.alerts.map((a, i) => (
                <button
                  className="choice"
                  key={i}
                  onClick={() => show('verify', { prefill: a.id })}
                >
                  <CircleAlert />
                  <div>
                    <strong>
                      {a.kind} · {a.id}
                    </strong>
                    <small>{new Date(a.at).toLocaleString()}</small>
                  </div>
                </button>
              ))}
            </>
          )}
          {modal.type === 'register' && <Register />}
          {modal.type === 'enroll' && <Enroll />}
          {modal.type === 'offer' && <Offer />}
          {modal.type === 'confirm' && <Confirm />}
          {modal.type === 'recall' && <Recall />}
          {modal.type === 'batch' && <Batch />}
          {modal.type === 'event' && <EventDetails />}
          {modal.type === 'qr' && <Label />}
          {modal.type === 'verify' && <Verify />}
          {modal.type === 'report' && <Report />}
          {err && (
            <p role="alert" className="warning">
              {err}
            </p>
          )}
        </Dialog>
      )}
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
    </C.Provider>
  );
}
function Dialog({ children }) {
  const { show, busy } = ctx(),
    d = ref();
  effect(() => {
    d.current.showModal();
    d.current.scrollTop = 0;
  }, []);
  return (
    <dialog
      ref={d}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) show(null);
      }}
      onClick={(e) => {
        if (e.target === d.current && !busy) show(null);
      }}
    >
      <section>
        <button className="x bare" aria-label="Close" disabled={busy} onClick={() => show(null)}>
          <X />
        </button>
        {children}
      </section>
    </dialog>
  );
}
function Hash({ value }) {
  const { toast } = ctx();
  return (
    <button
      className="hash"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          toast('Copied');
        } catch {
          toast('Select the reference to copy it');
        }
      }}
    >
      <code>{value}</code>
      <Copy />
    </button>
  );
}
function Empty({ children }) {
  return <p className="empty">{children}</p>;
}
function Badge({ value }) {
  return (
    <span className={'badge ' + value}>
      <i />
      {value}
    </span>
  );
}
function Product({ b }) {
  return (
    <div className="product">
      <span className={'tile c' + (b.batch.charCodeAt(b.batch.length - 1) % 4)}>
        <Pill />
      </span>
      <div>
        <strong>{b.product}</strong>
        <small>{b.batch}</small>
      </div>
    </div>
  );
}
function PackArt() {
  const { show } = ctx();
  function tilt(e) {
    const node = e.currentTarget;
    const box = node.getBoundingClientRect();
    node.style.setProperty('--rx', (0.5 - (e.clientY - box.top) / box.height) * 24 + 'deg');
    node.style.setProperty('--ry', ((e.clientX - box.left) / box.width - 0.5) * 34 + 'deg');
  }
  function reset(e) {
    e.currentTarget.style.removeProperty('--rx');
    e.currentTarget.style.removeProperty('--ry');
  }
  return (
    <button
      type="button"
      className="pack-art"
      aria-label="Open pack scanner"
      title="Open pack scanner"
      onPointerMove={tilt}
      onPointerLeave={reset}
      onPointerCancel={reset}
      onClick={() => show('verify')}
    >
      <svg aria-hidden="true" className="art" viewBox="0 0 180 200" fill="none">
        <defs>
          <linearGradient id="front" x2="1" y2="1">
            <stop stopColor="#feffff" />
            <stop offset="1" stopColor="#a1dfda" />
          </linearGradient>
          <linearGradient id="side" x2="0" y2="1">
            <stop stopColor="#8bcdc7" />
            <stop offset="1" stopColor="#38988d" />
          </linearGradient>
        </defs>
        <g stroke="#167d95" opacity=".19">
          {Array.from({ length: 10 }, (_, i) => (
            <path key={i} d={'M-30 ' + i * 24 + 'l250 -90 M-20 ' + (i * 24 - 90) + 'l250 100'} />
          ))}
        </g>
        <g transform="translate(83 100) rotate(14) translate(-83 -100)">
          <path d="M49 45L109 27L142 42L81 61Z" fill="#edfffa" />
          <path d="M49 45L81 61V177L49 159Z" fill="url(#side)" />
          <path d="M81 61L142 42V157L81 177Z" fill="url(#front)" />
          <path d="M49 71L81 87V96L49 80Z" fill="#08726a" />
          <path d="M81 87L142 68V77L81 96Z" fill="#14aa94" />
          <g transform="matrix(1 -.319 0 1 91 106)" fill="#0b5651">
            <path d="M1 0h38v4H1zM1 8h27v2H1zM1 14h33v2H1z" />
            {[1, 4, 7, 11, 14, 19, 22, 26, 31, 34, 37].map((x, i) => (
              <rect key={x} x={x} y="30" width={i % 3 ? 1.2 : 3} height="17" />
            ))}
          </g>
          <path d="M65 104v24 M56 111l18 10" stroke="#e1fff9" strokeWidth="6" />
        </g>
        <path
          d="M30 85V71H44M145 71H159V85M159 139V153H145M44 153H30V139"
          stroke="#007c80"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <g className="laser">
          <path d="M18 120H170" stroke="#40ffdf" strokeWidth="8" opacity=".38" />
          <path d="M18 120H170" stroke="#71ffec" strokeWidth="2" />
        </g>
      </svg>
    </button>
  );
}
function Guide() {
  const { me, actor, nav, show, connect, local } = ctx();
  const [topic, pick] = use(0);
  const steps = [
    [
      'Check a medicine pack',
      'Scan the QR label or enter the pack ID to see its recorded holder, expiry and recall status. Anyone can check a pack without a wallet.',
      'Verify pack',
      () => show('verify'),
    ],
    [
      'Join the supply chain',
      local
        ? 'Use the account menu to try each demo role.'
        : me.role === 0
          ? 'Check the organization’s wallet address and role before enrolling. Each assignment is permanent.'
          : 'Ask the registry admin to enroll your public wallet address. Select that account in your wallet and reconnect here.',
      me.role === 0 ? 'Enroll participant' : local || actor ? 'Switch account' : 'Connect wallet',
      me.role === 0 ? () => show('enroll') : local || actor ? () => show('account') : connect,
    ],
    [
      'Track a shipment',
      'The sender offers selected packs. The recipient confirms the serials received before custody changes.',
      'View transfers',
      () => nav('Transfers'),
    ],
    [
      'Review recalls',
      'A manufacturer can recall its own batch. A recall blocks new transfers and pending receipts for the affected packs.',
      'View recalls',
      () => nav('Recalls'),
    ],
  ];
  if (me.role > 0)
    steps[1] = [
      ['', 'Create a batch', 'Forward stock', 'Receive stock'][me.role],
      [
        '',
        'Register the batch, then open Labels to print one QR per pack.',
        'Select packs you hold and choose an enrolled pharmacy.',
        'Match the serials to the delivery before accepting them.',
      ][me.role],
      me.role === 1 ? 'Register batch' : 'Open shipments',
      me.role === 1 ? () => show('register') : () => nav('Transfers'),
    ];
  return (
    <section className="panel guide">
      <div className="bar">
        <h2>Quick guide</h2>
        <small>0{topic + 1} / 04</small>
      </div>
      {steps.map(([title, body, label, action], i) => (
        <div key={title}>
          <button className="guide-toggle" aria-expanded={topic === i} onClick={() => pick(i)}>
            {title}
            <ChevronDown />
          </button>
          {topic === i && (
            <div className="answer">
              <p>{body}</p>
              <button className="link" onClick={action}>
                {label}
                <ArrowRight />
              </button>
            </div>
          )}
        </div>
      ))}
    </section>
  );
}
function PublicHome() {
  const { show, connect, actor } = ctx();
  return (
    <section className="public-home">
      {[
        [
          ScanLine,
          'Find the pack ID',
          'Scan the QR label, upload a photo or type the serial printed on the box.',
          'Check a label',
          () => show('verify'),
        ],
        [
          ShieldCheck,
          'Read the record',
          'Check the expiry date, recall status and recorded handovers. A copied label can still match a real record.',
          'Report a concern',
          () => show('verify'),
        ],
        [
          Wallet,
          'Organization access',
          'Enrolled staff can sign a message with their assigned wallet to open their workspace.',
          actor ? 'Switch account' : 'Staff sign-in',
          actor ? () => show('account') : connect,
        ],
      ].map(([Icon, title, copy, label, action], i) => (
        <button className="public-card" key={title} onClick={action}>
          <Icon />
          <h2>{title}</h2>
          <p>
            {copy}
            {i === 1 ? ' Verify the ID first, then choose Report issue.' : ''}
          </p>
          <strong>
            {label} <ArrowRight />
          </strong>
        </button>
      ))}
    </section>
  );
}
function Directory() {
  const { orgs } = ctx();
  const [q, set] = use('');
  const list = orgs.filter((o) =>
    (o.org + ' ' + roles[o.role] + ' ' + o.account).toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <section className="panel">
      <div className="bar">
        <h2>Participant directory</h2>
        <small>{list.length} accounts</small>
      </div>
      <div className="tools">
        <input
          placeholder="Search by organization, role or address"
          aria-label="Search participants"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
      </div>
      {list.map((o) => (
        <div key={o.account} className="directory">
          <Building2 />
          <div>
            <strong>{o.org}</strong>
            <small>{roles[o.role]}</small>
          </div>
          <Hash value={o.account} />
        </div>
      ))}
      {!list.length && <Empty>No matching participants.</Empty>}
    </section>
  );
}
function Overview() {
  const { batches, packs, events, nav, actor, me, orgs } = ctx();
  const stats = [
    me.role === 0
      ? ['Participants', orgs.length, Building2, 'Participants']
      : [me.role === 1 ? 'My batches' : 'Stock & arrivals', batches.length, Boxes, 'Inventory'],
    [
      me.role >= 2 ? 'Packs on hand' : 'Serialized packs',
      me.role >= 2 ? packs.filter((p) => p.holder === actor).length : packs.length,
      Package,
      'Inventory',
    ],
    [
      'Pending transfers',
      by(
        packs.filter((p) => p.pending),
        (p) => [p.batch, p.holder, p.pending].join(),
      ).length,
      ArrowLeftRight,
      'Transfers',
    ],
    ['Active recalls', batches.filter((b) => b.recalled).length, ShieldAlert, 'Recalls'],
  ];
  return (
    <>
      <div className="metrics">
        {stats.map(([title, n, I, page], i) => (
          <button key={title} onClick={() => nav(page)}>
            <span className={'tile metric m' + i}>
              <I />
            </span>
            <div>
              <span>{title}</span>
              <b>{n}</b>
            </div>
            <ChevronRight />
          </button>
        ))}
      </div>
      <div className="columns">
        <div className="stack">
          {me.role === 0 ? <Directory /> : <Inventory compact />}
          <section className="panel">
            <div className="bar">
              <h2>{me.role >= 2 ? 'Stock and incoming packs' : 'Custody distribution'}</h2>
              <span className="muted">{packs.length} packs</span>
            </div>
            {packs.length ? (
              <Distribution list={packs} />
            ) : (
              <Empty>Pack counts by organization will appear after registration.</Empty>
            )}
          </section>
        </div>
        <aside className="stack">
          <Guide key={actor} />
          <section className="panel">
            <div className="bar">
              <h2>Recent activity</h2>
              <button className="link" onClick={() => nav('Activity')}>
                View all <ArrowRight />
              </button>
            </div>
            <Events list={events.slice(0, 5)} />
          </section>
        </aside>
      </div>
    </>
  );
}
function Distribution({ list }) {
  const { org, name } = ctx();
  const groups = by(list, (p) => p.holder).sort((a, b) => org(a[0]).role - org(b[0]).role);
  return (
    <div className="dist">
      <div className="track">
        {groups.map(([a, g], i) => (
          <span
            key={a}
            className={'color' + (i % 5)}
            style={{ width: (g.length / list.length) * 100 + '%' }}
          />
        ))}
      </div>
      <div className="legend">
        {groups.map(([a, g], i) => (
          <span key={a}>
            <i className={'color' + (i % 5)} />
            {name(a)} <b>{g.length}</b>
          </span>
        ))}
      </div>
    </div>
  );
}
function Inventory({ compact }) {
  const { batches, show, nav } = ctx(),
    [q, query] = use(''),
    [filter, set] = use('All');
  const list = compact
    ? batches.slice(0, 5)
    : batches.filter(
        (b) =>
          (filter === 'All' || status(b) === filter) &&
          (b.product + ' ' + b.batch).toLowerCase().includes(q.toLowerCase()),
      );
  return (
    <section className="panel">
      <div className="bar">
        <h2>{compact ? 'Recent batches' : 'Batch register'}</h2>
        {compact ? (
          <button className="link" onClick={() => nav('Inventory')}>
            View inventory <ArrowRight />
          </button>
        ) : (
          <span className="muted">{list.length} batches</span>
        )}
      </div>
      {!compact && (
        <div className="tools">
          <div>
            <Search />
            <input
              placeholder="Find a product or batch"
              value={q}
              onChange={(e) => query(e.target.value)}
            />
          </div>
          <select aria-label="Status" onChange={(e) => set(e.target.value)}>
            {['All', 'Active', 'Recalled', 'Expired'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
      )}
      <div className="table">
        <div className="tr th">
          <span>Product / Batch</span>
          <span>Packs</span>
          <span>Expiry date</span>
          <span>Status</span>
          <span />
        </div>
        {list.map((b) => (
          <button key={b.batch} className="tr" onClick={() => show('batch', { id: b.batch })}>
            <Product b={b} />
            <span>{b.count}</span>
            <span>{date(b.until - 1)}</span>
            <Badge value={status(b)} />
            <ChevronRight />
          </button>
        ))}
        {!list.length && (
          <Empty>
            {batches.length ? 'No matching batches.' : 'Registered batches will appear here.'}
          </Empty>
        )}
      </div>
    </section>
  );
}
function Events({ list }) {
  const { show, name } = ctx();
  return (
    <div className="events">
      {list.map((e) => {
        const [title, I] = actions[e.type];
        return (
          <button className="event" key={e.hash} onClick={() => show('event', { e })}>
            <span className={'tile ' + e.type}>
              <I />
            </span>
            <div className="grow">
              <strong>{title}</strong>
              <small>
                {e.batch || e.org} · {e.recipient ? name(e.recipient) : name(e.actor)}
              </small>
            </div>
            <small>#{e.block}</small>
          </button>
        );
      })}
      {!list.length && <Empty>No events yet.</Empty>}
    </div>
  );
}
function Receipt({ e }) {
  const [proof, setProof] = use();
  effect(() => {
    api('proof/' + e.hash)
      .then(setProof)
      .catch(() => setProof(false));
  }, [e.hash]);
  if (proof === undefined) return <p>Reading transaction receipt…</p>;
  if (!proof || proof.block !== e.block || proof.event !== e.type || proof.signer !== e.actor)
    return <p className="warning">Cannot reconcile this event with its receipt.</p>;
  return (
    <>
      <p className="success">
        <ShieldCheck />
        Receipt confirmed · Chain {proof.chainId} · {proof.gasUsed} gas
      </p>
      <h3>Block hash</h3>
      <Hash value={proof.blockHash} />
      <p>
        Contract <code>{proof.contract}</code>
      </p>
      <a className="btn" href={'/api/proof/' + e.hash} download={e.hash + '.json'}>
        <Download />
        Download receipt details
      </a>
    </>
  );
}
function EventDetails() {
  const {
    modal: { e },
    name,
    explorer,
  } = ctx();
  return (
    <>
      <h2>{actions[e.type][0]}</h2>
      <p>
        Block #{e.block} · {new Date(e.time * 1000).toLocaleString()}
      </p>
      <h3>{e.product || e.org || e.batch}</h3>
      <p>
        {e.batch} {e.reason} {e.count && e.count + ' packs'}
      </p>
      <h3>Signed by {name(e.actor)}</h3>
      <code>{e.actor}</code>
      {e.recipient && <p>Offered to {name(e.recipient)}</p>}
      {e.sender && <p>Received from {name(e.sender)}</p>}
      <h3>Transaction hash</h3>
      <Hash value={e.hash} />
      <Receipt e={e} />
      {explorer?.startsWith('https://') && (
        <a href={explorer + '/tx/' + e.hash} target="_blank" rel="noreferrer">
          Open explorer
        </a>
      )}
      {e.ids && (
        <>
          <h3>Pack IDs</h3>
          <code>{e.ids.join(', ')}</code>
        </>
      )}
    </>
  );
}
function Ledger() {
  const { events } = ctx(),
    [q, set] = use('');
  return (
    <section className="panel">
      <div className="bar">
        <h2>Ledger activity</h2>
        <span>{events.length} transactions</span>
      </div>
      <div className="tools">
        <div>
          <Search />
          <input
            placeholder="Search by batch, event, block or transaction"
            onChange={(e) => set(e.target.value)}
          />
        </div>
      </div>
      <Events
        list={events.filter((e) =>
          (JSON.stringify(e) + actions[e.type][0]).toLowerCase().includes(q.toLowerCase()),
        )}
      />
    </section>
  );
}
function Transfers() {
  const { actor, batch, packs, name, show, events } = ctx();
  const pending = by(
    packs.filter((p) => p.pending),
    (p) => [p.batch, p.holder, p.pending].join(),
  );
  return (
    <div className="columns">
      <section className="panel">
        <div className="bar">
          <h2>Open shipments</h2>
          <span>{pending.length}</span>
        </div>
        {pending.map(([k, list]) => {
          const p = list[0],
            b = batch(p.batch),
            canReceive = actor === p.pending && status(b) === 'Active';
          return (
            <div key={k} className="shipment">
              <div className="between">
                <Product b={b} />
                <Badge value={status(b) === 'Active' ? 'Pending' : status(b)} />
              </div>
              <p>
                {name(p.holder)} → {name(p.pending)} · {list.length} packs
              </p>
              <div className="row">
                <button onClick={() => show('batch', { id: b.batch })}>View batch</button>
                {(actor === p.holder || canReceive) && (
                  <button
                    className={canReceive ? 'primary' : ''}
                    onClick={() =>
                      show('confirm', { list, method: canReceive ? 'accept' : 'cancel' })
                    }
                  >
                    {canReceive ? 'Review receipt' : 'Cancel offer'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {!pending.length && <Empty>No open shipments.</Empty>}
      </section>
      <section className="panel">
        <div className="bar">
          <h2>Transfer history</h2>
        </div>
        <Events list={events.filter((e) => e.ids)} />
      </section>
    </div>
  );
}
function Recalls() {
  const { batches, packs, name, show } = ctx();
  const recalled = batches.filter((b) => b.recalled);
  return (
    <div className="stack">
      {!recalled.length && <Empty>No active recalls.</Empty>}
      {recalled.map((b) => {
        const list = packs.filter((p) => p.batch === b.batch);
        return (
          <section className="panel" key={b.batch}>
            <div className="bar">
              <Product b={b} />
              <button onClick={() => show('batch', { id: b.batch })}>
                View {b.count} packs <ChevronRight />
              </button>
            </div>
            <div className="inside">
              <p className="warning">
                <ShieldAlert /> {b.reason} · Transfers blocked
              </p>
              <h3>Affected holders</h3>
            </div>
            <Distribution list={list} />
            {by(
              list.filter((p) => p.pending),
              (p) => p.pending,
            ).map(([addr, l]) => (
              <p className="inside" key={addr}>
                {l.length} frozen in transit to {name(addr)}. Last accepted holder remains
                responsible.
              </p>
            ))}
          </section>
        );
      })}
    </div>
  );
}
function Form({ label, children, onSubmit, danger = false }) {
  const { busy, offline } = ctx();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      {children}
      <button className={danger ? 'danger' : 'primary'} type="submit" disabled={busy || offline}>
        {busy ? 'Awaiting confirmation…' : label}
      </button>
    </form>
  );
}
function Register() {
  const { tx } = ctx();
  return (
    <>
      <h2>Register batch</h2>
      <p>
        Generate a unique QR label for each serialized pack. Batch details are public and permanent.
      </p>
      <Form
        label="Register on chain"
        onSubmit={(f) =>
          tx('register', [
            f.id.trim().toUpperCase(),
            f.product.trim(),
            Date.parse(f.made) / 1000,
            Date.parse(f.expires) / 1000 + 86400,
            +f.count,
          ])
        }
      >
        <label>
          Product name and strength
          <input required maxLength="64" name="product" placeholder="e.g. Novara 500 mg" />
        </label>
        <div className="pair">
          <label>
            Batch ID
            <input required pattern="[A-Za-z0-9\-]{3,20}" name="id" placeholder="MS-415" />
          </label>
          <label>
            Packs (1–40)
            <input required type="number" min="1" max="40" defaultValue="10" name="count" />
          </label>
        </div>
        <div className="pair">
          <label>
            Manufactured
            <input required type="date" name="made" defaultValue={iso()} max={iso()} />
          </label>
          <label>
            Expiry date
            <input required type="date" min={iso()} name="expires" />
          </label>
        </div>
      </Form>
    </>
  );
}
function Enroll() {
  const { tx } = ctx();
  return (
    <>
      <h2>Enroll participant</h2>
      <p>Use a verified test address. Enrollment is permanent for this deployment.</p>
      <Form
        label="Enroll on chain"
        onSubmit={(f) => tx('enroll', [f.address.trim(), +f.role, f.org.trim()])}
      >
        <label>
          Organization
          <input required name="org" maxLength="60" />
        </label>
        <label>
          Wallet address
          <input required pattern="0x[a-fA-F0-9]{40}" name="address" />
        </label>
        <label>
          Role
          <select name="role">
            {roles.slice(1).map((r, i) => (
              <option value={i + 1} key={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
      </Form>
    </>
  );
}
function Batch() {
  const {
    modal: { id },
    batch,
    packs,
    name,
    show,
    actor,
    me,
  } = ctx();
  const b = batch(id),
    list = packs.filter((p) => p.batch === id);
  if (!b) return <p>Waiting for the batch event. Refresh inventory shortly.</p>;
  return (
    <>
      <Product b={b} />
      <p>
        {name(b.actor)} · <Badge value={status(b)} />
      </p>
      <p>
        Made {date(b.made)} · Expires {date(b.until - 1)}
      </p>
      {b.recalled && <p className="warning">{b.reason}</p>}
      <div className="row">
        {me.role < 3 &&
          status(b) === 'Active' &&
          list.some((p) => p.holder === actor && !p.pending) && (
            <button className="primary" onClick={() => show('offer', { id })}>
              Transfer packs
            </button>
          )}
        {!b.recalled && b.actor === actor && (
          <button className="red" onClick={() => show('recall', { id })}>
            Recall batch
          </button>
        )}
        {me.role === 1 && (
          <button onClick={() => show('qr', { id: list[0].id, all: true })}>
            <Printer />
            Labels
          </button>
        )}
      </div>
      <h3>Serialized packs · {list.length}</h3>
      {list.map((p) => (
        <div className="pack" key={p.id}>
          <div className="grow">
            <strong>{p.id}</strong>
            <small>
              {name(p.holder)}
              {p.pending ? ' → ' + name(p.pending) : ''}
            </small>
          </div>
          {me.role === 1 && (
            <button title="QR label" onClick={() => show('qr', { id: p.id })}>
              <QrCode />
            </button>
          )}
          <button onClick={() => show('verify', { id: p.id })}>Verify</button>
        </div>
      ))}
    </>
  );
}
function SelectPacks({ list, selected, pick }) {
  return (
    <div>
      <div className="between">
        <strong>
          {selected.length} of {list.length} selected
        </strong>
        <button
          type="button"
          className="link"
          onClick={() => pick(selected.length === list.length ? [] : list.map((p) => p.id))}
        >
          {selected.length === list.length ? 'Clear' : 'Select all'}
        </button>
      </div>
      <div className="checks">
        {list.map(({ id }) => (
          <label key={id}>
            <input
              type="checkbox"
              checked={selected.includes(id)}
              onChange={(e) =>
                pick(e.target.checked ? [...selected, id] : selected.filter((x) => x !== id))
              }
            />
            {id}
          </label>
        ))}
      </div>
    </div>
  );
}
function Offer() {
  const { modal, packs, actor, me, batch, orgs, tx, error } = ctx();
  const available = packs.filter(
    (p) => p.holder === actor && !p.pending && status(batch(p.batch)) === 'Active',
  );
  const options = [...new Set(available.map((p) => p.batch))];
  const [id, set] = use(modal.id || options[0]),
    [selected, pick] = use([]);
  const recipients = orgs.filter((o) => o.role === me.role + 1);
  return (
    <>
      <h2>New transfer</h2>
      <p>The current holder keeps custody until the recipient confirms receipt.</p>
      {!options.length || !recipients.length ? (
        <Empty>No available stock or eligible recipient.</Empty>
      ) : (
        <Form
          label="Offer transfer"
          onSubmit={(f) =>
            selected.length ? tx('offer', [id, selected, f.to]) : error('Select at least one pack.')
          }
        >
          <label>
            Batch
            <select
              value={id}
              onChange={(e) => {
                set(e.target.value);
                pick([]);
              }}
            >
              {options.map((x) => (
                <option value={x} key={x}>
                  {x} · {batch(x).product}
                </option>
              ))}
            </select>
          </label>
          <label>
            Recipient
            <select name="to">
              {recipients.map((o) => (
                <option value={o.account} key={o.account}>
                  {o.org} · {short(o.account)}
                </option>
              ))}
            </select>
          </label>
          <SelectPacks
            list={available.filter((p) => p.batch === id)}
            selected={selected}
            pick={pick}
          />
        </Form>
      )}
    </>
  );
}
function Confirm() {
  const {
      modal: { list, method },
      tx,
      name,
      error,
    } = ctx(),
    [selected, pick] = use(list.map((p) => p.id));
  const p = list[0],
    accept = method === 'accept';
  return (
    <>
      <h2>{accept ? 'Confirm receipt' : 'Cancel shipment'}</h2>
      <p>
        {name(p.holder)} → {name(p.pending)}
      </p>
      <Form
        label={accept ? 'Accept custody' : 'Cancel selected offers'}
        onSubmit={() =>
          selected.length ? tx(method, [p.batch, selected]) : error('Select a pack.')
        }
      >
        <SelectPacks list={list} selected={selected} pick={pick} />
        {accept && (
          <label className="check">
            <input type="checkbox" required />I received the selected packs and checked their
            labels.
          </label>
        )}
      </Form>
    </>
  );
}
function Recall() {
  const { actor, batches, modal, tx } = ctx();
  const available = batches.filter((b) => !b.recalled && b.actor === actor);
  const [id, set] = use(modal.id || available[0]?.batch);
  return (
    <>
      <h2>Recall batch</h2>
      <p className="warning">
        This action is permanent. Every pack in this batch will be blocked, including pending
        transfers.
      </p>
      {available.length ? (
        <Form danger label="Confirm recall" onSubmit={(f) => tx('recall', [id, f.reason.trim()])}>
          <label>
            Batch
            <select value={id} onChange={(e) => set(e.target.value)}>
              {available.map((b) => (
                <option value={b.batch} key={b.batch}>
                  {b.batch} · {b.product} · {b.count} packs
                </option>
              ))}
            </select>
          </label>
          <label>
            Public recall reason
            <input
              required
              name="reason"
              maxLength="160"
              placeholder="e.g. Packaging seal review"
            />
          </label>
          <label className="check">
            <input type="checkbox" required />I confirm the recall of {id}.
          </label>
        </Form>
      ) : (
        <Empty>No eligible batches.</Empty>
      )}
    </>
  );
}
function Label() {
  const {
      modal: { id, all },
      packs,
      batch,
      show,
    } = ctx(),
    [labels, set] = use([]);
  const b = batch(packs.find((p) => p.id === id).batch);
  effect(() => {
    Promise.all(
      packs
        .filter((p) => (all ? p.batch === b.batch : p.id === id))
        .map(async (p) => ({
          id: p.id,
          url: await QR.toDataURL(location.origin + '/#verify/' + p.id, { width: 360, margin: 4 }),
        })),
    ).then(set);
  }, []);
  return (
    <>
      <h2>{all ? 'Print labels' : 'Pack label'}</h2>
      <p>Each QR opens this installation. Local links work on this computer only.</p>
      {createPortal(
        <div className="printOnly labels">
          {labels.map((l) => (
            <div key={l.id}>
              <img src={l.url} alt={l.id} />
              <strong>{b.product}</strong>
              <p>
                {l.id} · Exp {date(b.until - 1)}
              </p>
            </div>
          ))}
        </div>,
        document.body,
      )}
      <button disabled={!labels.length} onClick={() => window.print()}>
        <Printer /> Print
      </button>
      <div className="labels">
        {labels.map((l) => (
          <div key={l.id}>
            <img src={l.url} alt={l.id} />
            <strong>{b.product}</strong>
            <p>
              {l.id} · Exp {date(b.until - 1)}
            </p>
            <div className="row">
              <a className="btn" download={l.id + '.png'} href={l.url}>
                <Download /> PNG
              </a>
              <button onClick={() => show('verify', { id: l.id })}>Verify</button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
function decode(image, w, h) {
  const canvas = document.createElement('canvas'),
    scale = Math.min(1, 1200 / Math.max(w, h));
  canvas.width = w * scale;
  canvas.height = h * scale;
  const g = canvas.getContext('2d');
  g.drawImage(image, 0, 0, canvas.width, canvas.height);
  return jsQR(g.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)
    ?.data;
}
function CameraScan({ scan, stop }) {
  const v = ref();
  effect(() => {
    let ended = false,
      stream,
      timer;
    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
        });
        if (ended) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const video = v.current;
        video.srcObject = stream;
        await video.play();
        if (ended) return;
        timer = setInterval(() => {
          if (video.readyState >= 2) {
            const code = decode(video, video.videoWidth, video.videoHeight);
            if (code) {
              clearInterval(timer);
              scan(code);
            }
          }
        }, 400);
      } catch {
        if (!ended)
          stop(
            'Camera unavailable. Allow camera access on localhost or HTTPS, or upload a QR image.',
          );
      }
    }
    start();
    return () => {
      ended = true;
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  return (
    <>
      <video muted playsInline ref={v} />
      <button onClick={() => stop('')}>Stop camera</button>
    </>
  );
}
function Verify() {
  const { modal, name: fallback, show, refresh, local } = ctx(),
    [id, set] = use(modal.prefill || modal.id || ''),
    [camera, cam] = use(false),
    [warning, warn] = use(''),
    [result, update] = use(),
    [loading, load] = use(false);
  const { block, packs, batch, offline } = ctx();
  async function scan(raw) {
    cam(false);
    warn('');
    update(null);
    if (raw.includes('#verify/') && !raw.startsWith(location.origin + '/#verify/')) {
      warn('This QR belongs to another site. Check the original label and deployment.');
      return;
    }
    const code = raw.trim().split('#verify/').pop().toUpperCase();
    set(code);
    load(true);
    try {
      const r = await api('verify', { id: code });
      update(r);
      refresh();
    } catch (e) {
      warn(e.message);
    } finally {
      load(false);
    }
  }
  effect(() => {
    if (modal.id) scan(modal.id);
  }, []);
  const name = (a) => result?.names?.[a] || fallback(a);
  const p = result?.pack;
  const current = packs.find((x) => x.id === id);
  const outdated =
    offline ||
    (result &&
      block > result.block &&
      (!current
        ? false
        : current?.holder !== p?.holder ||
          current?.pending !== p?.pending ||
          (p &&
            (batch(p.batch)?.recalled !== p.recalled ||
              (!p.expired && p.until * 1000 <= Date.now())))));
  const issue = !p || p.recalled || p.expired || outdated;
  return (
    <>
      <h2>Verify a pack</h2>
      {!result && (
        <>
          <p>Scan a PharmaTrace label or enter its serialized ID.</p>
          {camera ? (
            <CameraScan
              scan={scan}
              stop={(msg) => {
                cam(false);
                warn(msg);
              }}
            />
          ) : (
            <div className="pair">
              <button disabled={loading} onClick={() => cam(true)}>
                <Camera />
                Camera
              </button>
              <label className="btn">
                <Upload />
                Upload QR
                <input
                  hidden
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    try {
                      const image = await createImageBitmap(file);
                      const code = decode(image, image.width, image.height);
                      image.close();
                      if (!code) throw Error();
                      scan(code);
                    } catch {
                      warn('No readable QR code. Try a clearer image.');
                    }
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              scan(id);
            }}
          >
            <label>
              Pack ID
              <input
                required
                maxLength="32"
                placeholder="MS-411-001"
                value={id}
                onChange={(e) => set(e.target.value)}
              />
            </label>
            <button className="primary" disabled={loading}>
              {loading ? 'Checking chain…' : 'Verify pack'}
            </button>
          </form>
          {local && (
            <p>
              Try a demo ID &nbsp;{' '}
              <button className="link" disabled={loading} onClick={() => scan('MS-411-001')}>
                MS-411-001
              </button>
            </p>
          )}
        </>
      )}
      {warning && <p className="warning">{warning}</p>}
      {result && (
        <>
          <div className={issue ? 'warning' : 'success'}>
            {issue ? <AlertTriangle /> : <ShieldCheck />}
            <b>
              {outdated
                ? 'Check again for the latest record'
                : !p
                  ? 'Unknown identifier'
                  : p.recalled
                    ? 'Batch recalled'
                    : p.expired
                      ? 'Expired'
                      : p.pending
                        ? 'Registered · transfer pending'
                        : 'Registered on chain'}
            </b>
          </div>
          <strong>
            {id} · Checked at block #{result.block}
          </strong>
          {p ? (
            <>
              <h3>{p.product}</h3>
              <p>
                {name(p.actor)} · Batch {p.batch}
                <br />
                Made {date(p.made)} · Expires {date(p.until - 1)}
                <br />
                Recorded holder · {name(p.holder)}
                {p.pending && (
                  <>
                    <br />
                    Offered to {name(p.pending)}
                  </>
                )}
              </p>
              {p.recalled && (
                <p className="warning">
                  {p.reason}
                  {p.expired ? ' · Also expired' : ''}
                </p>
              )}
            </>
          ) : (
            <p>
              This ID has no registration on this deployment. Check the label and report any
              discrepancy.
            </p>
          )}
          {result.count >= 4 && (
            <p className="warning">
              Review repeated scans · {result.count} in ten minutes. This can happen with a copied
              label or legitimate rechecks.
            </p>
          )}
          <p>Registry evidence cannot establish the physical contents or safety of a medicine.</p>
          <div className="row">
            <button className="primary" onClick={() => scan(id)}>
              Recheck
            </button>
            <button
              onClick={() => {
                set('');
                update(null);
              }}
            >
              Scan another
            </button>
            <button onClick={() => show('report', { id })}>Report issue</button>
          </div>
          {p && (
            <>
              <h3>Pack history</h3>
              <Events list={result.events} />
            </>
          )}
        </>
      )}
    </>
  );
}
function Report() {
  const {
    modal: { id },
    toast,
    show,
    refresh,
    error,
  } = ctx();
  return (
    <>
      <h2>Report an issue</h2>
      <p>{id} · The registry admin can review this report.</p>
      <Form
        label="Submit report"
        onSubmit={async (f) => {
          try {
            await api('report', { id, ...f });
            refresh();
            show(null);
            toast('Report saved for review');
          } catch (e) {
            error(e.message);
          }
        }}
      >
        <label>
          Reason
          <select name="kind">
            {['Damaged seal', 'Label mismatch', 'Possible code copy', 'Unexpected shipment'].map(
              (x) => (
                <option key={x}>{x}</option>
              ),
            )}
          </select>
        </label>
      </Form>
    </>
  );
}
createRoot(document.getElementById('root')).render(<App />);

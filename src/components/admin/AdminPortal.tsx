import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Circle,
  Download,
  FileText,
  History,
  IndianRupee,
  Layers,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Package,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { auth, authFetch, logOut, signInWithGoogle } from '../../lib/firebase.ts';
import { BrandMark } from '../BrandMark.tsx';
import { CatalogMetaModule, CmsLegalModule, GovernanceModule, MediaBulkModule, PricingModule } from './AdminModules.tsx';

interface AdminUser {
  id: number;
  email: string;
  displayName: string;
  role: 'SUPER_ADMIN' | 'COMPANY_OWNER' | 'EMPLOYEE';
}

interface AdminProduct {
  id: number;
  sku: string;
  nameEn: string;
  nameMr: string;
  categoryId: number;
  categoryName?: string;
  purity: string;
  stockQuantity: number;
  lowStockThreshold: number;
  basePriceInr: string | null;
  makingChargesInr?: string | null;
  gemstoneChargesInr?: string | null;
  taxRatePercent?: string;
  discountPercent?: string;
  weightGrams?: string | null;
  status: string;
  approvalStatus: string;
  deletionRequested: boolean;
  isFeatured: boolean;
  isNewArrival: boolean;
  descriptionEn: string;
  descriptionMr?: string;
  materials: string;
  dimensions: string;
  color: string;
  size: string;
  seoTitle?: string;
  seoDescription?: string;
  images: string[];
}

interface SetupChecklistItem {
  id: string;
  label: string;
  done: boolean;
  tab: AdminTab;
}

interface ProductRevision {
  id: number;
  action: string;
  previousValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  changedByEmail: string;
  approvalStatus: string;
  note: string;
  createdAt: string;
}

type AdminTab =
  | 'overview'
  | 'products'
  | 'catalogMeta'
  | 'approvals'
  | 'enquiries'
  | 'media'
  | 'pricing'
  | 'cms'
  | 'governance';

const ENQUIRY_STATUSES = [
  'NEW',
  'UNDER_REVIEW',
  'QUOTATION_PREPARED',
  'CUSTOMER_CONFIRMATION',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
];

export function AdminPortal() {
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [authError, setAuthError] = useState('');
  const [tab, setTab] = useState<AdminTab>('overview');
  const [toast, setToast] = useState<{ msg: string; tone: 'ok' | 'err' } | null>(null);

  const [stats, setStats] = useState<Record<string, number>>({});
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [archived, setArchived] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<Array<{ id: number; nameEn: string }>>([]);
  const [enquiries, setEnquiries] = useState<Array<{ id: number; referenceNumber: string; type: string; customerName: string; customerPhone: string; customerEmail: string; preferredDesign: string; status: string; internalNotes: string; createdAt: string }>>([]);
  const [appointments, setAppointments] = useState<Array<{ id: number; referenceNumber: string; customerName: string; customerPhone: string; preferredDate: string; preferredTime: string; purpose: string; status: string }>>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<Partial<AdminProduct> | null>(null);
  const [checklist, setChecklist] = useState<SetupChecklistItem[]>([]);
  const [apiFeedConfigured, setApiFeedConfigured] = useState(false);
  const [mediaAssets, setMediaAssets] = useState<Array<{ id: number; url: string; originalName: string; skuHint: string }>>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [uploadingProdImg, setUploadingProdImg] = useState(false);
  const [historyTarget, setHistoryTarget] = useState<{ id: number; sku: string; nameEn: string } | null>(null);
  const [historyRows, setHistoryRows] = useState<ProductRevision[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const notify = (msg: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ msg, tone });
    window.setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    document.title = 'SNEHRA Administration';
    const meta = document.querySelector('meta[name="robots"]') || document.createElement('meta');
    meta.setAttribute('name', 'robots');
    meta.setAttribute('content', 'noindex, nofollow');
    if (!meta.parentElement) document.head.appendChild(meta);

    return onAuthStateChanged(auth, async (u) => {
      setFbUser(u);
      setAuthError('');
      if (u) {
        try {
          const res = await authFetch('/api/admin/me');
          const data = await res.json();
          if (!res.ok) {
            setAdminUser(null);
            setAuthError(data.error || 'Access denied.');
          } else {
            setAdminUser(data.user);
          }
        } catch {
          setAuthError('Unable to verify session with server.');
        }
      } else {
        setAdminUser(null);
      }
      setAuthReady(true);
    });
  }, []);

  const loadData = async () => {
    if (!adminUser) return;
    const [ov, pr, ar, cat, enq, apt, chk] = await Promise.all([
      authFetch('/api/admin/overview'),
      authFetch('/api/admin/products'),
      authFetch('/api/admin/products?archived=true'),
      authFetch('/api/admin/categories'),
      authFetch('/api/admin/enquiries'),
      authFetch('/api/admin/appointments'),
      authFetch('/api/admin/setup-checklist'),
    ]);
    if (ov.ok) setStats((await ov.json()).stats ?? {});
    if (pr.ok) setProducts((await pr.json()).products ?? []);
    if (ar.ok) setArchived((await ar.json()).products ?? []);
    if (cat.ok) setCategories((await cat.json()).categories ?? []);
    if (enq.ok) setEnquiries((await enq.json()).enquiries ?? []);
    if (apt.ok) setAppointments((await apt.json()).appointments ?? []);
    if (chk.ok) {
      const cData = await chk.json();
      setChecklist(cData.items ?? []);
      setApiFeedConfigured(Boolean(cData.apiFeedConfigured));
    }
  };

  const openMediaPicker = async () => {
    setPickerOpen((prev) => !prev);
    const res = await authFetch('/api/admin/media');
    if (res.ok) setMediaAssets((await res.json()).assets ?? []);
  };

  const uploadProductImages = async (files: FileList | null) => {
    if (!files || files.length === 0 || !editing) return;
    setUploadingProdImg(true);
    try {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append('files', f));
      const res = await authFetch('/api/admin/media/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      const urls = (data.assets as Array<{ url: string }>).map((a) => a.url);
      setEditing((prev) => prev ? { ...prev, images: Array.from(new Set([...(prev.images ?? []), ...urls])) } : prev);
      notify(`Attached ${urls.length} image(s).`);
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Image upload failed.', 'err');
    } finally {
      setUploadingProdImg(false);
    }
  };

  const moveImage = (index: number, delta: -1 | 1) => {
    setEditing((prev) => {
      if (!prev) return prev;
      const list = [...(prev.images ?? [])];
      const target = index + delta;
      if (target < 0 || target >= list.length) return prev;
      const [item] = list.splice(index, 1);
      list.splice(target, 0, item);
      return { ...prev, images: list };
    });
  };

  const openProductHistory = async (p: AdminProduct) => {
    setHistoryTarget({ id: p.id, sku: p.sku, nameEn: p.nameEn });
    setHistoryLoading(true);
    try {
      const res = await authFetch(`/api/admin/products/${p.id}/revisions`);
      if (res.ok) setHistoryRows((await res.json()).revisions ?? []);
      else setHistoryRows([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (adminUser) loadData();
  }, [adminUser]);

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in cancelled or blocked.');
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center text-sm">
        Checking session...
      </div>
    );
  }

  if (!fbUser || !adminUser) {
    return (
      <div className="min-h-screen bg-[#0C0B09] text-[#F5F1E8] flex items-center justify-center px-6">
        <div className="max-w-md w-full border border-[#2A251D] bg-[#14120F] rounded-2xl p-8">
          <div className="flex items-center gap-3 mb-6">
            <BrandMark className="w-8 h-8" />
            <div>
              <h1 className="font-serif text-2xl tracking-[0.18em]">SNEHRA</h1>
              <p className="text-xs text-[#AFA696]">Private Administration Portal</p>
            </div>
          </div>

          {authError && (
            <div role="alert" className="mb-4 p-3 text-xs bg-red-950/60 border border-red-800/60 text-red-200 rounded-lg">
              {authError}
            </div>
          )}

          <p className="text-xs text-[#AFA696] leading-relaxed mb-6">
            Access is restricted to authorised SNEHRA accounts. Sign in with your verified Google account.
          </p>

          <button
            type="button"
            onClick={handleSignIn}
            className="w-full py-3 px-5 text-sm font-medium bg-[#C6A15B] text-[#0C0B09] rounded-lg hover:bg-[#DCC082] transition-colors cursor-pointer"
          >
            Continue with Google
          </button>
          {fbUser && (
            <button
              type="button"
              onClick={() => logOut()}
              className="mt-3 w-full py-2 text-xs text-[#AFA696] hover:text-[#F5F1E8] cursor-pointer"
            >
              Sign out ({fbUser.email})
            </button>
          )}
        </div>
      </div>
    );
  }

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const isNew = !editing.id;
    const res = await authFetch(isNew ? '/api/admin/products' : `/api/admin/products/${editing.id}`, {
      method: isNew ? 'POST' : 'PUT',
      body: JSON.stringify({
        sku: editing.sku,
        nameEn: editing.nameEn,
        nameMr: editing.nameMr ?? '',
        categoryId: editing.categoryId ?? categories[0]?.id ?? 1,
        descriptionEn: editing.descriptionEn ?? '',
        descriptionMr: editing.descriptionMr ?? '',
        materials: editing.materials ?? '',
        dimensions: editing.dimensions ?? '',
        weightGrams: editing.weightGrams || null,
        purity: editing.purity ?? '22K',
        color: editing.color ?? 'Yellow Gold',
        size: editing.size ?? 'Standard',
        basePriceInr: editing.basePriceInr || null,
        makingChargesInr: editing.makingChargesInr || null,
        gemstoneChargesInr: editing.gemstoneChargesInr || null,
        taxRatePercent: editing.taxRatePercent ?? '3.00',
        discountPercent: editing.discountPercent ?? '0.00',
        stockQuantity: Number(editing.stockQuantity ?? 0),
        lowStockThreshold: Number(editing.lowStockThreshold ?? 2),
        isFeatured: Boolean(editing.isFeatured),
        isNewArrival: Boolean(editing.isNewArrival),
        status: editing.status ?? 'DRAFT',
        seoTitle: editing.seoTitle ?? '',
        seoDescription: editing.seoDescription ?? '',
        images: editing.images ?? [],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'Could not save product.', 'err');
      return;
    }
    notify(adminUser.role === 'EMPLOYEE' ? 'Submitted for owner approval.' : 'Product saved.');
    setEditing(null);
    loadData();
  };

  const approveProduct = async (id: number, decision: 'APPROVE' | 'REJECT') => {
    const res = await authFetch(`/api/admin/products/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    });
    if (res.ok) {
      notify(decision === 'APPROVE' ? 'Approved and published.' : 'Changes rejected.');
      loadData();
    } else notify('Approval action failed.', 'err');
  };

  const archiveProduct = async (id: number) => {
    const res = await authFetch(`/api/admin/products/${id}/archive`, { method: 'POST' });
    const data = await res.json();
    if (res.ok) {
      notify(data.message || 'Product archived.');
      loadData();
    }
  };

  const restoreProduct = async (id: number) => {
    const res = await authFetch(`/api/admin/products/${id}/restore`, { method: 'POST' });
    if (res.ok) { notify('Product restored to draft.'); loadData(); }
  };

  const deleteForever = async (id: number) => {
    const res = await authFetch(`/api/admin/products/${id}`, { method: 'DELETE' });
    if (res.ok) { notify('Product permanently deleted.'); loadData(); }
  };

  const updateEnquiryStatus = async (id: number, status: string) => {
    const res = await authFetch(`/api/admin/enquiries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok) { notify(`Status updated to ${status}.`); loadData(); }
  };

  const updateAppointmentStatus = async (id: number, status: string) => {
    const res = await authFetch(`/api/admin/appointments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok) { notify(`Appointment → ${status}.`); loadData(); }
  };

  const exportEnquiriesCsv = async () => {
    const res = await authFetch('/api/admin/enquiries/export');
    if (!res.ok) { notify('Export not permitted.', 'err'); return; }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'snehra-enquiries.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard; roles: AdminUser['role'][] }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard, roles: ['SUPER_ADMIN', 'COMPANY_OWNER', 'EMPLOYEE'] },
    { id: 'products', label: 'Products & Stock', icon: Package, roles: ['SUPER_ADMIN', 'COMPANY_OWNER', 'EMPLOYEE'] },
    { id: 'catalogMeta', label: 'Categories, Studios & Offers', icon: Layers, roles: ['SUPER_ADMIN', 'COMPANY_OWNER'] },
    { id: 'approvals', label: `Approvals (${stats.pendingApprovals ?? 0})`, icon: Check, roles: ['SUPER_ADMIN', 'COMPANY_OWNER'] },
    { id: 'enquiries', label: 'Enquiries & Visits', icon: MessageSquare, roles: ['SUPER_ADMIN', 'COMPANY_OWNER', 'EMPLOYEE'] },
    { id: 'media', label: 'Media & Bulk Import', icon: Upload, roles: ['SUPER_ADMIN', 'COMPANY_OWNER', 'EMPLOYEE'] },
    { id: 'pricing', label: 'Rates & Pricing', icon: IndianRupee, roles: ['SUPER_ADMIN', 'COMPANY_OWNER'] },
    { id: 'cms', label: 'Website & Legal', icon: FileText, roles: ['SUPER_ADMIN', 'COMPANY_OWNER'] },
    { id: 'governance', label: 'Team, Audit & Backups', icon: ShieldCheck, roles: ['SUPER_ADMIN'] },
  ];

  const pendingProducts = products.filter((p) => p.approvalStatus === 'PENDING' || p.deletionRequested);
  const displayedProducts = showArchived ? archived : products;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-[#0C0B09] text-[#E5DFD3] flex flex-col shrink-0 border-b lg:border-b-0 lg:border-r border-[#27231D]">
        <div className="p-6 flex items-center gap-3 border-b border-[#221E18]">
          <BrandMark className="w-6 h-6" />
          <div>
            <p className="font-serif text-lg tracking-[0.2em] text-[#F5F1E8]">SNEHRA</p>
            <p className="text-[11px] text-[#AFA696]">{adminUser.role.replace('_', ' ')}</p>
          </div>
        </div>
        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
          {navItems
            .filter((n) => n.roles.includes(adminUser.role))
            .map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'bg-[#C6A15B] text-[#0C0B09]' : 'text-[#CFC6B6] hover:bg-[#1C1914]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
        </nav>
        <div className="mt-auto p-4 border-t border-[#221E18] flex items-center justify-between gap-2 text-xs">
          <span className="truncate text-[#AFA696]">{adminUser.email}</span>
          <button
            type="button"
            aria-label="Sign out"
            onClick={() => logOut()}
            className="p-1.5 text-[#CFC6B6] hover:text-[#F5F1E8] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 lg:p-10 max-w-[1400px] w-full">
        {toast && (
          <div
            role="status"
            className={`fixed top-5 right-5 z-50 px-4 py-2.5 text-xs font-medium rounded-lg shadow-lg ${
              toast.tone === 'err' ? 'bg-red-700 text-white' : 'bg-slate-900 text-white'
            }`}
          >
            {toast.msg}
          </div>
        )}

        <header className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-slate-200">
          <div>
            <p className="text-xs text-slate-500">Administration / {navItems.find((n) => n.id === tab)?.label}</p>
            <h1 className="text-2xl font-sans font-semibold text-slate-900 mt-0.5">
              {navItems.find((n) => n.id === tab)?.label}
            </h1>
          </div>
          {tab === 'products' && (
            <button
              type="button"
              onClick={() =>
                setEditing({
                  sku: '',
                  nameEn: '',
                  categoryId: categories[0]?.id ?? 1,
                  purity: '22K',
                  stockQuantity: 1,
                  lowStockThreshold: 2,
                  status: 'DRAFT',
                  images: [],
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Product
            </button>
          )}
        </header>

        {tab === 'overview' && (
          <div className="space-y-8">
            {checklist.length > 0 && (
              <section className="bg-amber-50/70 border border-amber-200 rounded-xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <h2 className="text-sm font-semibold text-amber-950">
                      Launch Readiness Checklist ({checklist.filter((i) => i.done).length} / {checklist.length})
                    </h2>
                    <p className="text-xs text-amber-900/80 mt-0.5">
                      Complete verified business details before commercial launch. Bullion API feed: {apiFeedConfigured ? 'Configured' : 'Not configured (manual verified mode)'}.
                    </p>
                  </div>
                </div>
                <div className="divide-y divide-amber-200/70">
                  {checklist.map((item) => {
                    const allowed = navItems.some((n) => n.id === item.tab && n.roles.includes(adminUser.role));
                    return (
                      <div key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2.5">
                          {item.done ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                          ) : (
                            <Circle className="w-4 h-4 text-amber-700 shrink-0" />
                          )}
                          <span className={item.done ? 'line-through text-slate-500' : 'text-amber-950 font-medium'}>
                            {item.label}
                          </span>
                        </div>
                        {!item.done && allowed && (
                          <button
                            type="button"
                            onClick={() => setTab(item.tab)}
                            className="px-3 py-1 bg-white border border-amber-300 text-amber-950 rounded-lg hover:bg-amber-100 whitespace-nowrap cursor-pointer"
                          >
                            Open
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Active Catalogue', value: stats.totalProducts ?? 0 },
                { label: 'Published Live', value: stats.publishedProducts ?? 0 },
                { label: 'Pending Approvals', value: stats.pendingApprovals ?? 0 },
                { label: 'Low Stock Alerts', value: stats.lowStockCount ?? 0 },
                { label: 'Customer Enquiries', value: stats.totalEnquiries ?? 0 },
                { label: 'New Appointments', value: stats.pendingAppointments ?? 0 },
                { label: 'Archived Items', value: stats.archivedCount ?? 0 },
              ].map((m) => (
                <div key={m.label} className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">{m.label}</p>
                  <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-900">{m.value}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'products' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex gap-2">
                <button type="button" onClick={() => setShowArchived(false)} className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${!showArchived ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}>Active ({products.length})</button>
                <button type="button" onClick={() => setShowArchived(true)} className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${showArchived ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}>Archived ({archived.length})</button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 pr-3">SKU</th>
                    <th className="py-2.5 pr-3">Name</th>
                    <th className="py-2.5 pr-3">Category</th>
                    <th className="py-2.5 pr-3 text-right">Stock</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 pr-3">Approval</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayedProducts.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-3 pr-3 font-mono">{p.sku}</td>
                      <td className="py-3 pr-3 font-medium text-slate-900">{p.nameEn}</td>
                      <td className="py-3 pr-3 text-slate-600">{p.categoryName}</td>
                      <td className={`py-3 pr-3 text-right font-mono tabular-nums ${p.stockQuantity <= p.lowStockThreshold ? 'text-amber-700 font-semibold' : ''}`}>
                        {p.stockQuantity}
                      </td>
                      <td className="py-3 pr-3">{p.status}</td>
                      <td className="py-3 pr-3">{p.deletionRequested ? 'DELETE_REQ' : p.approvalStatus}</td>
                      <td className="py-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openProductHistory(p)}
                          className="text-slate-600 inline-flex items-center gap-0.5 hover:text-slate-900 cursor-pointer"
                          title="Revision History"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>
                        {!showArchived ? (
                          <>
                            <button type="button" onClick={() => { setPickerOpen(false); setEditing(p); }} className="text-slate-700 underline cursor-pointer">Edit</button>
                            <button type="button" onClick={() => archiveProduct(p.id)} className="text-amber-700 inline-flex items-center gap-0.5 cursor-pointer" title="Archive">
                              <Archive className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          adminUser.role === 'SUPER_ADMIN' && (
                            <>
                              <button type="button" onClick={() => restoreProduct(p.id)} className="text-emerald-700 inline-flex items-center gap-1 cursor-pointer"><RotateCcw className="w-3 h-3" /> Restore</button>
                              <button type="button" onClick={() => deleteForever(p.id)} className="text-red-700 inline-flex items-center gap-1 cursor-pointer"><Trash2 className="w-3 h-3" /></button>
                            </>
                          )
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'approvals' && adminUser.role !== 'EMPLOYEE' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Pending Employee Submissions</h2>
            {pendingProducts.length === 0 ? (
              <p className="text-sm text-slate-500 py-6">No items awaiting approval.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {pendingProducts.map((p) => (
                  <div key={p.id} className="py-4 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="font-medium text-sm text-slate-900">{p.nameEn} <span className="font-mono text-xs text-slate-500">({p.sku})</span></p>
                      <p className="text-xs text-slate-500">{p.deletionRequested ? 'Employee requested archive/deletion' : 'New or edited product awaiting approval'}</p>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => approveProduct(p.id, 'REJECT')} className="px-3 py-1.5 text-xs border border-red-300 text-red-700 rounded-lg cursor-pointer">Reject</button>
                      <button type="button" onClick={() => approveProduct(p.id, 'APPROVE')} className="px-3 py-1.5 text-xs bg-emerald-700 text-white rounded-lg cursor-pointer">Approve & Publish</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'enquiries' && (
          <div className="space-y-8">
            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-slate-900">Customer Enquiries</h2>
                {adminUser.role !== 'EMPLOYEE' && (
                  <button type="button" onClick={exportEnquiriesCsv} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg cursor-pointer">
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </button>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr><th className="py-2 pr-3">Ref</th><th className="py-2 pr-3">Customer</th><th className="py-2 pr-3">Contact</th><th className="py-2 pr-3">Type</th><th className="py-2">Status</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {enquiries.map((eqItem) => (
                      <tr key={eqItem.id}>
                        <td className="py-2.5 pr-3 font-mono">{eqItem.referenceNumber}</td>
                        <td className="py-2.5 pr-3 font-medium">{eqItem.customerName}</td>
                        <td className="py-2.5 pr-3 text-slate-600">{eqItem.customerPhone || eqItem.customerEmail}</td>
                        <td className="py-2.5 pr-3">{eqItem.type}</td>
                        <td className="py-2.5">
                          <select
                            value={eqItem.status}
                            onChange={(e) => updateEnquiryStatus(eqItem.id, e.target.value)}
                            className="px-2 py-1 border border-slate-300 rounded bg-white text-xs"
                          >
                            {ENQUIRY_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </td>
                      </tr>
                    ))}
                    {enquiries.length === 0 && <tr><td colSpan={5} className="py-6 text-slate-500">No enquiries submitted yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="text-base font-semibold text-slate-900 mb-4">Appointment Requests</h2>
              <table className="w-full text-xs text-left">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr><th className="py-2 pr-3">Ref</th><th className="py-2 pr-3">Visitor</th><th className="py-2 pr-3">Date & Time</th><th className="py-2 pr-3">Purpose</th><th className="py-2">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {appointments.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2.5 pr-3 font-mono">{a.referenceNumber}</td>
                      <td className="py-2.5 pr-3">{a.customerName}</td>
                      <td className="py-2.5 pr-3 font-mono">{a.preferredDate} · {a.preferredTime}</td>
                      <td className="py-2.5 pr-3">{a.purpose}</td>
                      <td className="py-2.5">
                        <select value={a.status} onChange={(e) => updateAppointmentStatus(a.id, e.target.value)} className="px-2 py-1 border border-slate-300 rounded text-xs">
                          <option value="NEW">NEW</option>
                          <option value="CONFIRMED">CONFIRMED</option>
                          <option value="COMPLETED">COMPLETED</option>
                          <option value="CANCELLED">CANCELLED</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                  {appointments.length === 0 && <tr><td colSpan={5} className="py-6 text-slate-500">No appointment requests yet.</td></tr>}
                </tbody>
              </table>
            </section>
          </div>
        )}

        {tab === 'catalogMeta' && adminUser.role !== 'EMPLOYEE' && <CatalogMetaModule role={adminUser.role} notify={notify} />}
        {tab === 'media' && <MediaBulkModule role={adminUser.role} notify={notify} />}
        {tab === 'pricing' && adminUser.role !== 'EMPLOYEE' && <PricingModule role={adminUser.role} notify={notify} />}
        {tab === 'cms' && adminUser.role !== 'EMPLOYEE' && <CmsLegalModule role={adminUser.role} notify={notify} />}
        {tab === 'governance' && adminUser.role === 'SUPER_ADMIN' && <GovernanceModule role={adminUser.role} notify={notify} />}
      </main>

      {/* Product Edit Modal */}
      {editing && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={saveProduct} className="bg-white rounded-xl max-w-3xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">{editing.id ? `Edit Product (${editing.sku})` : 'Add Product'}</h2>
              <button type="button" onClick={() => { setEditing(null); setPickerOpen(false); }} className="p-1 text-slate-500 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            {/* Product Images: Direct Upload + Media Library Picker + Reorder */}
            <div className="space-y-3 border-b border-slate-200 pb-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-800">Product Images ({(editing.images ?? []).length})</span>
                <div className="flex gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium bg-slate-900 text-white rounded-lg cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingProdImg ? 'Uploading...' : 'Upload Image(s)'}
                    <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => uploadProductImages(e.target.files)} />
                  </label>
                  <button
                    type="button"
                    onClick={openMediaPicker}
                    className="px-3 py-1.5 font-medium border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    {pickerOpen ? 'Hide Library' : 'Pick from Library'}
                  </button>
                </div>
              </div>

              {(editing.images ?? []).length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
                  {(editing.images ?? []).map((url, idx) => (
                    <div key={`${url}-${idx}`} className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
                      <img src={url} alt={`Product ${idx + 1}`} className="w-full aspect-square object-cover" referrerPolicy="no-referrer" />
                      <div className="flex items-center justify-between px-1.5 py-1 bg-white border-t border-slate-100">
                        <div className="flex gap-1">
                          <button type="button" disabled={idx === 0} onClick={() => moveImage(idx, -1)} className="p-0.5 text-slate-600 disabled:opacity-30 cursor-pointer" title="Move left"><ArrowLeft className="w-3 h-3" /></button>
                          <button type="button" disabled={idx === (editing.images?.length ?? 0) - 1} onClick={() => moveImage(idx, 1)} className="p-0.5 text-slate-600 disabled:opacity-30 cursor-pointer" title="Move right"><ArrowRight className="w-3 h-3" /></button>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEditing({ ...editing, images: (editing.images ?? []).filter((_, i) => i !== idx) })}
                          className="p-0.5 text-red-700 cursor-pointer"
                          title="Remove image"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {pickerOpen && (
                <div className="border border-slate-200 rounded-lg p-3 bg-slate-50 max-h-48 overflow-y-auto">
                  {mediaAssets.length === 0 ? (
                    <p className="text-slate-500">No media library uploads yet.</p>
                  ) : (
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                      {mediaAssets.map((a) => {
                        const attached = (editing.images ?? []).includes(a.url);
                        return (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => {
                              if (attached) return;
                              setEditing({ ...editing, images: [...(editing.images ?? []), a.url] });
                            }}
                            className={`border rounded overflow-hidden text-left cursor-pointer ${attached ? 'border-emerald-600 opacity-60' : 'border-slate-200 hover:border-slate-900'}`}
                          >
                            <img src={a.url} alt={a.originalName} className="w-full aspect-square object-cover" referrerPolicy="no-referrer" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <label>SKU *<input required value={editing.sku ?? ''} onChange={(e) => setEditing({ ...editing, sku: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
              <label>Category<select value={editing.categoryId ?? categories[0]?.id ?? 1} onChange={(e) => setEditing({ ...editing, categoryId: Number(e.target.value) })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg">{categories.map((c) => <option key={c.id} value={c.id}>{c.nameEn}</option>)}</select></label>
              <label>Purity<input value={editing.purity ?? '22K'} onChange={(e) => setEditing({ ...editing, purity: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
              <label className="md:col-span-2">English Name *<input required value={editing.nameEn ?? ''} onChange={(e) => setEditing({ ...editing, nameEn: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
              <label>Marathi Name<input value={editing.nameMr ?? ''} onChange={(e) => setEditing({ ...editing, nameMr: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
              <label>Materials<input value={editing.materials ?? ''} onChange={(e) => setEditing({ ...editing, materials: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
              <label>Dimensions<input value={editing.dimensions ?? ''} onChange={(e) => setEditing({ ...editing, dimensions: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
              <label>Weight (grams)<input type="number" step="0.01" value={editing.weightGrams ?? ''} onChange={(e) => setEditing({ ...editing, weightGrams: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
              <label>Color / Tone<input value={editing.color ?? 'Yellow Gold'} onChange={(e) => setEditing({ ...editing, color: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
              <label>Size<input value={editing.size ?? 'Standard'} onChange={(e) => setEditing({ ...editing, size: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
              <label>Stock Qty<input type="number" min={0} value={editing.stockQuantity ?? 0} onChange={(e) => setEditing({ ...editing, stockQuantity: Number(e.target.value) })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>

              {adminUser.role !== 'EMPLOYEE' && (
                <>
                  <label>Verified Base Price (INR)<input type="number" step="0.01" placeholder="Blank = On Enquiry" value={editing.basePriceInr ?? ''} onChange={(e) => setEditing({ ...editing, basePriceInr: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
                  <label>Making Charges (INR)<input type="number" step="0.01" value={editing.makingChargesInr ?? ''} onChange={(e) => setEditing({ ...editing, makingChargesInr: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
                  <label>Gemstone Charges (INR)<input type="number" step="0.01" value={editing.gemstoneChargesInr ?? ''} onChange={(e) => setEditing({ ...editing, gemstoneChargesInr: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
                  <label>GST (%)<input type="number" step="0.01" value={editing.taxRatePercent ?? '3.00'} onChange={(e) => setEditing({ ...editing, taxRatePercent: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
                  <label>Discount (%)<input type="number" step="0.01" value={editing.discountPercent ?? '0.00'} onChange={(e) => setEditing({ ...editing, discountPercent: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
                  <label>Status<select value={editing.status ?? 'DRAFT'} onChange={(e) => setEditing({ ...editing, status: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg"><option value="DRAFT">DRAFT</option><option value="PUBLISHED">PUBLISHED</option></select></label>
                </>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <label>Description (EN)<textarea rows={3} value={editing.descriptionEn ?? ''} onChange={(e) => setEditing({ ...editing, descriptionEn: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
              <label>Description (MR)<textarea rows={3} value={editing.descriptionMr ?? ''} onChange={(e) => setEditing({ ...editing, descriptionMr: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
              <label>SEO Title<input value={editing.seoTitle ?? ''} onChange={(e) => setEditing({ ...editing, seoTitle: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
              <label>SEO Description<input value={editing.seoDescription ?? ''} onChange={(e) => setEditing({ ...editing, seoDescription: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
            </div>

            <div className="flex gap-5 text-xs">
              <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(editing.isFeatured)} onChange={(e) => setEditing({ ...editing, isFeatured: e.target.checked })} /> Featured</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(editing.isNewArrival)} onChange={(e) => setEditing({ ...editing, isNewArrival: e.target.checked })} /> New Arrival</label>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onClick={() => { setEditing(null); setPickerOpen(false); }} className="px-4 py-2 text-xs border border-slate-300 rounded-lg cursor-pointer">Cancel</button>
              <button type="submit" className="px-5 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg cursor-pointer">
                {adminUser.role === 'EMPLOYEE' ? 'Submit for Approval' : 'Save Product'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Product Revision History Diff Viewer Modal */}
      {historyTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-3xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Revision History</h2>
                <p className="text-xs text-slate-500 font-mono">{historyTarget.sku} · {historyTarget.nameEn}</p>
              </div>
              <button type="button" onClick={() => setHistoryTarget(null)} className="p-1 text-slate-500 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            {historyLoading ? (
              <p className="text-xs text-slate-500 py-8 text-center">Loading revision history...</p>
            ) : historyRows.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No revision entries recorded for this product yet.</p>
            ) : (
              <div className="space-y-4">
                {historyRows.map((rev) => {
                  const prevObj = rev.previousValues ?? {};
                  const nextObj = rev.newValues ?? {};
                  const ignoreKeys = new Set(['updatedAt', 'createdAt', 'updatedById', 'approvedById', 'pendingChanges']);
                  const changedKeys = Array.from(new Set([...Object.keys(nextObj)])).filter((k) => {
                    if (ignoreKeys.has(k)) return false;
                    return JSON.stringify(prevObj[k]) !== JSON.stringify(nextObj[k]);
                  });
                  return (
                    <div key={rev.id} className="border border-slate-200 rounded-lg p-4 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-slate-900">
                          {rev.action} · <span className="font-normal text-slate-600">{rev.approvalStatus}</span>
                        </p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {rev.changedByEmail} · {new Date(rev.createdAt).toLocaleString()}
                        </p>
                      </div>
                      {rev.note && <p className="text-slate-600">{rev.note}</p>}
                      {changedKeys.length > 0 && (
                        <div className="overflow-x-auto pt-2 border-t border-slate-100">
                          <table className="w-full text-left text-[11px]">
                            <thead className="text-slate-500">
                              <tr>
                                <th className="py-1 pr-3">Field</th>
                                <th className="py-1 pr-3">Previous</th>
                                <th className="py-1">New</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {changedKeys.map((k) => (
                                <tr key={k}>
                                  <td className="py-1.5 pr-3 font-mono text-slate-700 align-top">{k}</td>
                                  <td className="py-1.5 pr-3 text-red-700/90 align-top break-all">
                                    {prevObj[k] === undefined || prevObj[k] === null || prevObj[k] === '' ? '—' : typeof prevObj[k] === 'object' ? JSON.stringify(prevObj[k]) : String(prevObj[k])}
                                  </td>
                                  <td className="py-1.5 text-emerald-800 align-top break-all">
                                    {nextObj[k] === undefined || nextObj[k] === null || nextObj[k] === '' ? '—' : typeof nextObj[k] === 'object' ? JSON.stringify(nextObj[k]) : String(nextObj[k])}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

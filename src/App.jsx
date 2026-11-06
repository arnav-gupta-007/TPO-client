import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  Navigate,
  Link,
  NavLink,
  Route,
  Routes,
  useNavigate,
  useParams,
  useLocation,
} from "react-router-dom";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  BookOpen,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  CalendarPlus,
  ChevronDown,
  CircleHelp,
  Download,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Moon,
  Upload,
  Users,
  X,
} from "lucide-react";
import {
  useDashboardQuery,
  useStudentsQuery,
  useOrganizationsQuery,
  useOffersQuery,
  useUpdateOfferStatusMutation,
  useDrivesQuery,
  useCreateStudentMutation,
  useUpdateStudentMutation,
  useArchiveStudentsMutation,
  useDeleteStudentMutation,
  useImportStudentsMutation,
} from "./app/store.js";
import { api } from "./services/api.js";
import {
  accessExpiryMs,
  clearSession,
  hasActiveSession,
  sessionExpiryMs,
  SESSION_EXPIRED_EVENT,
} from "./services/session.js";
import Toast from "./components/Toast.jsx";
import { getDriveStatus, getDriveStatusLabel } from "./utils/driveStatus.js";
const RecruitmentPage = lazy(() => import("./pages/RecruitmentPage.jsx"));
const AnalyticsPage = lazy(() => import("./pages/AnalyticsPage.jsx"));
const OrganizationsPage = lazy(() => import("./pages/OrganizationsPage.jsx"));
const BulkUploadsPage = lazy(() => import("./pages/BulkUploadsPage.jsx"));
const CourseSummary = lazy(() => import("./pages/CourseSummary.jsx"));
const TeamPage = lazy(() => import("./pages/TeamPage.jsx"));
const SettingsPage = lazy(() => import("./pages/SettingsPage.jsx"));

const nav = [
  { label: "Dashboard", to: "/", icon: LayoutDashboard },
  { label: "Students", to: "/students", icon: GraduationCap },
  { label: "Placements & offers", to: "/offers", icon: BriefcaseBusiness },
  { label: "Organizations", to: "/organizations", icon: Building2 },
  { label: "Recruitment", to: "/recruitment", icon: Activity },
  { label: "Analytics", to: "/analytics", icon: FileSpreadsheet },
  { label: "Bulk uploads", to: "/bulk-uploads", icon: Upload },
  { label: "Team & permissions", to: "/team", icon: ShieldCheck },
];

function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [theme, setTheme] = useState(() =>
    localStorage.getItem("placement_theme") === "dark" ? "dark" : "light",
  );
  const [signedIn, setSignedIn] = useState(hasActiveSession());
  const [user, setUser] = useState(() =>
    JSON.parse(localStorage.getItem("placement_user") || "{}"),
  );
  const location = useLocation();
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("placement_theme", theme);
  }, [theme]);
  const signOut = async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      clearSession();
      setSidebarOpen(false);
      setUserMenuOpen(false);
      setUser({});
      setSignedIn(false);
    }
  };
  useEffect(() => {
    if (!signedIn) return undefined;
    let timer;
    let refreshing = false;
    const expire = () => {
      void signOut();
    };
    const scheduleSessionCheck = async () => {
      const sessionEndsAt = sessionExpiryMs();
      if (!sessionEndsAt || sessionEndsAt <= Date.now()) {
        expire();
        return;
      }
      const accessEndsAt = accessExpiryMs();
      if (!accessEndsAt || accessEndsAt <= Date.now() + 60_000) {
        if (refreshing) return;
        refreshing = true;
        try {
          const { data } = await api.post("/auth/refresh", {
            refreshToken: localStorage.getItem("placement_refresh_token"),
            sessionExpiresAt: Math.floor(sessionEndsAt / 1000),
          });
          localStorage.setItem("placement_access_token", data.data.accessToken);
          localStorage.setItem(
            "placement_refresh_token",
            data.data.refreshToken,
          );
          localStorage.setItem(
            "placement_expires_at",
            String(data.data.expiresAt),
          );
        } catch {
          expire();
          return;
        } finally {
          refreshing = false;
        }
      }
      const remainingSession = sessionEndsAt - Date.now();
      const remainingAccess = accessExpiryMs() - Date.now() - 60_000;
      timer = window.setTimeout(
        scheduleSessionCheck,
        Math.max(
          1000,
          Math.min(remainingSession, remainingAccess, 2_147_000_000),
        ),
      );
    };
    void scheduleSessionCheck();
    window.addEventListener(SESSION_EXPIRED_EVENT, expire);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(SESSION_EXPIRED_EVENT, expire);
    };
  }, [signedIn]);
  const current =
    nav.find((item) => item.to === location.pathname)?.label ||
    (location.pathname.startsWith("/recruitment/drives/")
      ? "Recruitment"
      : location.pathname.startsWith("/students/")
        ? "Students"
        : location.pathname.startsWith("/organizations/")
          ? "Organizations"
          : "Settings");
  if (!signedIn)
    return (
      <Login
        onSignedIn={(nextUser) => {
          setSidebarOpen(false);
          setUserMenuOpen(false);
          setUser(nextUser);
          setSignedIn(true);
        }}
      />
    );
  const allowedNav = nav.filter(
    (item) =>
      (item.to === "/" &&
        (user.role === "admin" ||
          user.permissions?.includes("analytics:read"))) ||
      item.to !== "/" &&
      (item.to === "/bulk-uploads" || item.to === "/team"
        ? user.role === "admin"
        : user.role === "admin" ||
          user.permissions?.includes(
            `${item.to === "/students" ? "students" : item.to === "/offers" ? "offers" : item.to === "/organizations" ? "organizations" : item.to === "/drives" ? "drives" : item.to === "/analytics" ? "analytics" : item.to === "/team" ? "team" : "recruitment"}:read`,
          )),
  );
  const authorizedPath =
    allowedNav.some((item) => item.to === location.pathname) ||
    (location.pathname.startsWith("/recruitment/drives/") &&
      allowedNav.some((item) => item.to === "/recruitment")) ||
    (location.pathname.startsWith("/students/") &&
      allowedNav.some((item) => item.to === "/students")) ||
    (location.pathname.startsWith("/organizations/") &&
      allowedNav.some((item) => item.to === "/organizations")) ||
    location.pathname === "/settings";
  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <img src="/pimr-logo.jpg" alt="PIMR Logo" />
          </div>
          <div className="brand-copy">
            <strong>PIMR Placement</strong>
            <small>PLACEMENT CELL</small>
          </div>
          <button
            className="mobile-close icon-btn"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={17} />
          </button>
        </div>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {allowedNav.map(({ label, to, icon: Icon }) => (
            <div className="side-nav-entry" key={to}>
              <NavLink
                to={to}
                end={to === "/"}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `nav-link ${isActive ? "active" : ""}`
                }
              >
                <Icon size={17} />
                <span>{label}</span>
                {label === "Team & permissions" && (
                  <span className="nav-lock">
                    <ShieldCheck size={13} />
                  </span>
                )}
              </NavLink>
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-image-slot">
            <img src="/Black%20logo.png" alt="Kommon School" />
          </div>
        </div>
      </aside>
      {sidebarOpen && (
        <button
          aria-label="Close navigation overlay"
          className="mobile-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-btn mobile-menu"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={19} />
            </button>
            <span className="breadcrumb-muted">PIMR Gwalior</span>
            <span className="breadcrumb-slash">/</span>
            <span>{current}</span>
          </div>
          <div className="topbar-actions">
            <button
              className="theme-toggle"
              type="button"
              onClick={() =>
                setTheme((current) => (current === "dark" ? "light" : "dark"))
              }
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            >
              {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <div
              className="top-user-menu"
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget))
                  setUserMenuOpen(false);
              }}
            >
              <button
                type="button"
                className="top-avatar"
                title="Account menu"
                aria-label="Open account menu"
                aria-haspopup="menu"
                aria-expanded={userMenuOpen}
                onClick={() => setUserMenuOpen((open) => !open)}
              >
                {(user.name || "PT")
                  .split(" ")
                  .map((x) => x[0])
                  .slice(0, 2)
                  .join("")}
              </button>
              {userMenuOpen && (
                <div className="user-menu" role="menu">
                  <NavLink
                    to="/settings"
                    role="menuitem"
                    onClick={() => setUserMenuOpen(false)}
                  >
                    <Settings size={15} /> Settings
                  </NavLink>
                  <button type="button" role="menuitem" onClick={signOut}>
                    <LogOut size={15} /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <div className="page-content">
          {authorizedPath ? (
            <Suspense
              fallback={<div className="loading-box">Loading workspace…</div>}
            >
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route
                  path="/students"
                  element={<DataPage type="students" />}
                />
                <Route
                  path="/students/:studentId"
                  element={<DataPage type="students" />}
                />
                <Route path="/offers" element={<DataPage type="offers" />} />
                <Route path="/organizations" element={<OrganizationsPage />} />
                <Route
                  path="/organizations/:organizationId"
                  element={<OrganizationsPage />}
                />
                <Route path="/drives" element={<DataPage type="drives" />} />
                <Route path="/recruitment" element={<RecruitmentPage />} />
                <Route
                  path="/recruitment/drives/:driveId"
                  element={<RecruitmentPage detailOnly />}
                />
                <Route path="/analytics" element={<AnalyticsPage />} />
                <Route path="/bulk-uploads" element={<BulkUploadsPage />} />
                <Route path="/team" element={<TeamPage />} />
                <Route
                  path="/settings"
                  element={<SettingsPage onProfileUpdated={setUser} />}
                />
              </Routes>
            </Suspense>
          ) : (
            <Navigate to={allowedNav[0]?.to || "/settings"} replace />
          )}
        </div>
      </main>
    </div>
  );
}

function Login({ onSignedIn }) {
  const [method, setMethod] = useState("phone");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState("phone");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const finishSignIn = (payload) => {
    localStorage.setItem("placement_access_token", payload.data.accessToken);
    localStorage.setItem("placement_refresh_token", payload.data.refreshToken);
    localStorage.setItem(
      "placement_expires_at",
      String(payload.data.expiresAt),
    );
    localStorage.setItem(
      "placement_session_expires_at",
      String(payload.data.sessionExpiresAt),
    );
    localStorage.setItem("placement_user", JSON.stringify(payload.data.user));
    onSignedIn(payload.data.user);
  };
  const submitPhone = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.post("/auth/otp", { phone });
      setStep("code");
    } catch (err) {
      setError(
        err?.response?.data?.error?.message ||
          "Could not request a code. Check the number and try again.",
      );
    } finally {
      setBusy(false);
    }
  };
  const submitCode = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/auth/verify", { phone, token: code });
      finishSignIn(data);
    } catch (err) {
      setError(
        err?.response?.data?.error?.message || "Could not verify this code.",
      );
    } finally {
      setBusy(false);
    }
  };
  const submitPassword = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/auth/password", { email, password });
      finishSignIn(data);
    } catch (err) {
      setError(
        err?.response?.data?.error?.message ||
          "Could not sign in. Check your email and password.",
      );
    } finally {
      setBusy(false);
    }
  };
  const changeMethod = (next) => {
    setMethod(next);
    setStep("phone");
    setCode("");
    setPassword("");
    setError("");
  };
  const submit =
    method === "password"
      ? submitPassword
      : step === "phone"
        ? submitPhone
        : submitCode;
  return (
    <div className="login-page">
      <section className="login-card">
        <div className="brand-mark login-mark">
          <img src="/color-logo.png" alt="Kommon School" />
        </div>
        <h1>Placement Cell</h1>
        <p>Sign in to manage student placements and campus recruitment.</p>
        <div
          className="auth-methods"
          role="tablist"
          aria-label="Sign-in method"
        >
          <button
            role="tab"
            aria-selected={method === "phone"}
            className={method === "phone" ? "selected" : ""}
            onClick={() => changeMethod("phone")}
            type="button"
          >
            Phone verification
          </button>
          <button
            role="tab"
            aria-selected={method === "password"}
            className={method === "password" ? "selected" : ""}
            onClick={() => changeMethod("password")}
            type="button"
          >
            Email &amp; password
          </button>
        </div>
        <form onSubmit={submit}>
          {method === "password" ? (
            <>
              <label>
                Email address *
                <input
                  autoComplete="username"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="example@college.com"
                />
              </label>
              <label>
                Password *
                <input
                  autoComplete="current-password"
                  type="password"
                  minLength="8"
                  maxLength="256"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                />
              </label>
            </>
          ) : step === "phone" ? (
            <label>
              Registered mobile number *
              <input
                autoComplete="tel"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
              />
              <small>
                Enter the number registered with the placement team, including
                country code.
              </small>
            </label>
          ) : (
            <>
              <label>
                Verification code *
                <input
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="6-digit code"
                />
                <small>Enter the code sent to {phone}.</small>
              </label>
              <button
                type="button"
                className="login-back"
                onClick={() => {
                  setStep("phone");
                  setCode("");
                  setError("");
                }}
              >
                Change mobile number
              </button>
            </>
          )}
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}
          <button
            className="button primary-button login-submit"
            disabled={busy}
          >
            {busy
              ? "Please wait…"
              : method === "password"
                ? "Sign in"
                : step === "phone"
                  ? "Send verification code"
                  : "Verify and sign in"}
          </button>
        </form>
        <div className="login-foot">
          <ShieldCheck size={13} /> Secure staff access
        </div>
      </section>
    </div>
  );
}

function PageHeading({ eyebrow, title, description, action }) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}
function Metric({ label, value, change, good, icon: Icon, foot }) {
  return (
    <article className="metric-card">
      <div className="metric-top">
        <span>{label}</span>
        <span className="metric-icon">
          <Icon size={16} />
        </span>
      </div>
      <div className="metric-value">{value}</div>
      <div className="metric-foot">
        {change && (
          <span className={good ? "trend good" : "trend neutral"}>
            {good ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{" "}
            {change}
          </span>
        )}
        <span>{foot}</span>
      </div>
    </article>
  );
}
function Dashboard() {
  const initialFilters = {
    search: "",
    school: "",
    courseId: "",
    companyId: "",
    hasOffer: "",
    level: "",
    status: "",
    direction: "asc",
    page: 1,
  };
  const [filters, setFilters] = useState(initialFilters);
  const [selected, setSelected] = useState([]);
  const [editing, setEditing] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [importRows, setImportRows] = useState(null);
  const [importMessage, setImportMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [busyExport, setBusyExport] = useState("");
  const fileRef = useRef(null);
  const { data, isLoading, isError } = useDashboardQuery(filters);
  const d = data?.data;
  console.log("wwwww", d);
  const m = d?.metrics;
  const opts = d?.filterOptions;
  const [archiveStudents, { isLoading: archiving }] =
    useArchiveStudentsMutation();
  const [importStudents, { isLoading: importing }] =
    useImportStudentsMutation();
  const setFilter = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value, page: 1 }));
    setSelected([]);
  };
  const resetFilters = () => {
    setFilters(initialFilters);
    setSelected([]);
  };
  const fetchAllRows = async (format) => {
    const { data: response } = await api.get("/analytics/dashboard", {
      params: { ...filters, export: "true", format },
    });
    return response.data.studentPreview.items || [];
  };
  const download = async (format) => {
    setBusyExport(format);
    setImportMessage("");
    try {
      const rows = await fetchAllRows(format);
      const columns = [
        ["serial", "S.No."],
        ["scholarNumber", "Scholar No."],
        ["name", "Student"],
        ["phone", "Phone"],
        ["email", "Email"],
        ["course", "Course"],
        ["specialization", "Specialization"],
        ["status", "Status"],
        ["offerCount", "Offers"],
        ["highestOffer", "Highest Offer (LPA)"],
        ["highestOfferCompany", "Highest Offer Company"],
        ["joined", "Joined"],
      ];
      if (format === "csv") {
        const csv = [
          columns.map((x) => x[1]),
          ...rows.map((row) =>
            columns.map(([key]) =>
              row[key] === true
                ? "Yes"
                : row[key] === false
                  ? "No"
                  : (row[key] ?? ""),
            ),
          ),
        ]
          .map((row) =>
            row
              .map((value) => `"${String(value).replaceAll('"', '""')}"`)
              .join(","),
          )
          .join("\r\n");
        saveFile(
          new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
          `placement-students-${Date.now()}.csv`,
        );
      } else {
        const ExcelJS = (await import("exceljs")).default;
        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet("Students");
        sheet.addRow(columns.map((x) => x[1]));
        rows.forEach((row) =>
          sheet.addRow(
            columns.map(([key]) =>
              row[key] === true
                ? "Yes"
                : row[key] === false
                  ? "No"
                  : (row[key] ?? ""),
            ),
          ),
        );
        sheet.getRow(1).font = { bold: true, color: { argb: "FFE6E9EF" } };
        sheet.getRow(1).fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF191D23" },
        };
        sheet.columns.forEach((column) => (column.width = 22));
        const bytes = await workbook.xlsx.writeBuffer();
        saveFile(
          new Blob([bytes], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          }),
          `placement-students-${Date.now()}.xlsx`,
        );
      }
      setSuccessMessage(`${rows.length} matching student records exported.`);
    } catch (error) {
      setImportMessage(
        error?.response?.data?.error?.message ||
          "Export failed. Please try again.",
      );
    } finally {
      setBusyExport("");
    }
  };
  const downloadTemplate = async () => {
    const ExcelJS = (await import("exceljs")).default;
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Students");
    sheet.addRow([
      "full_name",
      "scholar_number",
      "email",
      "phone",
      "batch",
      "specialization",
      "cgpa",
      "course_id",
    ]);
    sheet.getRow(1).font = { bold: true };
    sheet.columns.forEach((column) => (column.width = 24));
    const instructions = workbook.addWorksheet("Instructions");
    instructions.addRows([
      ["Column", "Requirement"],
      ["full_name", "Required"],
      ["scholar_number", "Required and unique"],
      ["batch", "Optional graduation year"],
      [
        "email, phone, specialization, cgpa, course_id",
        "Optional; course_id must be a valid course UUID",
      ],
    ]);
    instructions.columns.forEach((column) => (column.width = 54));
    const bytes = await workbook.xlsx.writeBuffer();
    saveFile(
      new Blob([bytes], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      "placement-student-import-template.xlsx",
    );
  };
  const readImport = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    setImportMessage("");
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setImportMessage("Choose an Excel file smaller than 10 MB.");
      return;
    }
    try {
      const ExcelJS = (await import("exceljs")).default;
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await file.arrayBuffer());
      const sheet =
        workbook.worksheets.find((item) => item.name === "Students") ||
        workbook.worksheets[0];
      if (!sheet) throw new Error("The workbook has no worksheets.");
      const headers = sheet
        .getRow(1)
        .values.slice(1)
        .map((value) =>
          String(value ?? "")
            .trim()
            .toLowerCase()
            .replace(/[\s.-]+/g, "_"),
        );
      const aliases = {
        name: "full_name",
        full_name: "full_name",
        student_name: "full_name",
        scholar_no: "scholar_number",
        scholar_number: "scholar_number",
        email: "email",
        phone: "phone",
        batch: "batch",
        graduation_year: "batch",
        specialization: "specialization",
        cgpa: "cgpa",
        course_id: "course_id",
      };
      const rows = [];
      sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const item = {};
        headers.forEach((header, index) => {
          const key = aliases[header];
          if (!key) return;
          const cell = row.getCell(index + 1);
          const value = cell.value;
          if (value === null || value === undefined) return;
          item[key] = ["batch", "cgpa"].includes(key)
            ? typeof value === "object"
              ? (value.result ?? value.text)
              : value
            : cell.text;
        });
        if (item.full_name || item.scholar_number) {
          item.full_name = String(item.full_name ?? "").trim();
          item.scholar_number = String(item.scholar_number ?? "").trim();
          item.batch =
            item.batch == null || item.batch === "" ? null : Number(item.batch);
          if (item.cgpa !== undefined) item.cgpa = Number(item.cgpa);
          rows.push(item);
        }
      });
      if (!headers.includes("full_name") && !headers.includes("name"))
        throw new Error(
          "Required column missing: full_name. Download the template for the supported columns.",
        );
      if (
        !headers.includes("scholar_number") &&
        !headers.includes("scholar_no")
      )
        throw new Error("Required column missing: scholar_number.");
      if (rows.length === 0) throw new Error("No student rows were found.");
      if (rows.length > 500)
        throw new Error("Import limit is 500 students per file.");
      setImportRows(rows);
    } catch (error) {
      setImportMessage(
        error.message ||
          "Could not read this workbook. Use an unprotected .xlsx file.",
      );
    }
  };
  const doImport = async () => {
    setImportMessage("");
    try {
      const result = await importStudents(importRows).unwrap();
      setImportRows(null);
      setSuccessMessage(`${result.data.imported} students imported.`);
    } catch (error) {
      setImportMessage(
        error?.data?.error?.details
          ?.map((item) => `Row ${item.row}: ${item.message}`)
          .join(" · ") ||
          error?.data?.error?.message ||
          "Import failed. Correct the file and try again.",
      );
    }
  };
  const archiveSelected = async () => {
    if (
      !selected.length ||
      !window.confirm(
        `Archive ${selected.length} selected student record${selected.length === 1 ? "" : "s"}? Archived records are removed from the active dashboard.`,
      )
    )
      return;
    try {
      const { data: result } = await archiveStudents(selected).unwrap();
      setSelected([]);
      setSuccessMessage(`${result.data.archived} student records archived.`);
    } catch (error) {
      setImportMessage(
        error?.data?.error?.message ||
          "Could not archive the selected records.",
      );
    }
  };
  const metricsCards = [
    ["Total Students", m?.totalStudents, GraduationCap],
    ["Placed (passed final round)", m?.placedStudents, BriefcaseBusiness],
    ["Not Placed", m?.notPlaced, Users],
    [
      "Placement Percentage",
      m?.totalStudents
        ? `${((m.placedStudents / m.totalStudents) * 100).toFixed(1)}%`
        : "0%",
      ArrowUpRight,
    ],
  ];
  return (
    <>
      <PageHeading
        eyebrow="OVERVIEW"
        title="Dashboard"
        description="Placement outcomes, package summaries, and student records."
        action={
          <div className="student-page-actions dashboard-page-actions">
            <button
              className="button primary-button"
              onClick={() => setAddOpen(true)}
            >
              <Plus size={15} /> Add Student
            </button>
            {(JSON.parse(localStorage.getItem("placement_user") || "{}")
              .role === "admin" ||
              JSON.parse(
                localStorage.getItem("placement_user") || "{}",
              ).permissions?.includes("drives:write")) && (
              <Link
                className="button secondary-button"
                to="/recruitment?create=1"
              >
                <CalendarPlus size={15} /> Create drive
              </Link>
            )}
            {JSON.parse(localStorage.getItem("placement_user") || "{}").role ===
              "admin" && (
              <details className="dashboard-more-actions">
                <summary className="button secondary-button">
                  <Upload size={14} /> Bulk uploads <ChevronDown size={14} />
                </summary>
                <div className="dashboard-more-menu">
                  <Link to="/bulk-uploads?type=students">
                    <GraduationCap size={14} /> Bulk students
                  </Link>
                  <Link to="/bulk-uploads?type=organizations">
                    <Building2 size={14} /> Bulk organizations
                  </Link>
                </div>
              </details>
            )}
          </div>
        }
      />
      {isError && (
        <div className="notice">
          <span>Dashboard data could not load.</span> Check API configuration
          and your analytics/student permissions.
        </div>
      )}
      <Toast message={successMessage} onClose={() => setSuccessMessage("")} />
      {importMessage && (
        <div className="notice dashboard-notice">
          <span>{importMessage}</span>
          <button
            className="icon-btn"
            onClick={() => setImportMessage("")}
            aria-label="Dismiss message"
          >
            <X size={14} />
          </button>
        </div>
      )}
      {isLoading ? (
        <div className="loading-box">Loading dashboard data…</div>
      ) : (
        d && (
          <>
            <section
              className="metric-grid dashboard-kpis"
              aria-label="Placement key performance indicators"
            >
              {metricsCards.map(([label, value, icon]) => (
                <Metric
                  key={label}
                  label={label}
                  value={value ?? "—"}
                  icon={icon}
                />
              ))}
            </section>
            <section className="dashboard-grid lower-grid">
              <article className="panel table-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Recent offers</h2>
                    <p>Latest offers for matching students</p>
                  </div>
                  <NavLink to="/offers" className="text-link">
                    View all <ArrowUpRight size={14} />
                  </NavLink>
                </div>
                <OffersPreview offers={d.recentOffers || []} />
              </article>
              <article className="panel drives-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Upcoming drives</h2>
                    <p>Recruitment on your calendar</p>
                  </div>
                  <NavLink to="/recruitment" className="text-link">
                    View all <ArrowUpRight size={14} />
                  </NavLink>
                </div>
                <DrivePreview drives={d.upcomingDrives || []} />
              </article>
            </section>
            <section className="insight-grid">
              <article className="panel insight-panel">
                <PanelTitle
                  title="Package summary"
                  subtitle="Highest CTC per placed student"
                />
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Level</th>
                        <th>Students placed</th>
                        <th>Highest package</th>
                        <th>Student / company</th>
                        <th>Average package</th>
                      </tr>
                    </thead>
                    <tbody>
                      {["UG", "PG"].map((level) => {
                        const item = d.packageSummary?.[level] || {};
                        return (
                          <tr key={level}>
                            <td>
                              <strong>{level}</strong>
                            </td>
                            <td>{item.studentsPlaced ?? 0}</td>
                            <td>{formatLpa(item.highestPackage)}</td>
                            <td>
                              {item.highestStudent
                                ? `${item.highestStudent} – ${item.highestOrganization}`
                                : "—"}
                            </td>
                            <td>{formatLpa(item.averagePackage)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </article>
              <article className="panel insight-panel">
                <PanelTitle
                  title="Highest packages offered by organizations"
                  subtitle="Highest recorded package by organization"
                />
                <div className="package-rank-list">
                  {d.organizationPackages?.length ? (
                    d.organizationPackages.map((item, index) => (
                      <div
                        className="package-rank"
                        key={`${item.organization}-${index}`}
                      >
                        <span className="rank-number">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <strong>{item.organization}</strong>
                        <b>{formatLpa(item.package)}</b>
                      </div>
                    ))
                  ) : (
                    <div className="empty-list">
                      No organization package records.
                    </div>
                  )}
                  {d.organizationPackageExtraCount > 0 && (
                    <span className="more-packages">
                      +{d.organizationPackageExtraCount} more
                    </span>
                  )}
                </div>
              </article>
              <article className="panel insight-panel">
                <PanelTitle
                  title="Placement percentage by department"
                  subtitle="Placed students / total students"
                />
                <div className="school-list">
                  {d.schoolStats?.length ? (
                    d.schoolStats.map((item) => (
                      <div className="school-row" key={item.school}>
                        <span>{item.school}</span>
                        <div className="school-bar">
                          <i style={{ width: `${item.placementRate}%` }} />
                        </div>
                        <strong>
                          {item.placed} / {item.total}
                        </strong>
                      </div>
                    ))
                  ) : (
                    <div className="empty-list">
                      Add department values to courses to see this summary.
                    </div>
                  )}
                </div>
              </article>
              <article className="panel insight-panel">
                <PanelTitle
                  title="Status breakdown"
                  subtitle="Unique students by placement status"
                />
                <div className="status-chart">
                  {d.statusBreakdown?.map((item) => {
                    const max = Math.max(
                      1,
                      ...d.statusBreakdown.map((x) => x.count),
                    );
                    return (
                      <div className="status-chart-row" key={item.key}>
                        <span>{item.label}</span>
                        <div className="status-track">
                          <i
                            style={{ width: `${(item.count / max) * 100}%` }}
                          />
                        </div>
                        <strong>{item.count}</strong>
                      </div>
                    );
                  })}
                </div>
              </article>
              <article className="panel insight-panel">
                <PanelTitle
                  title="UG vs PG comparison"
                  subtitle="Placed students / total students by education level"
                />
                <div className="level-compare">
                  {d.levelComparison
                    ?.filter((item) => ["UG", "PG"].includes(item.level))
                    .map((item) => (
                      <div className="level-compare-row" key={item.level}>
                        <div>
                          <strong>{item.level}</strong>
                          <span>
                            {item.placed} / {item.total}
                          </span>
                        </div>
                        <div className="school-bar">
                          <i
                            style={{
                              width: `${item.total ? (item.placed / item.total) * 100 : 0}%`,
                            }}
                          />
                        </div>
                        <b>
                          {item.total
                            ? `${Math.round((item.placed / item.total) * 100)}%`
                            : "—"}
                        </b>
                      </div>
                    ))}
                </div>
              </article>
            </section>
          </>
        )
      )}
      <footer className="page-footer">
        <span>Placement Cell · PIMR Gwalior</span>
        <span>
          Dashboard values are calculated from active student and offer records.
        </span>
      </footer>
      {(addOpen || editing) && (
        <StudentModal
          key={editing?.id || "new-student"}
          student={editing}
          onClose={() => {
            setAddOpen(false);
            setEditing(null);
          }}
        />
      )}
      {importRows && (
        <ImportPreview
          rows={importRows}
          busy={importing}
          error={importMessage}
          onCancel={() => setImportRows(null)}
          onImport={doImport}
        />
      )}
    </>
  );
}
function saveFile(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function formatLpa(value) {
  return value == null
    ? "—"
    : `${Number(value).toFixed(2).replace(/\.00$/, "")} LPA`;
}
function PanelTitle({ title, subtitle }) {
  return (
    <div className="panel-heading insight-title">
      <div>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
    </div>
  );
}
function ImportPreview({ rows, busy, error, onCancel, onImport }) {
  return (
    <div className="modal-backdrop">
      <section className="modal import-modal" role="dialog" aria-modal="true">
        <div className="modal-heading">
          <div>
            <span className="eyebrow">EXCEL IMPORT PREVIEW</span>
            <h2>Review student rows</h2>
          </div>
          <button
            className="icon-btn"
            onClick={onCancel}
            aria-label="Close import preview"
          >
            <X size={17} />
          </button>
        </div>
        <p className="import-count">
          {rows.length} student rows found. Existing scholar numbers and emails
          are checked by the server.
        </p>
        <div className="table-wrap import-preview-table">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Scholar no.</th>
                <th>Email</th>
                <th>Batch</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 6).map((row, index) => (
                <tr key={`${row.scholar_number}-${index}`}>
                  <td>{row.full_name || "—"}</td>
                  <td>{row.scholar_number || "—"}</td>
                  <td>{row.email || "—"}</td>
                  <td>{row.batch || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length > 6 && (
          <small className="import-remaining">
            Showing first 6 rows; all {rows.length} rows will be submitted.
          </small>
        )}
        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}
        <div className="modal-actions">
          <button className="button secondary-button" onClick={onCancel}>
            Cancel
          </button>
          <button
            className="button primary-button"
            disabled={busy}
            onClick={onImport}
          >
            {busy ? "Importing…" : `Import ${rows.length} students`}
          </button>
        </div>
      </section>
    </div>
  );
}
function EmptyChart() {
  return (
    <div className="empty-chart">
      <span>No placement trend data yet</span>
      <small>
        Import student records and accepted offers to see progress here.
      </small>
    </div>
  );
}
function OffersPreview({ offers }) {
  return offers.length ? (
    <div className="offer-list">
      {offers.slice(0, 4).map((o) => (
        <div className="offer-row" key={o.id}>
          <div className="company-symbol">
            {(o.organizationName || "?").slice(0, 1)}
          </div>
          <div className="offer-detail">
            <strong>{o.organizationName}</strong>
            <span>
              {o.studentName} · {o.offerType}
            </span>
          </div>
          <strong className="offer-package">
            {o.ctcLpa != null ? `₹${o.ctcLpa} LPA` : "—"}
          </strong>
          <span className={`status-pill ${o.status}`}>{o.status}</span>
        </div>
      ))}
    </div>
  ) : (
    <div className="empty-list">No offer records to show.</div>
  );
}
function DrivePreview({ drives }) {
  return drives.length ? (
    <div className="drive-list">
      {drives.slice(0, 4).map((d) => {
        const date = d.date ? new Date(`${d.date}T00:00:00`) : null;
        const hasDate = date && !Number.isNaN(date.getTime());
        return (
          <div className="drive-row" key={d.id}>
            {hasDate && (
              <div className="date-chip">
                <strong>
                  {date.toLocaleDateString("en-IN", { day: "2-digit" })}
                </strong>
                <span>
                  {date.toLocaleDateString("en-IN", { month: "short" })}
                </span>
              </div>
            )}
            <div className="drive-detail">
              <strong>{d.organizationName}</strong>
              <span>
                {d.role} · {d.registeredCount ?? 0} registered
              </span>
            </div>
            <span className={`drive-status ${getDriveStatus(d)}`}>
              {getDriveStatusLabel(getDriveStatus(d))}
            </span>
          </div>
        );
      })}
    </div>
  ) : (
    <div className="empty-list">No upcoming drives scheduled.</div>
  );
}

const pageConfig = {
  students: {
    title: "Students",
    desc: "Manage student records, eligibility, and placement status.",
    icon: GraduationCap,
    endpoint: useStudentsQuery,
    action: "Add student",
    columns: ["Student", "Scholar no.", "Course", "Batch", "Placement status"],
  },
  offers: {
    title: "Placements & offers",
    desc: "Track offers, compensation, and student outcomes.",
    icon: BriefcaseBusiness,
    endpoint: useOffersQuery,
    action: "Add offer",
    columns: [
      "Student",
      "Drive",
      "Organization",
      "Offer type",
      "CTC",
      "Status",
    ],
  },
  organizations: {
    title: "Organizations",
    desc: "Manage hiring organizations and their campus activity.",
    icon: Building2,
    endpoint: useOrganizationsQuery,
    action: "Add organization",
    columns: ["Organization", "Industry", "Website", "Active drives", "Status"],
  },
  drives: {
    title: "Campus drives",
    desc: "Plan recruitment events and track participation.",
    icon: CalendarDays,
    endpoint: useDrivesQuery,
    action: "Create drive",
    columns: ["Drive", "Organization", "Date", "Registered", "Status"],
  },
};
function DataPage({ type }) {
  const { studentId } = useParams();
  const navigate = useNavigate();
  const cfg = pageConfig[type];
  const currentUser = JSON.parse(
    localStorage.getItem("placement_user") || "{}",
  );
  const canWriteOffers =
    currentUser.role === "admin" ||
    currentUser.permissions?.includes("offers:write");
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [courseManager, setCourseManager] = useState(false);
  const [studentTab, setStudentTab] = useState("records");
  const studentsQuery = useStudentsQuery(
    { search: term, page, limit: 25 },
    { skip: true },
  );
  const organizationsQuery = useOrganizationsQuery(undefined, {
    skip: type !== "organizations",
  });
  const offersQuery = useOffersQuery(undefined, { skip: type !== "offers" });
  const [updateOfferStatus] = useUpdateOfferStatusMutation();
  const drivesQuery = useDrivesQuery(undefined, { skip: type !== "drives" });
  const dashboardSummaryQuery = useDashboardQuery({}, {
    skip: type !== "offers" && type !== "organizations",
  });
  const baseQuery = {
    students: studentsQuery,
    organizations: organizationsQuery,
    offers: offersQuery,
    drives: drivesQuery,
  }[type];
  const query = baseQuery;
  const summaryMetrics = dashboardSummaryQuery.data?.data?.metrics;
  const sectionMetricCards =
    type === "offers"
      ? [
          ["Joined", summaryMetrics?.joined, ArrowUpRight],
          ["Not Joined", summaryMetrics?.notJoined, ArrowDownRight],
          ["Declined", summaryMetrics?.declinedStudents, CircleHelp],
          ["Debarred", summaryMetrics?.debarred, ShieldCheck],
          ["Total Offers", summaryMetrics?.totalOffers, FileSpreadsheet],
          [
            "Highest CTC",
            summaryMetrics?.highestCtc == null
              ? "—"
              : `${Number(summaryMetrics.highestCtc).toFixed(2)} LPA`,
            ArrowUpRight,
          ],
          [
            "Average CTC",
            summaryMetrics?.averageCtc == null
              ? "—"
              : `${Number(summaryMetrics.averageCtc).toFixed(2)} LPA`,
            BarChart3,
          ],
        ]
      : [];
  const payload = query.data?.data;
  const rows = Array.isArray(payload) ? payload : payload?.items || [];
  const filtered = rows.filter((row) =>
    JSON.stringify(row).toLowerCase().includes(term.toLowerCase()),
  );
  if (type === "students" && studentId)
    return <StudentDirectoryProfile studentId={studentId} />;
  const display =
    type === "students"
      ? filtered.map((r) => [
          <span className="person-cell">
            <span className="person-avatar">
              {(r.full_name || r.fullName || r.name || "?")
                .split(" ")
                .map((x) => x[0])
                .slice(0, 2)
                .join("")}
            </span>
            <strong>{r.full_name || r.fullName || r.name}</strong>
          </span>,
          r.scholar_number || r.scholarNumber,
          r.courses?.name || r.courseName || r.course || "—",
          r.batch || r.graduationYear,
          <span
            className={`status-pill ${r.placement_status || r.placementStatus}`}
          >
            {r.placement_status || r.placementStatus || "Unplaced"}
          </span>,
        ])
      : type === "organizations"
        ? filtered.map((r) => [
            <strong>{r.name}</strong>,
            r.industry,
            r.website || "—",
            r.activeDrives ?? 0,
            <span className="status-pill accepted">Active</span>,
          ])
        : type === "offers"
          ? filtered.map((r) => [
              r.students?.full_name || r.studentName || r.student_name,
              r.drive_title || r.campus_drives?.title || "—",
              r.organizations?.name ||
                r.organizationName ||
                r.organization_name,
              r.offerType || r.offer_type,
              (r.ctcLpa ?? r.ctc_lpa) != null
                ? `₹${r.ctcLpa ?? r.ctc_lpa} LPA`
                : "—",
              r.id ? (
                <select
                  className={`offer-status-select status-${r.status || "pending"}`}
                  aria-label={`Offer status for ${r.students?.full_name || "student"} at ${r.drive_title || "drive"}`}
                  value={r.status || "pending"}
                  onChange={(event) =>
                    updateOfferStatus({ id: r.id, status: event.target.value })
                  }
                  disabled={!canWriteOffers}
                >
                  <option value="pending">Pending</option>
                  <option value="accepted">Accepted</option>
                  <option value="rejected">Declined</option>
                </select>
              ) : (
                <span className={`status-pill ${r.status}`}>{r.status}</span>
              ),
            ])
          : filtered.map((r) => [
              r.title || r.role,
              r.organizations?.name ||
                r.organizationName ||
                r.organization_name,
              r.date || r.drive_date,
              r.registeredCount ??
                r.registered_count ??
                r.drive_registrations?.length ??
                0,
              <span className={`status-pill ${r.status}`}>{r.status}</span>,
            ]);
  const exportCsv = () => {
    const csv = [
      cfg.columns.join(","),
      ...display.map((row) =>
        row
          .map(
            (cell) =>
              `"${(typeof cell === "string" ? cell : cell?.props?.children || "").toString().replaceAll('"', '""')}"`,
          )
          .join(","),
      ),
    ].join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    link.download = `${type}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  return (
    <>
      <PageHeading
        eyebrow="MANAGEMENT"
        title={cfg.title}
        description={cfg.desc}
        action={
          type === "students" ? (
            <div className="student-page-actions">
              {JSON.parse(localStorage.getItem("placement_user") || "{}")
                .role === "admin" && (
                <>
                  <Link
                    className="button secondary-button"
                    to="/bulk-uploads?type=students"
                  >
                    <Upload size={15} /> Bulk upload
                  </Link>
                  <button
                    className="button secondary-button"
                    onClick={() => setCourseManager(true)}
                  >
                    <BookOpen size={15} /> Manage courses
                  </button>
                </>
              )}
              <button
                className="button primary-button"
                onClick={() => setModal(true)}
              >
                <Plus size={16} /> {cfg.action}
              </button>
            </div>
          ) : null
        }
      />
      {type === "students" && (
        <div
          className="student-section-tabs"
          role="tablist"
          aria-label="Student views"
        >
          <button
            type="button"
            role="tab"
            aria-selected={studentTab === "records"}
            className={studentTab === "records" ? "active" : ""}
            onClick={() => setStudentTab("records")}
          >
            Student records
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studentTab === "summary"}
            className={studentTab === "summary" ? "active" : ""}
            onClick={() => setStudentTab("summary")}
          >
            Course-wise summary
          </button>
        </div>
      )}
      {type === "students" ? (
        studentTab === "summary" ? (
          <CourseSummary />
        ) : (
          <StudentDirectory
            onEdit={(student) => {
              setEditing(student);
              setModal(true);
            }}
            onProfile={(student) => navigate(`/students/${student.id}`)}
          />
        )
      ) : (
        <section className="panel data-panel">
          <div className="table-toolbar">
            <div className="table-search">
              <Search size={15} />
              <input
                value={term}
                onChange={(e) => {
                  setTerm(e.target.value);
                  setPage(1);
                }}
                placeholder={`Search ${cfg.title.toLowerCase()}…`}
                aria-label={`Search ${cfg.title}`}
              />
            </div>
            <div className="toolbar-right">
              {type === "offers" && (
                <button
                  type="button"
                  className="button secondary-button"
                  onClick={() => query.refetch()}
                  disabled={query.isFetching}
                  aria-label="Refresh placements and offers"
                  title="Refresh offers"
                >
                  <RefreshCw
                    size={14}
                    className={query.isFetching ? "is-spinning" : ""}
                  />
                  {query.isFetching ? "Refreshing…" : "Refresh"}
                </button>
              )}
              {type === "students" && (
                <button
                  className="button secondary-button"
                  onClick={exportCsv}
                  disabled={!display.length}
                >
                  <Download size={15} /> Export CSV
                </button>
              )}
            </div>
          </div>
          {sectionMetricCards.length > 0 && (
            <section
              className={`metric-grid section-kpis ${type}-section-kpis`}
              aria-label={`${cfg.title} summary metrics`}
            >
              {sectionMetricCards.map(([label, value, icon]) => (
                <Metric
                  key={label}
                  label={label}
                  value={value ?? "—"}
                  icon={icon}
                />
              ))}
            </section>
          )}
          {query.isLoading ? (
            <div className="loading-box">Loading records…</div>
          ) : query.isError ? (
            <div className="empty-state">
              <cfg.icon size={22} />
              <strong>Could not connect to the API</strong>
              <span>Configure server credentials to load records.</span>
            </div>
          ) : display.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {cfg.columns.map((c) => (
                      <th key={c}>{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {display.map((cells, i) => (
                    <tr key={filtered[i]?.id || i}>
                      {cells.map((cell, j) => (
                        <td key={j}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <cfg.icon size={22} />
              <strong>{term ? "No matching records" : "No records yet"}</strong>
              <span>
                {term
                  ? "Try a different search term."
                  : "Records will appear here when available from the API."}
              </span>
            </div>
          )}
          <div className="table-pagination">
            <span>
              {query.isSuccess
                ? `${payload?.total ?? filtered.length} records`
                : "— records"}
            </span>
            <div>
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1 || query.isLoading}
              >
                Previous
              </button>
              <span>
                Page {page}
                {payload?.pages ? ` of ${payload.pages}` : ""}
              </span>
              <button
                onClick={() => setPage((p) => p + 1)}
                disabled={query.isLoading || page >= (payload?.pages || 1)}
              >
                Next
              </button>
            </div>
          </div>
        </section>
      )}
      {type === "students" && modal && (
        <StudentModal
          student={editing}
          onClose={() => {
            setModal(false);
            setEditing(null);
          }}
        />
      )}
      {type === "students" && courseManager && (
        <CourseCatalogModal onClose={() => setCourseManager(false)} />
      )}
    </>
  );
}
function StudentDirectoryProfile({ studentId }) {
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    api
      .get(`/students/${studentId}`)
      .then(({ data }) => {
        if (alive) setRecord(data.data);
      })
      .catch((err) => {
        if (alive)
          setError(
            err?.response?.data?.error?.message ||
              "Could not load the student profile.",
          );
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [studentId]);
  const readable = (value) => {
    if (value === null || value === undefined || value === "") return "—";
    if (typeof value === "boolean") return value ? "Yes" : "No";
    return String(value);
  };
  const titleCase = (key) =>
    key.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
  const fields = record
    ? Object.entries(record).filter(
        ([key]) =>
          ![
            "id",
            "course_id",
            "courses",
            "offers",
            "drive_registrations",
            "archived_at",
          ].includes(key) && !key.endsWith("_id"),
      )
    : [];
  const initials = (record?.full_name || "Student")
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <div className="student-profile-route">
      <PageHeading
        eyebrow="STUDENT RECORD"
        title={record?.full_name || "Student profile"}
        description={
          record?.scholar_number ||
          "Complete student information and related placement activity."
        }
        action={
          <Link className="button secondary-button" to="/students">
            ← Students table
          </Link>
        }
      />
      <article className="panel student-profile-page">
        <header className="student-profile-page-header">
          <div className="student-profile-avatar">{initials}</div>
          <div className="student-profile-title">
            <span className="eyebrow">STUDENT PROFILE</span>
            <h2>{record?.full_name || "Student profile"}</h2>
            <p>{record?.scholar_number || "Scholar number unavailable"}</p>
          </div>
        </header>
        {loading ? (
          <div className="loading-box">Loading student profile…</div>
        ) : error ? (
          <div className="form-error" role="alert">
            {error}
          </div>
        ) : (
          record && (
            <>
              <section className="student-profile-section">
                <div className="student-profile-section-heading">
                  <div>
                    <span className="eyebrow">STUDENT RECORD</span>
                    <h3>Personal and academic information</h3>
                  </div>
                  <span className="status-pill">
                    {titleCase(record.placement_status || "unplaced")}
                  </span>
                </div>
                {record.courses?.name && (
                  <div className="student-profile-course">
                    <strong>{record.courses.name}</strong>
                    <span>
                      {record.courses.level || "Course"}
                      {record.specialization
                        ? ` · ${record.specialization}`
                        : ""}
                      {record.batch ? ` · Batch ${record.batch}` : ""}
                    </span>
                  </div>
                )}
                <div className="student-profile-grid">
                  {fields.map(([key, value]) => (
                    <div className="student-profile-field" key={key}>
                      <span>{titleCase(key)}</span>
                      <strong>
                        {key === "resume_url" && value ? (
                          <a href={value} target="_blank" rel="noreferrer">
                            Open resume
                          </a>
                        ) : (
                          readable(value)
                        )}
                      </strong>
                    </div>
                  ))}
                </div>
              </section>
              <section className="student-profile-section">
                <div className="student-profile-section-heading">
                  <div>
                    <span className="eyebrow">DRIVE ACTIVITY</span>
                    <h3>Related campus drives</h3>
                  </div>
                  <span className="student-profile-count">
                    {record.drive_registrations?.length || 0}
                  </span>
                </div>
                {record.drive_registrations?.length ? (
                  <div className="student-profile-drive-list">
                    {record.drive_registrations.map((item) => (
                      <article className="student-profile-drive" key={item.id}>
                        <div className="student-profile-drive-icon">
                          <BriefcaseBusiness size={16} />
                        </div>
                        <div className="student-profile-drive-main">
                          <strong>
                            {item.campus_drives?.title ||
                              item.campus_drives?.role ||
                              "Campus drive"}
                          </strong>
                          <span>
                            {item.campus_drives?.organizations?.name ||
                              "Organization unavailable"}
                            {item.campus_drives?.drive_date
                              ? ` · ${new Date(`${item.campus_drives.drive_date}T00:00:00`).toLocaleDateString("en-IN")}`
                              : ""}
                          </span>
                        </div>
                        <div className="student-profile-drive-status">
                          <span
                            className={`status-pill ${item.selection_status === "selected" ? "accepted" : item.attendance_status || item.registration_status || "pending"}`}
                          >
                            {titleCase(
                              item.selection_status === "selected"
                                ? "selected"
                                : item.attendance_status ||
                                    item.registration_status ||
                                    "registered",
                            )}
                          </span>
                          {item.attendance_status && (
                            <small>
                              Attendance: {titleCase(item.attendance_status)}
                            </small>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="student-profile-empty">
                    No campus drive registrations recorded for this student.
                  </div>
                )}
              </section>
              <section className="student-profile-section">
                <div className="student-profile-section-heading">
                  <div>
                    <span className="eyebrow">PLACEMENT</span>
                    <h3>Offers</h3>
                  </div>
                  <span className="student-profile-count">
                    {record.offers?.length || 0}
                  </span>
                </div>
                {record.offers?.length ? (
                  <div className="student-profile-offers">
                    {record.offers.map((offer) => (
                      <article key={offer.id}>
                        {[
                          ["Organization", offer.organizations?.name],
                          ...["role", "ctc_lpa", "offered_on", "status"].map(
                            (key) => [titleCase(key), offer[key]],
                          ),
                        ].map(([key, value]) => (
                          <div key={key}>
                            <span>{key}</span>
                            <strong>
                              {readable(value)}
                              {key === "ctc_lpa" && value != null ? " LPA" : ""}
                            </strong>
                          </div>
                        ))}
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="student-profile-empty">
                    No offers recorded for this student.
                  </div>
                )}
              </section>
            </>
          )
        )}
      </article>
    </div>
  );
}

function StudentDirectory({ onEdit, onProfile }) {
  const initialFilters = {
    search: "",
    school: "",
    courseId: "",
    companyId: "",
    hasOffer: "",
    level: "",
    status: "",
    batch: "",
    direction: "asc",
    page: 1,
  };
  const [filters, setFilters] = useState(initialFilters),
    [busyExport, setBusyExport] = useState(""),
    [message, setMessage] = useState(""),
    [successMessage, setSuccessMessage] = useState(""),
    [deletingStudent, setDeletingStudent] = useState(null),
    [deleteConfirmation, setDeleteConfirmation] = useState(""),
    [deleteError, setDeleteError] = useState("");
  const currentUser = JSON.parse(localStorage.getItem("placement_user") || "{}");
  const [deleteStudent, { isLoading: deleting }] = useDeleteStudentMutation();
  const { data, isLoading, isError } = useDashboardQuery(filters);
  const dashboard = data?.data,
    preview = dashboard?.studentPreview,
    rows = preview?.items || [],
    options = dashboard?.filterOptions || {};
  const setFilter = (key, value) =>
    setFilters((current) => ({
      ...current,
      [key]: value,
      ...(["school", "level"].includes(key) ? { courseId: "" } : {}),
      page: 1,
    }));
  const availableCourses = (options.courses || []).filter(
    (course) =>
      (!filters.school || course.school === filters.school) &&
      (!filters.level || course.level === filters.level),
  );
  async function confirmDeleteStudent() {
    if (!deletingStudent || deleteConfirmation.trim() !== deletingStudent.scholarNumber) return;
    setMessage("");
    setDeleteError("");
    try {
      const result = await deleteStudent(deletingStudent.id).unwrap();
      setDeletingStudent(null);
      setDeleteConfirmation("");
      setSuccessMessage(`${result.data.name} and linked records were deleted.`);
    } catch (error) {
      setDeleteError(error?.data?.error?.message || "Could not delete this student and linked records.");
    }
  }
  async function exportStudents(format) {
    setBusyExport(format);
    setMessage("");
    try {
      const { data: response } = await api.get("/analytics/dashboard", {
        params: { ...filters, export: "true", format },
      });
      const exportRows = response.data.studentPreview.items || [];
      const columns = [
        ["serial", "S.No."],
        ["scholarNumber", "Scholar No."],
        ["name", "Student"],
        ["phone", "Phone"],
        ["email", "Email"],
        ["course", "Course"],
        ["specialization", "Specialization"],
        ["status", "Status"],
        ["offerCount", "Offers"],
        ["highestOffer", "Highest Offer (LPA)"],
        ["highestOfferCompany", "Highest Offer Company"],
        ["joined", "Joined"],
      ];
      if (format === "csv") {
        const csv = [
          columns.map(([, heading]) => heading),
          ...exportRows.map((row) =>
            columns.map(([key]) =>
              row[key] === true
                ? "Yes"
                : row[key] === false
                  ? "No"
                  : (row[key] ?? ""),
            ),
          ),
        ]
          .map((line) =>
            line
              .map((value) => `"${String(value).replaceAll('"', '""')}"`)
              .join(","),
          )
          .join("\r\n");
        saveFile(
          new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
          `placement-students-${Date.now()}.csv`,
        );
      } else {
        const ExcelJS = (await import("exceljs")).default,
          workbook = new ExcelJS.Workbook(),
          sheet = workbook.addWorksheet("Students");
        sheet.addRow(columns.map(([, heading]) => heading));
        exportRows.forEach((row) =>
          sheet.addRow(
            columns.map(([key]) =>
              row[key] === true
                ? "Yes"
                : row[key] === false
                  ? "No"
                  : (row[key] ?? ""),
            ),
          ),
        );
        sheet.getRow(1).font = { bold: true };
        sheet.columns.forEach((column) => (column.width = 22));
        saveFile(
          new Blob([await workbook.xlsx.writeBuffer()], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          }),
          `placement-students-${Date.now()}.xlsx`,
        );
      }
      setSuccessMessage(
        `${exportRows.length} matching student records exported.`,
      );
    } catch (error) {
      setMessage(
        error?.response?.data?.error?.message ||
          "Export failed. Please try again.",
      );
    } finally {
      setBusyExport("");
    }
  }
  return (
    <>
      <Toast message={successMessage} onClose={() => setSuccessMessage("")} />
      {message && (
        <div className="notice">
          <span>{message}</span>
          <button
            className="icon-btn"
            onClick={() => setMessage("")}
            aria-label="Dismiss export message"
          >
            <X size={14} />
          </button>
        </div>
      )}
      <div className="dashboard-toolbar student-directory-actions">
        <button
          className="button secondary-button"
          onClick={() => exportStudents("xlsx")}
          disabled={Boolean(busyExport) || isLoading}
        >
          <Download size={14} />
          {busyExport === "xlsx" ? "Exporting…" : "Export Excel"}
        </button>
        <button
          className="button secondary-button"
          onClick={() => exportStudents("csv")}
          disabled={Boolean(busyExport) || isLoading}
        >
          <Download size={14} />
          {busyExport === "csv" ? "Exporting…" : "Export CSV"}
        </button>
      </div>
      <input
        className="dashboard-search"
        value={filters.search}
        onChange={(event) => setFilter("search", event.target.value)}
        placeholder="Search scholar number, student name, phone, or company…"
        aria-label="Search students"
      />
      <section className="filter-grid" aria-label="Student filters">
        <label>
          Department
          <select
            value={filters.school}
            onChange={(event) => setFilter("school", event.target.value)}
          >
            <option value="">All departments</option>
            {options.schools?.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          Course
          <select
            value={filters.courseId}
            onChange={(event) => setFilter("courseId", event.target.value)}
          >
            <option value="">All courses</option>
            {availableCourses.map((value) => (
              <option key={value.id} value={value.id}>
                {value.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Company
          <select
            value={filters.companyId}
            onChange={(event) => setFilter("companyId", event.target.value)}
          >
            <option value="">All companies</option>
            {options.companies?.map((value) => (
              <option key={value.id} value={value.id}>
                {value.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Has offer
          <select
            value={filters.hasOffer}
            onChange={(event) => setFilter("hasOffer", event.target.value)}
          >
            <option value="">Any</option>
            <option value="yes">Has offer</option>
            <option value="no">No offer</option>
          </select>
        </label>
        <label>
          Level
          <select
            value={filters.level}
            onChange={(event) => setFilter("level", event.target.value)}
          >
            <option value="">UG + PG</option>
            <option value="UG">UG</option>
            <option value="PG">PG</option>
          </select>
        </label>
        <label>
          Batch
          <select
            value={filters.batch}
            onChange={(event) => setFilter("batch", event.target.value)}
          >
            <option value="">All batches</option>
            {options.batches?.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select
            value={filters.status}
            onChange={(event) => setFilter("status", event.target.value)}
          >
            <option value="">All statuses</option>
            {options.statuses?.map((value) => (
              <option key={value.key} value={value.key}>
                {value.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Sort by
          <select
            value={filters.direction}
            onChange={(event) => setFilter("direction", event.target.value)}
          >
            <option value="asc">Scholar No. ascending</option>
            <option value="desc">Scholar No. descending</option>
          </select>
        </label>
        <button
          className="filter-reset"
          onClick={() => setFilters(initialFilters)}
        >
          Reset filters
        </button>
      </section>
      <section className="panel student-preview">
        <div className="panel-heading">
          <div>
            <h2>Student records</h2>
            <p>
              {preview?.total ?? 0} matching students · highest offer per
              student
            </p>
          </div>
          <span className="page-count">
            Page {preview?.page || 1} of {preview?.pages || 1}
          </span>
        </div>
        {isLoading ? (
          <div className="loading-box">Loading students…</div>
        ) : isError ? (
          <div className="empty-state">
            <GraduationCap size={22} />
            <strong>Could not load students</strong>
            <span>Check analytics and student read permissions.</span>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>S.No.</th>
                  <th>Scholar No.</th>
                  <th>Student</th>
                  <th>Course / Specialization</th>
                  <th>Status</th>
                  <th>Offers (highest / joined)</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.length ? (
                  rows.map((row) => (
                    <tr
                      key={row.id}
                      className="student-profile-row"
                      tabIndex={0}
                      aria-label={`Open profile for ${row.name}`}
                      onClick={() => onProfile(row)}
                      onKeyDown={(event) => {
                        if (event.target !== event.currentTarget) return;
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          onProfile(row);
                        }
                      }}
                    >
                      <td>{row.serial}</td>
                      <td>{row.scholarNumber}</td>
                      <td>
                        <div className="student-summary">
                          <button
                            type="button"
                            className="student-profile-link"
                            onClick={(event) => {
                              event.stopPropagation();
                              onProfile(row);
                            }}
                          >
                            {row.name}
                          </button>
                          <span>
                            {row.phone || "—"} · {row.email || "—"}
                          </span>
                        </div>
                      </td>
                      <td>
                        {row.course}
                        {row.specialization !== "—"
                          ? ` / ${row.specialization}`
                          : ""}
                      </td>
                      <td>
                        <span className={`status-pill ${row.statusKey}`}>
                          {row.status}
                        </span>
                      </td>
                      <td>
                        {row.offerCount} · {formatLpa(row.highestOffer)}{" "}
                        {row.joined ? "· Joined" : ""}
                      </td>
                      <td>
                        <div className="student-row-actions">
                          <button
                            className="row-action"
                            onClick={(event) => {
                              event.stopPropagation();
                              onEdit(row);
                            }}
                          >
                            Edit
                          </button>
                          {currentUser.role === "admin" && (
                            <button
                              className="row-action student-delete-action"
                              onClick={(event) => {
                                event.stopPropagation();
                                setDeletingStudent(row);
                                setDeleteConfirmation("");
                                setDeleteError("");
                                setMessage("");
                              }}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" className="table-empty">
                      No students match these filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
        <div className="table-pagination">
          <span>{preview?.total ?? 0} matching students</span>
          <div>
            <button
              onClick={() =>
                setFilters((current) => ({
                  ...current,
                  page: Math.max(1, (preview?.page || 1) - 1),
                }))
              }
              disabled={(preview?.page || 1) <= 1 || isLoading}
            >
              Previous
            </button>
            <span>Page {preview?.page || 1}</span>
            <button
              onClick={() =>
                setFilters((current) => ({
                  ...current,
                  page: Math.min(preview?.pages || 1, (preview?.page || 1) + 1),
                }))
              }
              disabled={
                isLoading || (preview?.page || 1) >= (preview?.pages || 1)
              }
            >
              Next
            </button>
          </div>
        </div>
      </section>
      {deletingStudent && (
        <div className="modal-backdrop student-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !deleting) {
            setDeletingStudent(null);
            setDeleteConfirmation("");
          }
        }}>
          <section className="modal student-delete-modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-student-title">
            <div className="modal-heading">
              <div><span className="eyebrow">PERMANENT DELETION</span><h2 id="delete-student-title">Delete {deletingStudent.name}?</h2></div>
              <button type="button" className="icon-btn" aria-label="Cancel deletion" disabled={deleting} onClick={() => { setDeletingStudent(null); setDeleteConfirmation(""); }}><X size={16} /></button>
            </div>
            <p>This permanently deletes the student, offers, drive registrations, recruitment progress, eligibility records, and organization student-list links. Their course, organization, and campus drives remain.</p>
            {deleteError && <div className="form-error" role="alert">{deleteError}</div>}
            <label>Type scholar number <strong>{deletingStudent.scholarNumber}</strong> to confirm
              <input autoFocus value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} disabled={deleting} />
            </label>
            <div className="modal-actions">
              <button type="button" className="button secondary-button" onClick={() => { setDeletingStudent(null); setDeleteConfirmation(""); }} disabled={deleting}>Cancel</button>
              <button type="button" className="button danger-button" onClick={confirmDeleteStudent} disabled={deleting || deleteConfirmation.trim() !== deletingStudent.scholarNumber}>{deleting ? "Deleting…" : "Delete student and linked data"}</button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

function CourseCatalogModal({ onClose }) {
  const [catalog, setCatalog] = useState([]);
  const [schools, setSchools] = useState([
    "Management",
    "IT",
    "Commerce",
    "Law",
  ]);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: "",
    code: "",
    school: "",
    level: "PG",
    specializations: "",
  });
  const [loading, setLoading] = useState(true);
  const [specializationsEnabled, setSpecializationsEnabled] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [successToast, setSuccessToast] = useState("");
  const [deletingCourse, setDeletingCourse] = useState(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/courses");
      setCatalog(data.data.courses || []);
      setSchools(data.data.schools || ["Engineering", "Medical", "Law"]);
      setSpecializationsEnabled(data.data.specializationsEnabled !== false);
    } catch (err) {
      setError(
        err?.response?.data?.error?.message ||
          "Could not load courses. Apply migration 006_course_catalog_specializations.sql, then retry.",
      );
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);
  const setValue = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));
  const startNew = () => {
    setEditing(null);
    setForm({
      name: "",
      code: "",
      school: "",
      level: "PG",
      specializations: "",
    });
    setError("");
    setNotice("");
  };
  const startEdit = (course) => {
    setEditing(course);
    setForm({
      name: course.name || "",
      code: course.code || "",
      school: course.school || "",
      level: course.level || "PG",
      specializations: (course.specializations || []).join("\n"),
    });
    setError("");
    setNotice("");
  };
  async function saveCourse(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    const body = {
      ...form,
      school: form.school || null,
      specializations: [
        ...new Set(
          form.specializations
            .split(/[\n,]/)
            .map((item) => item.trim())
            .filter(Boolean),
        ),
      ],
    };
    try {
      if (editing) await api.patch(`/courses/${editing.id}`, body);
      else await api.post("/courses", body);
      setSuccessToast(editing ? "Course updated." : "Course added.");
      startNew();
      await load();
    } catch (err) {
      setError(
        err?.response?.data?.error?.message || "Could not save this course.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function toggleCourse(course) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api.patch(`/courses/${course.id}`, { active: !course.active });
      setSuccessToast(
        course.active
          ? "Course deactivated. Existing student records are preserved."
          : "Course activated.",
      );
      await load();
    } catch (err) {
      setError(
        err?.response?.data?.error?.message || "Could not update this course.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function deleteCourse(course) {
    if (deleteConfirmation.trim() !== course.name) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { data } = await api.delete(`/courses/${course.id}`);
      const deletedStudents = data.data.deleted_students || 0;
      setSuccessToast(
        `Course deleted with ${deletedStudents} linked student${deletedStudents === 1 ? "" : "s"} and their records.`,
      );
      setDeletingCourse(null);
      setDeleteConfirmation("");
      if (editing?.id === course.id) startNew();
      await load();
    } catch (err) {
      setError(
        err?.response?.data?.error?.message ||
          "Could not delete this course and its linked records.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className="modal-backdrop student-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <section
        className="modal course-catalog-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="course-catalog-title"
      >
        <div className="modal-heading">
          <div>
            <span className="eyebrow">STUDENT SETUP</span>
            <h2 id="course-catalog-title">Manage courses</h2>
            <p>
              Add course names, degree levels, and course-specific
              specializations.
            </p>
          </div>
          <button
            className="icon-btn"
            type="button"
            onClick={onClose}
            aria-label="Close"
            disabled={busy}
          >
            <X size={16} />
          </button>
        </div>
        <Toast message={successToast} onClose={() => setSuccessToast("")} />
        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}
        {!specializationsEnabled && (
          <div className="form-error">
            Course specialization storage needs a one-time database update. Run{" "}
            <code>
              server/migrations/006_course_catalog_specializations.sql
            </code>{" "}
            in the Supabase SQL editor to enable course changes.
          </div>
        )}
        <form className="course-catalog-form" onSubmit={saveCourse}>
          <div className="student-form-grid">
            <label>
              Course name *
              <input
                required
                minLength="2"
                maxLength="120"
                value={form.name}
                onChange={(event) => setValue("name", event.target.value)}
                placeholder="e.g. MBA (FT)"
              />
            </label>
            <label>
              Education level *
              <select
                value={form.level}
                onChange={(event) => setValue("level", event.target.value)}
              >
                <option value="UG">UG</option>
                <option value="PG">PG</option>
              </select>
            </label>
            <label>
              Department
              <select
                value={form.school}
                onChange={(event) => setValue("school", event.target.value)}
              >
                <option value="">Choose department (optional)</option>
                {schools.map((school) => (
                  <option value={school} key={school}>
                    {school}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Course code
              <input
                maxLength="40"
                value={form.code}
                onChange={(event) => setValue("code", event.target.value)}
                placeholder="Optional"
              />
            </label>
            <label className="student-wide">
              Specializations
              <textarea
                rows="3"
                value={form.specializations}
                onChange={(event) =>
                  setValue("specializations", event.target.value)
                }
                placeholder="One specialization per line, or separate with commas"
              />
              <small>
                Leave blank if this course does not use specializations.
              </small>
            </label>
          </div>
          <div className="modal-actions">
            <button
              type="button"
              className="button secondary-button"
              onClick={startNew}
              disabled={busy}
            >
              {editing ? "Cancel edit" : "Clear"}
            </button>
            <button
              className="button primary-button"
              disabled={busy || !specializationsEnabled}
            >
              {busy ? "Saving…" : editing ? "Save course" : "Add course"}
            </button>
          </div>
        </form>
        <section className="course-catalog-list">
          <div className="course-catalog-list-heading">
            <strong>Course catalog</strong>
            <button
              type="button"
              className="row-action"
              onClick={load}
              disabled={loading || busy}
            >
              {loading ? "Loading…" : "Refresh"}
            </button>
          </div>
          {loading ? (
            <div className="loading-box">Loading courses…</div>
          ) : catalog.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Course</th>
                    <th>Level</th>
                    <th>Department</th>
                    <th>Specializations</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {catalog.map((course) => (
                    <tr key={course.id}>
                      <td>
                        <strong>{course.name}</strong>
                        {course.code && (
                          <small className="course-code">{course.code}</small>
                        )}
                      </td>
                      <td>{course.level || "—"}</td>
                      <td>{course.school || "—"}</td>
                      <td>
                        {(course.specializations || []).join(", ") || "—"}
                      </td>
                      <td>
                        <span
                          className={`status-pill ${course.active ? "active" : "inactive"}`}
                        >
                          {course.active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td>
                        <div className="course-row-actions">
                          <button
                            type="button"
                            className="row-action"
                            onClick={() => startEdit(course)}
                            disabled={busy || !specializationsEnabled}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="row-action"
                            onClick={() => toggleCourse(course)}
                            disabled={busy || !specializationsEnabled}
                          >
                            {course.active ? "Deactivate" : "Activate"}
                          </button>
                          <button
                            type="button"
                            className="row-action danger-action"
                            onClick={() => {
                              setDeletingCourse(course);
                              setDeleteConfirmation("");
                              setError("");
                            }}
                            disabled={busy}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <BookOpen size={20} />
              <strong>No courses yet</strong>
              <span>Add the first course using the form above.</span>
            </div>
          )}
        </section>
        {deletingCourse && (
          <div className="course-delete-confirm" role="alertdialog" aria-modal="true" aria-labelledby="delete-course-title">
            <strong id="delete-course-title">Delete {deletingCourse.name} and its linked records?</strong>
            <p>This permanently deletes every student assigned to this course and their offers, drive registrations, recruitment progress, eligibility records, and course links.</p>
            <label>
              Type <strong>{deletingCourse.name}</strong> to confirm
              <input
                autoFocus
                value={deleteConfirmation}
                onChange={(event) => setDeleteConfirmation(event.target.value)}
                disabled={busy}
              />
            </label>
            <div className="modal-actions">
              <button type="button" className="button secondary-button" onClick={() => { setDeletingCourse(null); setDeleteConfirmation(""); }} disabled={busy}>Cancel</button>
              <button type="button" className="button danger-button" onClick={() => deleteCourse(deletingCourse)} disabled={busy || deleteConfirmation.trim() !== deletingCourse.name}>{busy ? "Deleting…" : "Delete course and linked data"}</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function StudentModal({ student, onClose }) {
  const [createStudent, { isLoading, error }] = useCreateStudentMutation();
  const [updateStudent, { isLoading: isUpdating }] = useUpdateStudentMutation();
  const [fields, setFields] = useState({
    full_name: student?.name || "",
    scholar_number: student?.scholarNumber || "",
    email: student?.email || "",
    phone: student?.phone || "",
    batch: student?.batch || "",
    course_id: student?.courseId || "",
    section: "",
    specialization: "",
    alternate_mobile: "",
    special_status: "",
    barred_from_drives: false,
    debarment_reason: "",
    gender: "",
    date_of_birth: "",
    father_name: "",
    father_contact: "",
    permanent_address: "",
    class_10_yop: "",
    class_10_percentage: "",
    class_12_yop: "",
    class_12_percentage: "",
    graduation_course: "",
    graduation_percentage: "",
    home_town: "",
    internship_organization: "",
    resume_url: "",
    cgpa: "",
  });
  const [offers, setOffers] = useState([]),
    [options, setOptions] = useState({ courses: [], organizations: [] }),
    [serialNo, setSerialNo] = useState(student?.serialNo || ""),
    [loadingRecord, setLoadingRecord] = useState(Boolean(student?.id));
  const [recordReady, setRecordReady] = useState(!student?.id);
  const [message, setMessage] = useState(error?.data?.error?.message || "");
  const update = (key, value) =>
    setFields((current) => ({ ...current, [key]: value }));
  useEffect(() => {
    let alive = true;
    api
      .get("/students/options")
      .then(({ data }) => {
        if (alive) setOptions(data.data);
      })
      .catch(() => {});
    if (student?.id)
      api
        .get(`/students/${student.id}`)
        .then(({ data }) => {
          if (!alive) return;
          const record = data.data;
          setSerialNo(record.serial_no);
          setFields((current) => ({
            ...current,
            ...Object.fromEntries(
              Object.keys(current).map((key) => [
                key,
                record[key] ?? (key === "barred_from_drives" ? false : ""),
              ]),
            ),
            batch: record.batch ?? "",
            course_id: record.course_id ?? "",
          }));
          setOffers(
            (record.offers || []).map((offer) => ({
              id: offer.id,
              organization_id: offer.organization_id,
              role: offer.role || "",
              ctc_lpa: offer.ctc_lpa ?? "",
              offered_on: offer.offered_on || "",
              status: offer.status || "pending",
            })),
          );
          setRecordReady(true);
        })
        .catch((err) => {
          if (alive)
            setMessage(
              err?.response?.data?.error?.message ||
                "Could not load this student record.",
            );
        })
        .finally(() => {
          if (alive) setLoadingRecord(false);
        });
    return () => {
      alive = false;
    };
  }, [student?.id]);
  const setOffer = (index, key, value) =>
    setOffers((rows) =>
      rows.map((row, i) => (i === index ? { ...row, [key]: value } : row)),
    );
  async function submit(event) {
    event.preventDefault();
    setMessage("");
    const numeric = [
      "batch",
      "cgpa",
      "class_10_yop",
      "class_10_percentage",
      "class_12_yop",
      "class_12_percentage",
      "graduation_percentage",
    ];
    const body = { ...fields };
    for (const key of numeric)
      body[key] = fields[key] === "" ? null : Number(fields[key]);
    body.course_id = fields.course_id || null;
    body.date_of_birth = fields.date_of_birth || null;
    body.email = fields.email || null;
    body.offers = offers
      .filter(
        (row) =>
          row.organization_id ||
          row.role ||
          row.ctc_lpa !== "" ||
          row.offered_on,
      )
      .map((row) => ({
        ...row,
        ctc_lpa: row.ctc_lpa === "" ? null : Number(row.ctc_lpa),
        offered_on: row.offered_on || null,
      }));
    try {
      if (student?.id)
        await updateStudent({ ...body, id: student.id }).unwrap();
      else await createStudent(body).unwrap();
      onClose();
    } catch (err) {
      setMessage(
        err?.data?.error?.details?.map((x) => x.message).join(" · ") ||
          err?.data?.error?.message ||
          "Could not save this student. Check your connection and try again.",
      );
    }
  }
  const selectedCourse = options.courses.find(
    (item) => item.id === fields.course_id,
  );
  const courseSpecializations = selectedCourse?.specializations || [];
  const studentSectionOptions = ["A", "B", "C", "D"];
  const graduationCourseOptions = [
    "B.Com",
    "BBA",
    "BCA",
    "B.A.",
    "B.Sc.",
    "B.Tech.",
    "BA LLB",
    "BBA LLB",
    "B.Com LLB",
    "Other",
  ];
  const isSaving = isLoading || isUpdating || loadingRecord || !recordReady;
  return (
    <div
      className="modal-backdrop student-modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="modal student-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="student-modal-title"
      >
        <div className="modal-heading">
          <div>
            <span className="eyebrow">STUDENT RECORD</span>
            <h2 id="student-modal-title">
              {student ? "Edit student" : "Add student"}
            </h2>
          </div>
          <button
            className="icon-btn"
            type="button"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={17} />
          </button>
        </div>
        <form onSubmit={submit}>
          <FormSection title="Student details">
            <div className="student-form-grid">
              <label>
                S.No.
                <input
                  readOnly
                  value={serialNo || "Assigned automatically on save"}
                />
              </label>
              <label>
                Scholar No. *
                <input
                  required
                  maxLength="50"
                  value={fields.scholar_number}
                  onChange={(e) => update("scholar_number", e.target.value)}
                  placeholder="Institutional identifier"
                />
              </label>
              <label>
                Name of Student *
                <input
                  required
                  minLength="2"
                  maxLength="160"
                  value={fields.full_name}
                  onChange={(e) => update("full_name", e.target.value)}
                  placeholder="Student name"
                />
              </label>
              <label>
                Course
                <select
                  value={fields.course_id}
                  onChange={(e) => {
                    const courseId = e.target.value;
                    const course = options.courses.find(
                      (item) => item.id === courseId,
                    );
                    update("course_id", courseId);
                    if (
                      !(course?.specializations || []).includes(
                        fields.specialization,
                      )
                    )
                      update("specialization", "");
                  }}
                >
                  <option value="">Select course</option>
                  {["UG", "PG"].map((level) => (
                    <optgroup key={level} label={level}>
                      {options.courses
                        .filter((item) => item.level === level)
                        .map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                            {item.code ? ` (${item.code})` : ""}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                  {options.courses.filter(
                    (item) => !["UG", "PG"].includes(item.level),
                  ).length > 0 && (
                    <optgroup label="Other / level not set">
                      {options.courses
                        .filter((item) => !["UG", "PG"].includes(item.level))
                        .map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                    </optgroup>
                  )}
                  {fields.course_id &&
                    !options.courses.some(
                      (item) => item.id === fields.course_id,
                    ) && (
                      <option value={fields.course_id}>
                        Previously assigned course
                      </option>
                    )}
                </select>
              </label>
              <label>
                Section
                <select
                  value={fields.section}
                  onChange={(e) => update("section", e.target.value)}
                >
                  <option value="">Select section</option>
                  {studentSectionOptions.map((section) => (
                    <option key={section} value={section}>
                      {section}
                    </option>
                  ))}
                  {fields.section &&
                    !studentSectionOptions.includes(fields.section) && (
                      <option value={fields.section}>{fields.section}</option>
                    )}
                </select>
              </label>
              <label>
                Specialization
                <select
                  value={fields.specialization}
                  onChange={(e) => update("specialization", e.target.value)}
                  disabled={!fields.course_id || !courseSpecializations.length}
                >
                  <option value="">
                    {!fields.course_id
                      ? "Select a course first"
                      : courseSpecializations.length
                        ? "Select specialization"
                        : "No options configured"}
                  </option>
                  {courseSpecializations.map((specialization) => (
                    <option key={specialization} value={specialization}>
                      {specialization}
                    </option>
                  ))}
                  {fields.specialization &&
                    !courseSpecializations.includes(fields.specialization) && (
                      <option value={fields.specialization}>
                        {fields.specialization} (existing)
                      </option>
                    )}
                </select>
                {!courseSpecializations.length && (
                  <small>Add specialization options in Courses.</small>
                )}
              </label>
              <label>
                Contact No.
                <input
                  type="tel"
                  maxLength="30"
                  value={fields.phone}
                  onChange={(e) => update("phone", e.target.value)}
                />
              </label>
              <label>
                Email ID
                <input
                  type="email"
                  value={fields.email}
                  onChange={(e) => update("email", e.target.value)}
                />
              </label>
              <label>
                Alternate Mobile No.
                <input
                  type="tel"
                  maxLength="30"
                  value={fields.alternate_mobile}
                  onChange={(e) => update("alternate_mobile", e.target.value)}
                />
              </label>
              <label>
                Special Status
                <input
                  maxLength="120"
                  value={fields.special_status}
                  onChange={(e) => update("special_status", e.target.value)}
                  placeholder="Optional"
                />
              </label>
              <label className="student-checkbox">
                <input
                  type="checkbox"
                  checked={fields.barred_from_drives}
                  onChange={(e) =>
                    update("barred_from_drives", e.target.checked)
                  }
                />{" "}
                Debarred from Upcoming Campus Drives
              </label>
              <label className="student-wide">
                Debarment Reason / Remarks
                <textarea
                  rows="2"
                  value={fields.debarment_reason}
                  onChange={(e) => update("debarment_reason", e.target.value)}
                />
              </label>
            </div>
          </FormSection>
          <FormSection title="Personal & academic details">
            <div className="student-form-grid">
              <label>
                Gender
                <select
                  value={fields.gender}
                  onChange={(e) => update("gender", e.target.value)}
                >
                  <option value="">Select gender</option>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                  <option value="other">Other</option>
                  <option value="prefer_not_to_say">Prefer not to say</option>
                </select>
              </label>
              <label>
                Date of Birth
                <input
                  type="date"
                  value={fields.date_of_birth}
                  onChange={(e) => update("date_of_birth", e.target.value)}
                />
              </label>
              <label>
                Father's Name
                <input
                  maxLength="160"
                  value={fields.father_name}
                  onChange={(e) => update("father_name", e.target.value)}
                />
              </label>
              <label>
                Father Contact No.
                <input
                  type="tel"
                  maxLength="30"
                  value={fields.father_contact}
                  onChange={(e) => update("father_contact", e.target.value)}
                />
              </label>
              <label className="student-wide">
                Permanent Address
                <textarea
                  rows="2"
                  value={fields.permanent_address}
                  onChange={(e) => update("permanent_address", e.target.value)}
                />
              </label>
            </div>
          </FormSection>
          <FormSection title="Academic records">
            <div className="student-form-grid">
              <label>
                10th Year of Passing
                <input
                  type="number"
                  min="1950"
                  max="2100"
                  value={fields.class_10_yop}
                  onChange={(e) => update("class_10_yop", e.target.value)}
                />
              </label>
              <label>
                10th %
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={fields.class_10_percentage}
                  onChange={(e) =>
                    update("class_10_percentage", e.target.value)
                  }
                />
              </label>
              <label>
                12th Year of Passing
                <input
                  type="number"
                  min="1950"
                  max="2100"
                  value={fields.class_12_yop}
                  onChange={(e) => update("class_12_yop", e.target.value)}
                />
              </label>
              <label>
                12th %
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={fields.class_12_percentage}
                  onChange={(e) =>
                    update("class_12_percentage", e.target.value)
                  }
                />
              </label>
              <label>
                Graduation Year of Passing
                <input
                  type="number"
                  min="1950"
                  max="2100"
                  value={fields.batch}
                  onChange={(e) => update("batch", e.target.value)}
                />
              </label>
              <label>
                Graduation Course
                <select
                  value={fields.graduation_course}
                  onChange={(e) => update("graduation_course", e.target.value)}
                >
                  <option value="">Select graduation course</option>
                  {graduationCourseOptions.map((course) => (
                    <option key={course} value={course}>
                      {course}
                    </option>
                  ))}
                  {fields.graduation_course &&
                    !graduationCourseOptions.includes(
                      fields.graduation_course,
                    ) && (
                      <option value={fields.graduation_course}>
                        {fields.graduation_course}
                      </option>
                    )}
                </select>
              </label>
              <label>
                Graduation Percentage
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={fields.graduation_percentage}
                  onChange={(e) =>
                    update("graduation_percentage", e.target.value)
                  }
                />
              </label>
              <label>
                Home Town
                <input
                  maxLength="160"
                  value={fields.home_town}
                  onChange={(e) => update("home_town", e.target.value)}
                />
              </label>
            </div>
          </FormSection>

          {message && (
            <div className="form-error" role="alert">
              {message}
            </div>
          )}
          <div className="modal-actions">
            <button
              type="button"
              className="button secondary-button"
              onClick={onClose}
            >
              Cancel
            </button>
            <button className="button primary-button" disabled={isSaving}>
              {isSaving ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
function FormSection({ title, children }) {
  return (
    <section className="student-form-section">
      <h3>{title}</h3>
      {children}
    </section>
  );
}
function ComingSoon({ title }) {
  return (
    <>
      <PageHeading
        eyebrow="WORKSPACE"
        title={title}
        description="This area is part of the placement workspace."
      />
      <section className="panel empty-state large-empty">
        <CircleHelp size={22} />
        <strong>{title} setup</strong>
        <span>
          Connect the Supabase project and configure team access to enable this
          section.
        </span>
      </section>
    </>
  );
}

export default App;

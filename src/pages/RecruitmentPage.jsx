import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  CalendarDays,
  CircleAlert,
  Clock3,
  Lock,
  LockOpen,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
  Check,
  ChevronRight,
  ChevronDown,
  FileText,
  Upload,
  Download,
  Trash2,
  BriefcaseBusiness,
} from "lucide-react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { api } from "../services/api.js";
import Toast from "../components/Toast.jsx";
import { getDriveStatus, getDriveStatusLabel } from "../utils/driveStatus.js";

const errText = (e) => {
  const error = e?.response?.data?.error,
    message =
      error?.message || e?.message || "The request could not be completed.",
    details = error?.details;
  return Array.isArray(details) && details.length
    ? `${message} ${details.map((item) => [item.field, item.message].filter(Boolean).join(": ")).join("; ")}`
    : message;
};
const localInput = (value) =>
  value
    ? new Date(
        new Date(value).getTime() - new Date(value).getTimezoneOffset() * 60000,
      )
        .toISOString()
        .slice(0, 16)
    : "";
const iso = (value) => (value ? new Date(value).toISOString() : null);
const label = (value) => String(value || "—").replaceAll("_", " ");
const ROUND_LOCKS_STORAGE_KEY = "recruitment_round_locks";
const DRIVE_SETUP_DRAFTS_KEY = "recruitment_drive_setup_drafts";
const DRIVE_SETUP_SKIPPED_KEY = "recruitment_drive_setup_skipped";
function readDriveSetupDraft(id = "new") {
  try {
    return (
      JSON.parse(localStorage.getItem(DRIVE_SETUP_DRAFTS_KEY) || "{}")[id] ||
      null
    );
  } catch {
    return null;
  }
}
function writeDriveSetupDraft(id, draft) {
  try {
    const drafts = JSON.parse(
      localStorage.getItem(DRIVE_SETUP_DRAFTS_KEY) || "{}",
    );
    drafts[id] = draft;
    localStorage.setItem(DRIVE_SETUP_DRAFTS_KEY, JSON.stringify(drafts));
  } catch {}
}
function removeDriveSetupDraft(id) {
  try {
    const drafts = JSON.parse(
      localStorage.getItem(DRIVE_SETUP_DRAFTS_KEY) || "{}",
    );
    delete drafts[id];
    localStorage.setItem(DRIVE_SETUP_DRAFTS_KEY, JSON.stringify(drafts));
  } catch {}
}
function readDriveSetupSkipped(id) {
  try {
    return (
      JSON.parse(localStorage.getItem(DRIVE_SETUP_SKIPPED_KEY) || "{}")[id] ||
      []
    );
  } catch {
    return [];
  }
}
function writeDriveSetupSkipped(id, skipped) {
  try {
    const all = JSON.parse(
      localStorage.getItem(DRIVE_SETUP_SKIPPED_KEY) || "{}",
    );
    all[id] = skipped;
    localStorage.setItem(DRIVE_SETUP_SKIPPED_KEY, JSON.stringify(all));
  } catch {}
}
function readRoundLocks(roundId) {
  try {
    const all = JSON.parse(
      localStorage.getItem(ROUND_LOCKS_STORAGE_KEY) || "{}",
    );
    return all?.[roundId] || { attendance: false, result: false };
  } catch {
    return { attendance: false, result: false };
  }
}
function writeRoundLock(roundId, field, locked) {
  const all = JSON.parse(localStorage.getItem(ROUND_LOCKS_STORAGE_KEY) || "{}"),
    next = {
      ...(all[roundId] || { attendance: false, result: false }),
      [field]: locked,
    };
  all[roundId] = next;
  localStorage.setItem(ROUND_LOCKS_STORAGE_KEY, JSON.stringify(all));
  return next;
}
const initialCompensation = {
  employment_type: "full_time",
  annual_ctc_lpa: "",
  fixed_pay_lpa: "",
  variable_pay_lpa: "",
  joining_bonus_inr: "",
  retention_bonus_inr: "",
  monthly_stipend_inr: "",
  internship_duration_months: "",
  ppo_ctc_lpa: "",
  other_benefits: "",
};
const initialDrive = {
  organization_id: "",
  title: "",
  purpose: "",
  role: "",
  drive_date: "",
  registration_opens_at: "",
  registration_closes_at: "",
  compensation_details: initialCompensation,
  eligible_course_ids: [],
  eligible_batches: [],
};
const numberOrNull = (value) =>
  value === "" || value == null ? null : Number(value);
const compensationCtc = (details) =>
  ["internship", "apprenticeship"].includes(details?.employment_type)
    ? numberOrNull(details.ppo_ctc_lpa)
    : numberOrNull(details?.annual_ctc_lpa);
const normalizeCompensation = (details) =>
  Object.fromEntries(
    Object.entries(details || {}).map(([key, value]) => [
      key,
      ["employment_type", "other_benefits"].includes(key)
        ? value || null
        : numberOrNull(value),
    ]),
  );
function compensationLabel(drive) {
  const details = drive?.compensation_details || {};
  if (["internship", "apprenticeship"].includes(details.employment_type)) {
    const parts = [];
    if (details.monthly_stipend_inr != null)
      parts.push(
        `₹${Number(details.monthly_stipend_inr).toLocaleString("en-IN")}/month`,
      );
    if (details.internship_duration_months)
      parts.push(`${details.internship_duration_months} months`);
    if (details.ppo_ctc_lpa != null)
      parts.push(
        `${details.employment_type === "internship" ? "PPO" : "Conversion"} ₹${details.ppo_ctc_lpa} LPA`,
      );
    return parts.join(" · ");
  }
  if (drive?.package_lpa != null) return `₹${drive.package_lpa} LPA CTC`;
  return "";
}
function CompensationFields({ value = initialCompensation, onChange }) {
  const set = (key, next) => onChange({ ...value, [key]: next });
  const numberField = (key, label, suffix = "") => (
    <label>
      {label}
      {suffix && <small>{suffix}</small>}
      <input
        type="number"
        min="0"
        step="0.01"
        value={value[key] ?? ""}
        onChange={(event) => set(key, event.target.value)}
        placeholder="Not specified"
      />
    </label>
  );
  return (
    <fieldset className="drive-compensation drive-setup-wide">
      <legend>Compensation package</legend>
      <p>
        Enter the headline package and its components. One-time bonuses stay
        separate from annual CTC.
      </p>
      <div className="drive-compensation-grid">
        <label>
          Employment type
          <small className="drive-compensation-hint-spacer" aria-hidden="true">
            &nbsp;
          </small>
          <select
            value={value.employment_type || "full_time"}
            onChange={(event) => set("employment_type", event.target.value)}
          >
            <option value="full_time">Full-time</option>
            <option value="internship">Internship</option>
            <option value="apprenticeship">Apprenticeship</option>
            <option value="contract">Contract</option>
            <option value="other">Other</option>
          </select>
        </label>
        {["internship", "apprenticeship"].includes(value.employment_type) ? (
          <>
            {numberField(
              "monthly_stipend_inr",
              value.employment_type === "internship"
                ? "Monthly stipend"
                : "Monthly apprentice pay",
              "₹ per month",
            )}
            {numberField("internship_duration_months", "Duration", "Months")}
            {numberField(
              "ppo_ctc_lpa",
              value.employment_type === "internship"
                ? "PPO annual CTC"
                : "Conversion annual CTC",
              "LPA, if offered",
            )}
          </>
        ) : (
          <>
            {numberField("annual_ctc_lpa", "Annual CTC", "LPA")}
            {numberField(
              "fixed_pay_lpa",
              "Fixed pay",
              "LPA, included in annual CTC",
            )}
            {numberField(
              "variable_pay_lpa",
              "Variable pay",
              "LPA, included in annual CTC",
            )}
          </>
        )}
        {numberField("joining_bonus_inr", "Joining bonus", "One-time ₹ amount")}
        {numberField(
          "retention_bonus_inr",
          "Retention bonus",
          "One-time/retention ₹ amount",
        )}
        <label className="drive-compensation-benefits">
          Benefits and notes
          <textarea
            rows="2"
            maxLength="2000"
            value={value.other_benefits || ""}
            onChange={(event) => set("other_benefits", event.target.value)}
            placeholder="Health cover, relocation, equity, meal or transport benefits…"
          />
        </label>
      </div>
    </fieldset>
  );
}
const initialRules = {
  course_ids: [],
  batches: [],
  specializations: [],
  min_cgpa: "",
  max_cgpa: "",
  min_class_10_percentage: "",
  min_class_12_percentage: "",
  min_graduation_percentage: "",
  max_active_backlogs: "",
  max_historical_backlogs: "",
  max_drives_registered: "",
  max_offers: "",
  allowed_placement_statuses: ["unplaced"],
  exclude_students_with_offers: false,
  manual_overrides: [],
};

export default function RecruitmentPage({ detailOnly = false }) {
  const { driveId } = useParams(),
    navigate = useNavigate(),
    [searchParams] = useSearchParams();
  const user = JSON.parse(localStorage.getItem("placement_user") || "{}"),
    canWrite =
      user.role === "admin" || user.permissions?.includes("drives:write"),
    canRecruitmentWrite =
      user.role === "admin" || user.permissions?.includes("recruitment:write"),
    canEditAttendance =
      canRecruitmentWrite ||
      user.permissions?.includes("recruitment:attendance");
  const driveFetchId = useRef(0);
  const [drives, setDrives] = useState([]),
    [options, setOptions] = useState({
      organizations: [],
      courses: [],
      batches: [],
      students: [],
    }),
    [selectedId, setSelectedId] = useState(""),
    [registrations, setRegistrations] = useState([]),
    [profileStudent, setProfileStudent] = useState(null),
    [savedEligible, setSavedEligible] = useState([]),
    [savedEligibleLoading, setSavedEligibleLoading] = useState(false),
    [savedEligibleSearch, setSavedEligibleSearch] = useState(""),
    [search, setSearch] = useState(""),
    [driveSearch, setDriveSearch] = useState(""),
    [driveOrganizationFilter, setDriveOrganizationFilter] = useState(""),
    [driveStatusFilter, setDriveStatusFilter] = useState(""),
    [driveSort, setDriveSort] = useState("created_desc"),
    [tab, setTab] = useState("overview"),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [createOpen, setCreateOpen] = useState(false),
    [windowOpen, setWindowOpen] = useState(false),
    [lateOpen, setLateOpen] = useState(false),
    [deleteTarget, setDeleteTarget] = useState(null),
    [deleteBusy, setDeleteBusy] = useState(false),
    [driveForm, setDriveForm] = useState(initialDrive),
    [windowForm, setWindowForm] = useState({
      registration_opens_at: "",
      registration_closes_at: "",
      reason: "",
    }),
    [lateForm, setLateForm] = useState({ student_id: "", reason: "" }),
    [rules, setRules] = useState(initialRules),
    [preview, setPreview] = useState(null),
    [eligibilitySearch, setEligibilitySearch] = useState(""),
    [eligibilityFilter, setEligibilityFilter] = useState("eligible"),
    [manualCsvName, setManualCsvName] = useState(""),
    [manualCsvRows, setManualCsvRows] = useState([]),
    [manualDecision, setManualDecision] = useState(null),
    [manualDecisionReason, setManualDecisionReason] = useState(""),
    [skippedSetupTabs, setSkippedSetupTabs] = useState([]);
  const selected =
    drives.find((d) => d.id === (driveId || selectedId)) ||
    (!driveId ? drives[0] : null);

  function resolveSetupTab(tabName) {
    setSkippedSetupTabs((current) => {
      const next = current.filter((item) => item !== tabName);
      if (selected?.id) writeDriveSetupSkipped(selected.id, next);
      return next;
    });
  }
  const visibleRegs = useMemo(
    () =>
      registrations.filter((r) =>
        `${r.students?.full_name || ""} ${r.students?.scholar_number || ""} ${r.students?.email || ""}`
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    [registrations, search],
  );
  const visibleSavedEligible = useMemo(
    () =>
      savedEligible
        .filter((row) => {
          const student = row.students || {};
          return `${student.full_name || ""} ${student.scholar_number || ""} ${student.email || ""} ${student.courses?.name || ""} ${student.batch || ""}`
            .toLowerCase()
            .includes(savedEligibleSearch.toLowerCase());
        })
        .sort((a, b) =>
          (a.students?.full_name || "").localeCompare(
            b.students?.full_name || "",
          ),
        ),
    [savedEligible, savedEligibleSearch],
  );
  const visibleDrives = useMemo(
    () => {
      const rows = drives.filter((drive) => {
        const matchesSearch = `${drive.title} ${drive.purpose || ""} ${drive.role || ""} ${drive.organizations?.name || ""} ${drive.status || ""}`
          .toLowerCase()
          .includes(driveSearch.toLowerCase());
        return (
          matchesSearch &&
          (!driveOrganizationFilter || drive.organization_id === driveOrganizationFilter) &&
          (!driveStatusFilter || getDriveStatus(drive) === driveStatusFilter)
        );
      });
      return rows.sort((a, b) => {
        if (driveSort === "company_asc" || driveSort === "company_desc") {
          const order = (a.organizations?.name || "").localeCompare(b.organizations?.name || "");
          return driveSort === "company_asc" ? order : -order;
        }
        if (driveSort === "created_desc" || driveSort === "created_asc") {
          const order = new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
          return driveSort === "created_desc" ? order : -order;
        }
        return 0;
      });
    },
    [drives, driveSearch, driveOrganizationFilter, driveStatusFilter, driveSort],
  );
  const driveOrganizations = useMemo(
    () => [...new Map(drives.filter((drive) => drive.organization_id).map((drive) => [drive.organization_id, drive.organizations?.name || "Organization"])).entries()].sort((a, b) => a[1].localeCompare(b[1])),
    [drives],
  );

  const upcoming = drives.filter((d) => d.status === "upcoming").length,
    active = drives.filter((d) => d.status === "active").length,
    closing = drives.filter(
      (d) =>
        d.registration_closes_at &&
        new Date(d.registration_closes_at) > Date.now() &&
        new Date(d.registration_closes_at) < Date.now() + 48 * 3600000,
    ).length;

  async function load() {
    const requestId = ++driveFetchId.current;
    setLoading(true);
    setError("");
    try {
      const [dr, op, ro] = await Promise.all([
        api.get("/campus-drives"),
        canWrite
          ? api.get("/campus-drives/options")
          : Promise.resolve({ data: { data: {} } }),
        api.get("/recruitment/options"),
      ]);
      if (requestId !== driveFetchId.current) return;
      const rows = dr.data.data || [];
      setDrives(rows);
      setOptions((v) => ({
        ...v,
        ...(op.data.data || {}),
        ...(ro.data.data || {}),
      }));
      setSelectedId((id) =>
        rows.some((d) => d.id === driveId)
          ? driveId
          : rows.some((d) => d.id === id)
            ? id
            : rows[0]?.id || "",
      );
    } catch (e) {
      if (requestId === driveFetchId.current) setError(errText(e));
    } finally {
      if (requestId === driveFetchId.current) setLoading(false);
    }
  }
  async function refreshDriveStatuses() {
    const requestId = ++driveFetchId.current;
    try {
      const { data } = await api.get("/campus-drives");
      if (requestId === driveFetchId.current) {
        const latestById = new Map(
          (data.data || []).map((drive) => [drive.id, drive.status]),
        );
        setDrives((current) =>
          current.map((drive) =>
            latestById.has(drive.id)
              ? {
                  ...drive,
                  status: latestById.get(drive.id),
                  derived_status: latestById.get(drive.id),
                }
              : drive,
          ),
        );
      }
    } catch (e) {
      if (requestId === driveFetchId.current) setError(errText(e));
    }
  }
  useEffect(() => {
    load();
  }, [driveId]);
  useEffect(() => {
    if (searchParams.get("create") === "1" && canWrite) setCreateOpen(true);
  }, [searchParams, canWrite]);
  useEffect(() => {
    if (
      driveId &&
      canWrite &&
      drives.some((d) => d.id === driveId) &&
      readDriveSetupDraft(driveId)
    )
      setCreateOpen(true);
  }, [driveId, drives, canWrite]);
  useEffect(() => {
    if (driveId && drives.some((d) => d.id === driveId)) setSelectedId(driveId);
  }, [driveId, drives]);
  useEffect(() => {
    setSkippedSetupTabs(selected?.id ? readDriveSetupSkipped(selected.id) : []);
  }, [selected?.id]);
  useEffect(() => {
    if (!selected?.id) return;
    let alive = true;
    api
      .get(`/recruitment/drives/${selected.id}/registrations`)
      .then((r) => {
        if (alive) setRegistrations(r.data.data || []);
      })
      .catch((e) => alive && setError(errText(e)));
    return () => {
      alive = false;
    };
  }, [selected?.id]);
  useEffect(() => {
    if (!selected?.id) {
      setSavedEligible([]);
      return;
    }
    let alive = true;
    setSavedEligibleLoading(true);
    api
      .get(`/recruitment/drives/${selected.id}/eligibility/saved`)
      .then((r) => {
        if (alive) setSavedEligible(r.data.data || []);
      })
      .catch((e) => alive && setError(errText(e)))
      .finally(() => alive && setSavedEligibleLoading(false));
    return () => {
      alive = false;
    };
  }, [selected?.id]);
  async function createDrive(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = {
        ...driveForm,
        drive_date: driveForm.drive_date,
        registration_opens_at: iso(driveForm.registration_opens_at),
        registration_closes_at: iso(driveForm.registration_closes_at),
        package_lpa: compensationCtc(driveForm.compensation_details),
        compensation_details: normalizeCompensation(
          driveForm.compensation_details,
        ),
        eligible_course_ids: driveForm.eligible_course_ids,
        eligible_batches: driveForm.eligible_batches,
      };
      const r = await api.post("/campus-drives", payload);
      setDrives((rows) => [r.data.data, ...rows]);
      setSelectedId(r.data.data.id);
      setCreateOpen(false);
      setDriveForm(initialDrive);
      setNotice(
        "Drive created. Configure and confirm its eligibility list before opening registration.",
      );
      setTab("overview");
      try {
        await api.post(`/recruitment/drives/${r.data.data.id}/process`);
        await load();
        setSelectedId(r.data.data.id);
      } catch {
        setNotice(
          "Drive created. Its hiring process could not be linked; configure rounds after retrying.",
        );
      }
      navigate(`/recruitment/drives/${r.data.data.id}`);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  async function confirmDeleteDrive() {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    setError("");
    try {
      await api.delete(`/campus-drives/${deleteTarget.id}`);
      setDrives((rows) => rows.filter((d) => d.id !== deleteTarget.id));
      setSelectedId((id) => (id === deleteTarget.id ? "" : id));
      if (selected?.id === deleteTarget.id) {
        setRegistrations([]);
        setSavedEligible([]);
        setPreview(null);
      }
      setNotice(
        `Drive \"${deleteTarget.title}\" and its related recruitment data were deleted.`,
      );
      setDeleteTarget(null);
    } catch (e) {
      setError(errText(e));
    } finally {
      setDeleteBusy(false);
    }
  }
  async function saveWindow(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api.patch(
        `/recruitment/drives/${selected.id}/registration-window`,
        {
          registration_opens_at: iso(windowForm.registration_opens_at) || null,
          registration_closes_at: iso(windowForm.registration_closes_at),
          reason: windowForm.reason,
        },
      );
      setDrives((rows) =>
        rows.map((d) =>
          d.id === selected.id ? { ...d, ...r.data.data, status: d.status } : d,
        ),
      );
      setWindowOpen(false);
      setNotice("Registration window updated and recorded in the audit log.");
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  async function lateRegister(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post(
        `/recruitment/drives/${selected.id}/late-registration`,
        lateForm,
      );
      const r = await api.get(
        `/recruitment/drives/${selected.id}/registrations`,
      );
      setRegistrations(r.data.data || []);
      setLateOpen(false);
      setLateForm({ student_id: "", reason: "" });
      setNotice("Late registration saved.");
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  function changeArray(key, value) {
    setRules((v) => ({
      ...v,
      [key]: v[key].includes(value)
        ? v[key].filter((x) => x !== value)
        : [...v[key], value],
    }));
    setPreview(null);
  }
  async function openEligibility() {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      const r = await api.get(
          `/recruitment/drives/${selected.id}/eligibility/rules`,
        ),
        saved = r.data.data || {};
      setRules({
        ...initialRules,
        ...saved,
        min_cgpa: saved.min_cgpa ?? "",
        max_cgpa: saved.max_cgpa ?? "",
        min_class_10_percentage: saved.min_class_10_percentage ?? "",
        min_class_12_percentage: saved.min_class_12_percentage ?? "",
        min_graduation_percentage: saved.min_graduation_percentage ?? "",
        max_active_backlogs: saved.max_active_backlogs ?? "",
        max_historical_backlogs: saved.max_historical_backlogs ?? "",
        max_drives_registered: saved.max_drives_registered ?? "",
        max_offers: saved.max_offers ?? "",
      });
      setEligibilitySearch("");
      setEligibilityFilter("eligible");
      setManualCsvName("");
      setManualCsvRows([]);
      setPreview(null);
      setTab("eligibility");
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  function changeRules(patch) {
    setRules((current) => ({ ...current, ...patch }));
    setPreview(null);
  }

  async function previewEligibility() {
    if (rules.academic_filter_error) {
      setError("The selected department and level have no matching courses.");
      return;
    }
    setBusy(true);
    setError("");
    setPreview(null);
    try {
      const body = serializeRules(rules);
      const r = await api.post(
        `/recruitment/drives/${selected.id}/eligibility/preview`,
        body,
      );
      setPreview(r.data.data);
      setEligibilityFilter("all");
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  async function saveEligibility() {
    if (!preview) return;
    setBusy(true);
    try {
      const r = await api.put(
        `/recruitment/drives/${selected.id}/eligibility`,
        serializeRules(rules),
      );
      const saved = await api.get(
        `/recruitment/drives/${selected.id}/eligibility/saved`,
      );
      resolveSetupTab("eligibility");
      setSavedEligible(saved.data.data || []);
      setPreview(null);
      setTab("overview");
      await load();
      setNotice(
        `${r.data.data.eligible} eligible students saved for this drive. Student registrations remain unchanged.`,
      );
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  const filteredEligible =
    preview?.items?.filter(
      (s) =>
        `${s.full_name} ${s.scholar_number}`
          .toLowerCase()
          .includes(eligibilitySearch.toLowerCase()) &&
        (eligibilityFilter === "all" ||
          (eligibilityFilter === "eligible" ? s.eligible : !s.eligible)),
    ) || [];
  function readManualEligibilityCsv(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setManualCsvName(file.name);
    setManualCsvRows([]);
    file
      .text()
      .then((text) => {
        const parsed = parseRoundCsv(text);
        if (parsed.error) {
          setError(parsed.error);
          return;
        }
        const headers = parsed.rows[0].map(normalizeCsvHeader),
          scholarIndex = headers.findIndex((x) =>
            ["scholar_number", "scholar_no", "roll_number", "roll_no"].includes(
              x,
            ),
          ),
          statusIndex = headers.findIndex((x) =>
            ["status", "decision", "eligibility"].includes(x),
          ),
          reasonIndex = headers.findIndex((x) =>
            ["reason", "override_reason"].includes(x),
          );
        if (scholarIndex < 0 || statusIndex < 0) {
          setError(
            "CSV must include scholar_number and status columns. Use eligible or excluded for status.",
          );
          return;
        }
        const students = new Map(
            options.students.map((x) => [
              String(x.scholar_number || "")
                .trim()
                .toLowerCase(),
              x,
            ]),
          ),
          seen = new Set();
        const rows = parsed.rows
          .slice(1)
          .map((values, index) => {
            const scholar = String(values[scholarIndex] || "").trim(),
              student = students.get(scholar.toLowerCase()),
              raw = String(values[statusIndex] || "")
                .trim()
                .toLowerCase(),
              status = [
                "eligible",
                "include",
                "included",
                "manual_include",
              ].includes(raw)
                ? "eligible"
                : [
                      "excluded",
                      "exclude",
                      "not eligible",
                      "manual_exclude",
                    ].includes(raw)
                  ? "excluded"
                  : "",
              reason =
                reasonIndex >= 0
                  ? String(values[reasonIndex] || "").trim()
                  : "Imported manual decision";
            const issues = [];
            if (!scholar) issues.push("Scholar number is required.");
            if (!student) issues.push("Student not found.");
            if (seen.has(scholar.toLowerCase()))
              issues.push("Duplicate scholar number.");
            if (scholar) seen.add(scholar.toLowerCase());
            if (!status) issues.push("Status must be eligible or excluded.");
            if (reason.length < 5)
              issues.push("Reason must be at least 5 characters.");
            return {
              rowNumber: index + 2,
              scholar,
              student,
              status,
              reason,
              issues,
            };
          })
          .filter((row) => row.scholar);
        if (!rows.length) {
          setError("The CSV has headers but no student rows.");
          return;
        }
        if (rows.length > 1000) {
          setError("Manual eligibility uploads are limited to 1,000 rows.");
          return;
        }
        setError("");
        setManualCsvRows(rows);
      })
      .catch(() => setError("Could not read this CSV file."));
  }
  function applyManualEligibilityCsv() {
    const valid = manualCsvRows.filter(
      (row) => !row.issues.length && row.student,
    );
    if (!valid.length) return;
    const replacements = new Map(
      valid.map((row) => [
        row.student.id,
        { student_id: row.student.id, status: row.status, reason: row.reason },
      ]),
    );
    setRules((current) => ({
      ...current,
      manual_overrides: [
        ...current.manual_overrides.filter(
          (row) => !replacements.has(row.student_id),
        ),
        ...replacements.values(),
      ],
    }));
    setPreview(null);
    setManualCsvRows([]);
    setNotice(
      `${valid.length} manual eligibility decision${valid.length === 1 ? "" : "s"} added. Preview again to apply them.`,
    );
  }
  function openManualDecision(student) {
    setManualDecision({
      student,
      action: student.eligible ? "excluded" : "eligible",
    });
    setManualDecisionReason("");
  }
  function confirmManualDecision(event) {
    event.preventDefault();
    if (!manualDecision || manualDecisionReason.trim().length < 5) return;
    const { student, action } = manualDecision,
      reason = manualDecisionReason.trim(),
      next = rules.manual_overrides.filter(
        (item) => item.student_id !== student.id,
      );
    next.push({ student_id: student.id, status: action, reason });
    setRules({ ...rules, manual_overrides: next });
    setPreview((old) => ({
      ...old,
      eligible: old.eligible + (action === "eligible" ? 1 : -1),
      items: old.items.map((item) =>
        item.id === student.id
          ? {
              ...item,
              eligible: action === "eligible",
              override: {
                eligibility_source:
                  action === "eligible" ? "manual_include" : "manual_exclude",
                override_reason: reason,
              },
            }
          : item,
      ),
    }));
    setManualDecision(null);
    setManualDecisionReason("");
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">CAMPUS RECRUITMENT</div>
          <h1>
            {detailOnly ? selected?.title || "Drive details" : "Recruitment"}
          </h1>
          <p>
            {detailOnly
              ? selected?.organizations?.name || "Campus drive information"
              : "Manage campus drives, registration windows, and recruitment progress."}
          </p>
        </div>
        {detailOnly ? (
          <Link className="button secondary-button" to="/recruitment">
            ← All campus drives
          </Link>
        ) : (
          canWrite && (
            <button
              className="button primary-button"
              onClick={() => setCreateOpen(true)}
            >
              <Plus size={15} /> Create drive
            </button>
          )
        )}
      </div>
      {error && (
        <div className="notice" role="alert">
          <CircleAlert size={15} />
          <span>{error}</span>
          <button
            className="icon-btn"
            onClick={() => setError("")}
            aria-label="Dismiss"
          >
            <X size={14} />
          </button>
        </div>
      )}
      <Toast message={notice} onClose={() => setNotice("")} />
      <div
        className={
          detailOnly
            ? "recruitment-layout recruitment-detail-layout"
            : "recruitment-layout recruitment-drive-list-layout"
        }
      >
        {!detailOnly && (
          <article className="panel drive-table-panel">
            <div className="panel-heading">
              <div>
                <h2>Campus drives</h2>
                <p>
                  {visibleDrives.length} of {drives.length} drives
                </p>
              </div>
              <button
                className="icon-btn"
                onClick={load}
                aria-label="Refresh drives"
                disabled={loading}
              >
                <RefreshCw size={14} />
              </button>
            </div>
            <div className="table-toolbar">
              <div className="table-search">
                <Search size={14} />
                <input
                  value={driveSearch}
                  onChange={(e) => setDriveSearch(e.target.value)}
                  placeholder="Search organization, drive, role…"
                  aria-label="Search campus drives"
                />
              </div>
              <div className="recruitment-drive-filters">
                <select
                  aria-label="Filter by organization"
                  value={driveOrganizationFilter}
                  onChange={(event) => setDriveOrganizationFilter(event.target.value)}
                >
                  <option value="">All organizations</option>
                  {driveOrganizations.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
                <select
                  aria-label="Filter by drive status"
                  value={driveStatusFilter}
                  onChange={(event) => setDriveStatusFilter(event.target.value)}
                >
                  <option value="">All statuses</option>
                  <option value="upcoming">Upcoming</option>
                  <option value="active">Active</option>
                  <option value="completed">Finished</option>
                </select>
                <select
                  aria-label="Sort campus drives"
                  value={driveSort}
                  onChange={(event) => setDriveSort(event.target.value)}
                >
                  <option value="created_desc">Recently added</option>
                  <option value="created_asc">Oldest created</option>
                  <option value="company_asc">Company A–Z</option>
                  <option value="company_desc">Company Z–A</option>
                </select>
              </div>
            </div>
            {loading ? (
              <div className="loading-box">Loading campus drives…</div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Organization</th>
                      <th>Campus drive</th>
                      <th>Purpose</th>
                      <th>Role</th>
                      <th>Drive date</th>
                      <th>Registration</th>
                      <th>Applied</th>
                      <th>Drive status</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleDrives.map((d) => (
                      <tr key={d.id}>
                        <td>{d.organizations?.name || "—"}</td>
                        <td>
                          <strong>{d.title}</strong>
                          {compensationLabel(d) && (
                            <small className="block-muted">
                              {compensationLabel(d)}
                            </small>
                          )}
                        </td>
                        <td>{d.purpose || "—"}</td>
                        <td>{d.role || "—"}</td>
                        <td>
                          {d.drive_date
                            ? new Date(
                                `${d.drive_date}T00:00:00`,
                              ).toLocaleDateString()
                            : "—"}
                        </td>
                        <td>
                          <span
                            className={`status-pill ${registrationState(d).replaceAll(" ", "-")}`}
                          >
                            {label(registrationState(d))}
                          </span>
                          <small className="block-muted">
                            {d.registration_closes_at
                              ? `Closes ${new Date(d.registration_closes_at).toLocaleString()}`
                              : "Window not set"}
                          </small>
                        </td>
                        <td>{d.drive_registrations?.length ?? 0}</td>
                        <td>
                          {/* ============================================================= */}
                          <span className={`status-pill ${getDriveStatus(d)}`}>
                            {getDriveStatusLabel(getDriveStatus(d))}
                          </span>
                          {/* ============================================================= */}
                        </td>
                        <td>
                          <div className="drive-row-actions">
                            <Link
                              className="button secondary-button drive-open-link"
                              to={`/recruitment/drives/${d.id}`}
                            >
                              Open drive <ChevronRight size={13} />
                            </Link>
                            {canWrite && (
                              <button
                                type="button"
                                className="danger-button drive-delete-button"
                                onClick={() => setDeleteTarget(d)}
                                aria-label={`Delete ${d.title}`}
                                title="Delete drive"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!visibleDrives.length && (
                      <tr>
                        <td colSpan="9" className="table-empty">
                          {drives.length
                            ? "No drives match your search."
                            : "No campus drives yet."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </article>
        )}
        {detailOnly && (
          <article className="panel process-detail">
            {selected ? (
              <>
                <div className="panel-heading">
                  <div>
                    <span className="eyebrow">
                      {selected.organizations?.name || "ORGANIZATION"}
                    </span>
                    <h2>{selected.title}</h2>
                    <p>
                      {selected.purpose ? `${selected.purpose} · ` : ""}
                      {selected.role || "Role not specified"} ·{" "}
                      {selected.drive_date}{" "}
                      {compensationLabel(selected)
                        ? `· ${compensationLabel(selected)}`
                        : ""}
                    </p>
                  </div>
                  <div className="recruitment-action-row">
                    <span
                      className={`status-pill ${selected.status || "upcoming"}`}
                    >
                      {getDriveStatusLabel(selected.status)}
                    </span>
                  </div>
                </div>
                <nav className="recruit-tabs" aria-label="Drive details">
                  {[
                    "overview",
                    "details",
                    "rounds",
                    "eligibility",
                    "registrations",
                    "bulk-results",
                    "offers",
                  ].map((t) => (
                    <button
                      key={t}
                      className={tab === t ? "active" : ""}
                      onClick={() =>
                        t === "eligibility" ? openEligibility() : setTab(t)
                      }
                    >
                      <span>
                        {t === "bulk-results"
                          ? "Bulk results"
                          : t === "details"
                            ? "Drive details"
                            : label(t)}
                      </span>
                      {skippedSetupTabs.includes(t) && (
                        <CircleAlert
                          className="drive-setup-skipped-icon"
                          size={14}
                          aria-label="Skipped during setup"
                          title="Skipped during setup"
                        />
                      )}
                    </button>
                  ))}
                </nav>
                {tab === "overview" && (
                  <>
                    <div className="recruitment-summary-grid">
                      <Summary
                        label="Saved eligible students"
                        value={savedEligible.length}
                        detail="Confirmed on this drive"
                      />
                      <Summary
                        label="Student registrations"
                        value={registrations.length}
                        detail="Students who applied"
                      />
                      <Summary
                        label="Registration status"
                        value={label(registrationState(selected))}
                        detail="Based on the registration window"
                      />
                      <Summary
                        label="Registration closes"
                        value={
                          selected.registration_closes_at
                            ? new Date(
                                selected.registration_closes_at,
                              ).toLocaleString()
                            : "Not set"
                        }
                        detail="Application deadline"
                      />
                    </div>
                    <div className="recruitment-action-row">
                      {canWrite && (
                        <>
                          <button
                            className="button secondary-button"
                            onClick={() => {
                              setWindowForm({
                                registration_opens_at: localInput(
                                  selected.registration_opens_at,
                                ),
                                registration_closes_at: localInput(
                                  selected.registration_closes_at,
                                ),
                                reason: "",
                              });
                              setWindowOpen(true);
                            }}
                          >
                            <Clock3 size={14} /> Extend / reopen
                          </button>
                          <button
                            className="button secondary-button"
                            onClick={openEligibility}
                          >
                            <Users size={14} /> Configure eligibility
                          </button>
                          <button
                            className="button secondary-button"
                            onClick={() => setLateOpen(true)}
                          >
                            <Plus size={14} /> Late registration
                          </button>
                        </>
                      )}
                    </div>
                    <p className="recruitment-hint">
                      Eligibility is the confirmed list allowed to apply.
                      Registrations count students who have applied. Preview
                      results stay separate until you confirm and save them.
                    </p>
                    <section className="saved-eligible-section">
                      <div className="saved-eligible-heading">
                        <div>
                          <span className="eyebrow">CONFIRMED LIST</span>
                          <h3>Saved eligible students</h3>
                          <p>
                            Students on this list can apply while registration
                            is open.
                          </p>
                        </div>
                        <span className="saved-eligible-count">
                          {savedEligible.length} students
                        </span>
                      </div>
                      <div className="table-toolbar saved-eligible-toolbar">
                        <div className="table-search">
                          <Search size={14} />
                          <input
                            value={savedEligibleSearch}
                            onChange={(e) =>
                              setSavedEligibleSearch(e.target.value)
                            }
                            placeholder="Search saved students"
                            aria-label="Search saved eligible students"
                          />
                        </div>
                      </div>
                      {savedEligibleLoading ? (
                        <div className="loading-box">
                          Loading saved eligible students…
                        </div>
                      ) : visibleSavedEligible.length ? (
                        <div className="table-wrap">
                          <table>
                            <thead>
                              <tr>
                                <th>Student</th>
                                <th>Scholar number</th>
                                <th>Course / batch</th>
                                <th>Eligibility source</th>
                              </tr>
                            </thead>
                            <tbody>
                              {visibleSavedEligible.map((row) => {
                                const student = row.students || {};
                                return (
                                  <tr key={row.student_id}>
                                    <td>
                                      <div className="student-summary">
                                        <strong>
                                          {student.full_name || "Student"}
                                        </strong>
                                        <span>{student.email || "—"}</span>
                                      </div>
                                    </td>
                                    <td>{student.scholar_number || "—"}</td>
                                    <td>
                                      {student.courses?.name || "—"} ·{" "}
                                      {student.batch || "—"}
                                    </td>
                                    <td>
                                      <span
                                        className={`saved-eligibility-source ${row.eligibility_source === "calculated" ? "is-calculated" : "is-manual"}`}
                                      >
                                        {label(row.eligibility_source)}
                                      </span>
                                      {row.override_reason && (
                                        <small className="block-muted">
                                          {row.override_reason}
                                        </small>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="saved-eligible-empty">
                          {savedEligible.length
                            ? "No saved students match your search."
                            : "No eligible students have been confirmed for this drive yet."}
                        </div>
                      )}
                    </section>
                  </>
                )}
                {tab === "details" && (
                  <DriveDetailsTab
                    drive={selected}
                    canWrite={canWrite}
                    skipped={skippedSetupTabs.includes("details")}
                    onSaved={(updated) =>
                      setDrives((rows) =>
                        rows.map((row) =>
                          row.id === updated.id ? { ...row, ...updated } : row,
                        ),
                      )
                    }
                  />
                )}
                {tab === "eligibility" && (
                  <div className="drive-detail-eligibility drive-setup-eligibility-form">
                    {skippedSetupTabs.includes("eligibility") && (
                      <div className="drive-setup-skipped-notice" role="status">
                        <CircleAlert size={16} />
                        <span>
                          This section was skipped during initial setup.
                          Configure and save eligibility below.
                        </span>
                      </div>
                    )}
                    <div className="drive-setup-section-title">
                      <span>DRIVE ELIGIBILITY</span>
                      <h3>Eligibility configuration</h3>
                      <p>
                        Review general academic requirements, drive-specific
                        criteria, and college-wide policy limits.
                      </p>
                    </div>
                    <section className="drive-setup-rule-section">
                      <div className="drive-setup-rule-heading">
                        <span className="drive-setup-rule-number">01</span>
                        <div>
                          <span className="eyebrow">DRIVE ELIGIBILITY</span>
                          <h4>Who can apply to this drive?</h4>
                          <p>
                            Filter courses by department and level, then select
                            matching specializations and graduation batches.
                          </p>
                        </div>
                      </div>
                      <div className="drive-setup-multi-grid">
                        <EligibilityAcademicFilters
                          courses={options.courses}
                          selectedCourseIds={rules.course_ids}
                          selectedSpecializations={rules.specializations}
                          onChange={changeRules}
                        />
                        <MultiSelectDropdown
                          label="Graduation batches"
                          placeholder="All batches"
                          options={options.batches.map((batch) => ({
                            value: batch,
                            label: String(batch),
                          }))}
                          selected={rules.batches}
                          onToggle={(value) => changeArray("batches", value)}
                        />
                        <MultiSelectDropdown
                          label="Allowed placement statuses"
                          placeholder="Choose placement statuses"
                          options={[
                            ["unplaced", "Unplaced"],
                            ["placed", "Placed"],
                            ["internship", "Internship"],
                            ["opted_out", "Opted out"],
                            ["debarred", "Debarred"],
                          ].map(([value, label]) => ({ value, label }))}
                          selected={rules.allowed_placement_statuses}
                          onToggle={(value) => {
                            if (
                              rules.allowed_placement_statuses.includes(
                                value,
                              ) &&
                              rules.allowed_placement_statuses.length === 1
                            )
                              return;
                            changeRules({
                              allowed_placement_statuses:
                                rules.allowed_placement_statuses.includes(value)
                                  ? rules.allowed_placement_statuses.filter(
                                      (item) => item !== value,
                                    )
                                  : [
                                      ...rules.allowed_placement_statuses,
                                      value,
                                    ],
                            });
                          }}
                        />
                        <label className="drive-setup-toggle">
                          <input
                            type="checkbox"
                            checked={rules.exclude_students_with_offers}
                            onChange={(event) =>
                              changeRules({
                                exclude_students_with_offers:
                                  event.target.checked,
                              })
                            }
                          />
                          Exclude students with active offers
                        </label>
                      </div>
                    </section>
                    <section className="drive-setup-rule-section">
                      <div className="drive-setup-rule-heading">
                        <span className="drive-setup-rule-number">02</span>
                        <div>
                          <span className="eyebrow">GENERAL ELIGIBILITY</span>
                          <h4>Academic and backlog requirements</h4>
                          <p>
                            These requirements shortlist students before college
                            policy is applied.
                          </p>
                        </div>
                      </div>
                      <div className="drive-setup-grid">
                        {[
                          ["min_cgpa", "Minimum CGPA", 10, "0.01"],
                          ["max_cgpa", "Maximum CGPA", 10, "0.01"],
                          [
                            "min_class_10_percentage",
                            "Minimum Class 10 %",
                            100,
                            "0.1",
                          ],
                          [
                            "min_class_12_percentage",
                            "Minimum Class 12 %",
                            100,
                            "0.1",
                          ],
                          [
                            "min_graduation_percentage",
                            "Minimum graduation %",
                            100,
                            "0.1",
                          ],
                          [
                            "max_active_backlogs",
                            "Maximum active backlogs",
                            null,
                            "1",
                          ],
                          [
                            "max_historical_backlogs",
                            "Maximum historical backlogs",
                            null,
                            "1",
                          ],
                        ].map(([key, name, max, step]) => (
                          <label key={key}>
                            {name}
                            <input
                              type="number"
                              min="0"
                              max={max || undefined}
                              step={step}
                              value={rules[key]}
                              onChange={(event) =>
                                changeRules({ [key]: event.target.value })
                              }
                              placeholder="No limit"
                            />
                          </label>
                        ))}
                      </div>
                    </section>
                    <details className="drive-setup-policy-box drive-setup-collapsible">
                      <summary className="drive-setup-rule-heading">
                        <span className="drive-setup-rule-number is-policy">
                          03
                        </span>
                        <div>
                          <span className="eyebrow">COLLEGE ELIGIBILITY</span>
                          <h4>College-wide participation limits</h4>
                          <p>
                            Apply limits to students who pass general and drive
                            eligibility. Results show eligible and excluded
                            students.
                          </p>
                        </div>
                      </summary>
                      <div className="drive-setup-policy-fields">
                        <label>
                          Maximum registered drives
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={rules.max_drives_registered}
                            onChange={(event) =>
                              changeRules({
                                max_drives_registered: event.target.value,
                              })
                            }
                            placeholder="No limit"
                          />
                        </label>
                        <label>
                          Maximum offers
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={rules.max_offers}
                            onChange={(event) =>
                              changeRules({ max_offers: event.target.value })
                            }
                            placeholder="No limit"
                          />
                        </label>
                      </div>
                    <div className="eligibility-manual-upload drive-setup-manual-upload drive-setup-combined-manual">
                      <div className="drive-setup-manual-summary">
                        <strong>Manual eligibility decisions</strong>
                        <p>
                          Upload student-specific include or exclude decisions.
                          Required columns: scholar_number, status. Optional:
                          reason.
                        </p>
                        <small>Use eligible or excluded for status.</small>
                      </div>
                      <label className="button secondary-button">
                        <Upload size={14} />
                        {manualCsvName || "Choose CSV"}
                        <input
                          type="file"
                          accept=".csv,text/csv"
                          onChange={readManualEligibilityCsv}
                        />
                      </label>
                      {manualCsvRows.length > 0 && (
                        <>
                          <span>
                            {
                              manualCsvRows.filter((row) => !row.issues.length)
                                .length
                            }{" "}
                            valid ·{" "}
                            {
                              manualCsvRows.filter((row) => row.issues.length)
                                .length
                            }{" "}
                            with issues
                          </span>
                          <button
                            type="button"
                            className="button primary-button"
                            onClick={applyManualEligibilityCsv}
                            disabled={
                              !manualCsvRows.some((row) => !row.issues.length)
                            }
                          >
                            Apply valid decisions
                          </button>
                          <div className="eligibility-upload-preview">
                            {manualCsvRows.slice(0, 8).map((row) => (
                              <div
                                key={row.rowNumber}
                                className={
                                  row.issues.length ? "has-issues" : ""
                                }
                              >
                                <span>
                                  Row {row.rowNumber} · {row.scholar || "—"}
                                </span>
                                <span>
                                  {row.student?.full_name || "Unknown student"}
                                </span>
                                <span>{row.status || "Invalid status"}</span>
                                <small>
                                  {row.issues.join(" ") || row.reason}
                                </small>
                              </div>
                            ))}
                            {manualCsvRows.length > 8 && (
                              <small>
                                and {manualCsvRows.length - 8} more rows…
                              </small>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                    </details>
                    {preview && (
                      <section className="drive-setup-eligibility-preview">
                        <div className="drive-setup-preview-summary">
                          <div>
                            <strong>{preview.eligible}</strong>
                            <span>Eligible after college policy</span>
                          </div>
                          <div>
                            <strong>{preview.total - preview.eligible}</strong>
                            <span>Excluded by policy or override</span>
                          </div>
                          <div>
                            <strong>{preview.total}</strong>
                            <span>Passed academic and drive rules</span>
                          </div>
                        </div>
                        <div className="drive-setup-preview-toolbar">
                          <label>
                            College policy result
                            <select
                              value={eligibilityFilter}
                              onChange={(event) =>
                                setEligibilityFilter(event.target.value)
                              }
                            >
                              <option value="all">
                                Show both ({preview.total})
                              </option>
                              <option value="eligible">
                                Eligible after policy ({preview.eligible})
                              </option>
                              <option value="excluded">
                                Excluded by policy (
                                {preview.total - preview.eligible})
                              </option>
                            </select>
                          </label>
                          <label className="table-search">
                            <Search size={14} />
                            <input
                              value={eligibilitySearch}
                              onChange={(event) =>
                                setEligibilitySearch(event.target.value)
                              }
                              placeholder="Search students"
                              aria-label="Search eligibility preview"
                            />
                          </label>
                          <span>{filteredEligible.length} students shown</span>
                        </div>
                        <div className="table-wrap drive-setup-eligibility-table">
                          <table>
                            <thead>
                              <tr>
                                <th>Student</th>
                                <th>Course / batch</th>
                                <th>CGPA</th>
                                <th>Preview decision</th>
                                <th>Reason</th>
                                <th>Manual override</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredEligible.slice(0, 300).map((student) => (
                                <tr
                                  key={student.id}
                                  className={
                                    student.eligible
                                      ? "eligibility-row-eligible"
                                      : "eligibility-row-excluded"
                                  }
                                >
                                  <td>
                                    <div className="student-summary">
                                      <strong>{student.full_name}</strong>
                                      <small className="block-muted">
                                        {student.scholar_number}
                                      </small>
                                    </div>
                                  </td>
                                  <td>
                                    {student.courses?.name || "—"} ·{" "}
                                    {student.batch || "—"}
                                  </td>
                                  <td>{student.cgpa ?? "Unknown"}</td>
                                  <td>
                                    <span
                                      className={`eligibility-decision ${student.eligible ? "is-eligible" : "is-excluded"}`}
                                    >
                                      <span className="eligibility-decision-dot" />
                                      {student.eligible
                                        ? "Eligible"
                                        : "Not eligible"}
                                    </span>
                                  </td>
                                  <td>
                                    {student.reasons?.join(", ") ||
                                      "Matches current criteria"}
                                    {student.override?.override_reason
                                      ? ` · ${student.override.override_reason}`
                                      : ""}
                                  </td>
                                  <td>
                                    <button
                                      type="button"
                                      className="button secondary-button"
                                      onClick={() =>
                                        openManualDecision(student)
                                      }
                                    >
                                      Manual{" "}
                                      {student.eligible ? "exclude" : "include"}
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          {!filteredEligible.length && (
                            <div className="table-empty">
                              No students match the current filters.
                            </div>
                          )}
                        </div>
                      </section>
                    )}
                    <footer className="drive-detail-eligibility-footer">
                      <button
                        type="button"
                        className="button secondary-button"
                        onClick={previewEligibility}
                        disabled={busy}
                      >
                        {busy ? "Checking…" : "Preview eligibility"}
                      </button>
                      <button
                        type="button"
                        className="button primary-button"
                        onClick={saveEligibility}
                        disabled={busy || !preview}
                      >
                        {busy ? "Saving…" : "Confirm and save eligible list"}
                      </button>
                    </footer>
                  </div>
                )}
                {tab === "registrations" && (
                  <>
                    <div className="round-toolbar">
                      <div>
                        <h3>Registered students</h3>
                        <p>
                          {registrations.length} registrations ·{" "}
                          {registrationState(selected)}
                        </p>
                      </div>
                      <div className="recruitment-action-row">
                        {canWrite && (
                          <button
                            className="button secondary-button"
                            onClick={() => {
                              setWindowForm({
                                registration_opens_at: localInput(
                                  selected.registration_opens_at,
                                ),
                                registration_closes_at: localInput(
                                  selected.registration_closes_at,
                                ),
                                reason: "",
                              });
                              setWindowOpen(true);
                            }}
                          >
                            Manage window
                          </button>
                        )}
                        {canWrite && (
                          <button
                            className="button secondary-button"
                            onClick={() => setLateOpen(true)}
                          >
                            Register student
                          </button>
                        )}
                      </div>
                    </div>
                    <BulkRegistrationUpload
                      drive={selected}
                      canWrite={canWrite}
                      students={options.students}
                      eligible={savedEligible}
                      registrations={registrations}
                      onComplete={async () => {
                        const result = await api.get(
                          `/recruitment/drives/${selected.id}/registrations`,
                        );
                        setRegistrations(result.data.data || []);
                      }}
                    />
                    <div className="table-toolbar candidate-toolbar">
                      <div className="table-search">
                        <Search size={14} />
                        <input
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Search registrations"
                          aria-label="Search registrations"
                        />
                      </div>
                    </div>
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Student</th>
                            <th>Course / batch</th>
                            <th>Registered</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleRegs.map((r) => (
                            <tr key={r.id}>
                              <td>
                                <button
                                  type="button"
                                  className="registration-student-link"
                                  onClick={() =>
                                    setProfileStudent({
                                      id: r.students?.id,
                                      name: r.students?.full_name,
                                      scholarNumber: r.students?.scholar_number,
                                    })
                                  }
                                >
                                  <span className="student-summary">
                                    <strong>
                                      {r.students?.full_name || "Student"}
                                    </strong>
                                    <span>
                                      {r.students?.scholar_number || "—"}
                                    </span>
                                  </span>
                                </button>
                              </td>
                              <td>
                                {r.students?.courses?.name || "—"} ·{" "}
                                {r.students?.batch || "—"}
                              </td>
                              <td>
                                {new Date(r.registered_at).toLocaleString()}
                              </td>
                              <td>
                                <span className="status-pill">
                                  {label(r.registration_status)}
                                </span>
                              </td>
                            </tr>
                          ))}
                          {!visibleRegs.length && (
                            <tr>
                              <td className="table-empty" colSpan="4">
                                No registrations found.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
                {tab === "rounds" && (
                  <RoundsTab
                    drive={selected}
                    canWrite={canRecruitmentWrite}
                    canEditAttendance={canEditAttendance}
                    skipped={skippedSetupTabs.includes("rounds")}
                    onResolved={() => resolveSetupTab("rounds")}
                    onStatusChange={refreshDriveStatuses}
                  />
                )}
                {tab === "bulk-results" && (
                  <BulkResultsTab
                    drive={selected}
                    canWrite={canRecruitmentWrite}
                    onStatusChange={refreshDriveStatuses}
                  />
                )}
                {tab === "offers" && (
                  <OffersTab drive={selected} canWrite={canRecruitmentWrite} />
                )}
              </>
            ) : loading ? (
              <div className="loading-box">Loading drive…</div>
            ) : (
              <Empty
                title="Drive not found"
                body="This drive may have been removed or you may not have access."
              />
            )}
          </article>
        )}
      </div>
      {createOpen && (
        <DriveSetupWizard
          key={`${driveId || "new"}-${searchParams.get("organization_id") || ""}`}
          resumeDriveId={driveId || "new"}
          initialOrganizationId={searchParams.get("organization_id") || ""}
          organizations={options.organizations}
          courses={options.courses}
          batches={options.batches}
          students={options.students}
          onClose={() => setCreateOpen(false)}
          onSkippedTabsChange={setSkippedSetupTabs}
          onComplete={async (drive, eligible, skipped) => {
            removeDriveSetupDraft(drive.id);
            removeDriveSetupDraft("new");
            writeDriveSetupSkipped(drive.id, skipped);
            writeDriveSetupSkipped("new", []);
            setSkippedSetupTabs(skipped);
            setDrives((rows) => [
              drive,
              ...rows.filter((row) => row.id !== drive.id),
            ]);
            setSelectedId(drive.id);
            setSavedEligible(eligible);
            setTab("overview");
            setCreateOpen(false);
            setNotice(
              "Drive setup completed. Set the drive and registration dates later in drive details.",
            );
            navigate(`/recruitment/drives/${drive.id}`);
            await load();
            setSelectedId(drive.id);
          }}
        />
      )}
      {deleteTarget && (
        <Modal
          title="Delete campus drive?"
          close={() => !deleteBusy && setDeleteTarget(null)}
        >
          <div className="drive-delete-confirm">
            <span className="drive-delete-confirm-icon">
              <Trash2 size={19} />
            </span>
            <p>
              You are about to permanently delete{" "}
              <strong>{deleteTarget.title}</strong> and its registrations,
              eligibility rules, job description, rounds, attendance, and
              results. Historical offers will remain and be unlinked from this
              drive. This cannot be undone.
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="button secondary-button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleteBusy}
              >
                Cancel
              </button>
              <button
                type="button"
                className="danger-button drive-delete-confirm-button"
                onClick={confirmDeleteDrive}
                disabled={deleteBusy}
              >
                <Trash2 size={14} />
                {deleteBusy ? "Deleting…" : "Delete drive"}
              </button>
            </div>
          </div>
        </Modal>
      )}
      {windowOpen && selected && (
        <Modal title="Registration window" close={() => setWindowOpen(false)}>
          <p className="recruitment-modal-help">
            Changes take effect immediately. Existing registrations remain
            unchanged. A reason is required and recorded.
          </p>
          <form onSubmit={saveWindow}>
            <label>
              Opens at (optional)
              <input
                type="datetime-local"
                value={windowForm.registration_opens_at}
                onChange={(e) =>
                  setWindowForm({
                    ...windowForm,
                    registration_opens_at: e.target.value,
                  })
                }
              />
            </label>
            <label>
              New closing time *
              <input
                type="datetime-local"
                required
                value={windowForm.registration_closes_at}
                onChange={(e) =>
                  setWindowForm({
                    ...windowForm,
                    registration_closes_at: e.target.value,
                  })
                }
              />
            </label>
            <label>
              Reason *
              <textarea
                required
                minLength="5"
                maxLength="1000"
                value={windowForm.reason}
                onChange={(e) =>
                  setWindowForm({ ...windowForm, reason: e.target.value })
                }
              />
            </label>
            <div className="modal-actions">
              <button
                type="button"
                className="button secondary-button"
                onClick={() => setWindowOpen(false)}
              >
                Cancel
              </button>
              <button className="button primary-button" disabled={busy}>
                Save window
              </button>
            </div>
          </form>
        </Modal>
      )}
      {lateOpen && selected && (
        <Modal
          title="Authorized late registration"
          close={() => setLateOpen(false)}
        >
          <p className="recruitment-modal-help">
            The student must be on this drive’s confirmed eligible list and meet
            current placement restrictions.
          </p>
          <form onSubmit={lateRegister}>
            <label>
              Eligible student *
              <select
                required
                value={lateForm.student_id}
                onChange={(e) =>
                  setLateForm({ ...lateForm, student_id: e.target.value })
                }
              >
                <option value="">Choose student</option>
                {options.students
                  .filter(
                    (s) =>
                      s.placement_status === "unplaced" &&
                      !s.barred_from_drives,
                  )
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} · {s.scholar_number}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Reason *
              <textarea
                required
                minLength="5"
                maxLength="1000"
                value={lateForm.reason}
                onChange={(e) =>
                  setLateForm({ ...lateForm, reason: e.target.value })
                }
              />
            </label>
            <div className="modal-actions">
              <button
                type="button"
                className="button secondary-button"
                onClick={() => setLateOpen(false)}
              >
                Cancel
              </button>
              <button className="button primary-button" disabled={busy}>
                Register student
              </button>
            </div>
          </form>
        </Modal>
      )}
      {manualDecision && (
        <div
          className="modal-backdrop eligibility-override-backdrop"
          onClick={() => setManualDecision(null)}
        >
          <section
            className="modal eligibility-override-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="eligibility-override-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <span className="eyebrow">MANUAL ELIGIBILITY</span>
                <h2 id="eligibility-override-title">
                  {manualDecision.action === "eligible" ? "Include" : "Exclude"}{" "}
                  student?
                </h2>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setManualDecision(null)}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>
            <p className="recruitment-modal-help">
              {manualDecision.student.full_name} ·{" "}
              {manualDecision.student.scholar_number}. Add a reason for this
              manual decision.
            </p>
            <form onSubmit={confirmManualDecision}>
              <label>
                Reason *
                <textarea
                  autoFocus
                  required
                  minLength={5}
                  maxLength={1000}
                  rows={4}
                  value={manualDecisionReason}
                  onChange={(event) =>
                    setManualDecisionReason(event.target.value)
                  }
                  placeholder="Explain why this student is being manually included or excluded…"
                />
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="button secondary-button"
                  onClick={() => setManualDecision(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="button primary-button"
                  disabled={manualDecisionReason.trim().length < 5}
                >
                  Confirm{" "}
                  {manualDecision.action === "eligible" ? "include" : "exclude"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {profileStudent && (
        <StudentProfileModal
          student={profileStudent}
          close={() => setProfileStudent(null)}
        />
      )}
    </>
  );
}
function DriveSetupWizard({
  organizations,
  courses,
  batches,
  students,
  onClose,
  onComplete,
  onSkippedTabsChange = () => {},
  resumeDriveId = "new",
  initialOrganizationId = "",
}) {
  const draft = readDriveSetupDraft(resumeDriveId),
    [step, setStep] = useState(draft?.step || 1),
    [form, setForm] = useState({
      ...(draft?.form || initialDrive),
      ...(initialOrganizationId
        ? { organization_id: initialOrganizationId }
        : {}),
    }),
    [description, setDescription] = useState(draft?.description || ""),
    [otherDetails, setOtherDetails] = useState(draft?.otherDetails || ""),
    [jdFile, setJdFile] = useState(null),
    [drive, setDrive] = useState(draft?.drive || null),
    [processId, setProcessId] = useState(draft?.processId || ""),
    [rounds, setRounds] = useState(draft?.rounds || []),
    [roundName, setRoundName] = useState(draft?.roundName || ""),
    [roundType, setRoundType] = useState(draft?.roundType || "aptitude"),
    [roundSchedule, setRoundSchedule] = useState(draft?.roundSchedule || ""),
    [editingRoundId, setEditingRoundId] = useState(draft?.editingRoundId || ""),
    [rules, setRules] = useState({ ...initialRules, ...(draft?.rules || {}) }),
    [skipped, setSkipped] = useState(
      draft?.skipped || readDriveSetupSkipped(resumeDriveId),
    ),
    [preview, setPreview] = useState(null),
    [manualCsvName, setManualCsvName] = useState(""),
    [manualCsvRows, setManualCsvRows] = useState([]),
    [previewFilter, setPreviewFilter] = useState("all"),
    [previewSearch, setPreviewSearch] = useState(""),
    [manualDecision, setManualDecision] = useState(null),
    [manualDecisionReason, setManualDecisionReason] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    const id = drive?.id || "new";
    writeDriveSetupDraft(id, {
      step,
      form,
      description,
      otherDetails,
      drive,
      processId,
      rounds,
      roundName,
      roundType,
      roundSchedule,
      editingRoundId,
      rules,
      skipped,
    });
    writeDriveSetupSkipped(id, skipped);
    onSkippedTabsChange(skipped);
    if (drive?.id) {
      removeDriveSetupDraft("new");
      writeDriveSetupSkipped("new", []);
    }
  }, [
    step,
    form,
    description,
    otherDetails,
    drive,
    processId,
    rounds,
    roundName,
    roundType,
    roundSchedule,
    editingRoundId,
    rules,
    skipped,
  ]);
  function markSkipped(tabName) {
    const next = [...new Set([...skipped, tabName])];
    setSkipped(next);
    writeDriveSetupSkipped(drive?.id || "new", next);
    onSkippedTabsChange(next);
    return next;
  }
  function clearSkipped(tabName) {
    const next = skipped.filter((item) => item !== tabName);
    setSkipped(next);
    writeDriveSetupSkipped(drive?.id || "new", next);
    onSkippedTabsChange(next);
    return next;
  }
  function changeRules(patch) {
    setRules((current) => ({ ...current, ...patch }));
    setPreview(null);
  }
  function readManualCsv(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setManualCsvName(file.name);
    setManualCsvRows([]);
    file
      .text()
      .then((text) => {
        const parsed = parseRoundCsv(text);
        if (parsed.error) {
          setError(parsed.error);
          return;
        }
        const headers = parsed.rows[0].map(normalizeCsvHeader),
          scholarIndex = headers.findIndex((value) =>
            ["scholar_number", "scholar_no", "roll_number", "roll_no"].includes(
              value,
            ),
          ),
          statusIndex = headers.findIndex((value) =>
            ["status", "decision", "eligibility"].includes(value),
          ),
          reasonIndex = headers.findIndex((value) =>
            ["reason", "override_reason"].includes(value),
          );
        if (scholarIndex < 0 || statusIndex < 0) {
          setError(
            "CSV must include scholar_number and status columns. Use eligible or excluded for status.",
          );
          return;
        }
        const byScholar = new Map(
            students.map((student) => [
              String(student.scholar_number || "")
                .trim()
                .toLowerCase(),
              student,
            ]),
          ),
          seen = new Set(),
          rows = parsed.rows
            .slice(1)
            .map((values, index) => {
              const scholar = String(values[scholarIndex] || "").trim(),
                student = byScholar.get(scholar.toLowerCase()),
                raw = String(values[statusIndex] || "")
                  .trim()
                  .toLowerCase(),
                status = [
                  "eligible",
                  "include",
                  "included",
                  "manual_include",
                ].includes(raw)
                  ? "eligible"
                  : [
                        "excluded",
                        "exclude",
                        "not eligible",
                        "manual_exclude",
                      ].includes(raw)
                    ? "excluded"
                    : "",
                reason =
                  reasonIndex >= 0
                    ? String(values[reasonIndex] || "").trim()
                    : "Imported manual decision",
                issues = [];
              if (!scholar) issues.push("Scholar number is required.");
              if (!student) issues.push("Student not found.");
              if (scholar && seen.has(scholar.toLowerCase()))
                issues.push("Duplicate scholar number.");
              if (scholar) seen.add(scholar.toLowerCase());
              if (!status) issues.push("Status must be eligible or excluded.");
              if (reason.length < 5)
                issues.push("Reason must be at least 5 characters.");
              return {
                rowNumber: index + 2,
                scholar,
                student,
                status,
                reason,
                issues,
              };
            })
            .filter((row) => row.scholar);
        if (!rows.length) {
          setError("The CSV has headers but no student rows.");
          return;
        }
        if (rows.length > 1000) {
          setError("Manual eligibility uploads are limited to 1,000 rows.");
          return;
        }
        setError("");
        setManualCsvRows(rows);
      })
      .catch(() => setError("Could not read this CSV file."));
  }
  function applyManualCsv() {
    const valid = manualCsvRows.filter(
      (row) => !row.issues.length && row.student,
    );
    if (!valid.length) return;
    const updates = new Map(
      valid.map((row) => [
        row.student.id,
        { student_id: row.student.id, status: row.status, reason: row.reason },
      ]),
    );
    setRules((current) => ({
      ...current,
      manual_overrides: [
        ...current.manual_overrides.filter(
          (row) => !updates.has(row.student_id),
        ),
        ...updates.values(),
      ],
    }));
    setPreview(null);
    setManualCsvRows([]);
  }
  async function uploadJd(driveId) {
    if (!jdFile) return;
    const ext = jdFile.name.split(".").pop()?.toLowerCase(),
      mime =
        ext === "pdf"
          ? "application/pdf"
          : ext === "doc"
            ? "application/msword"
            : ext === "docx"
              ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              : "";
    if (!mime) throw new Error("Choose a PDF, DOC, or DOCX job description.");
    if (jdFile.size > 3000000)
      throw new Error("Job descriptions must be 3 MB or smaller.");
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () =>
        reject(new Error("Could not read the selected job description."));
      reader.readAsDataURL(jdFile);
    });
    await api.post(`/campus-drives/${driveId}/job-description`, {
      file_name: jdFile.name,
      mime_type: mime,
      content_base64: dataUrl.split(",")[1],
    });
    setJdFile(null);
  }
  async function continueDetails(event, skippedDetails = false) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      let currentDrive = drive;
      if (!currentDrive) {
        const payload = {
          ...form,
          drive_date: null,
          registration_opens_at: null,
          registration_closes_at: null,
          package_lpa: compensationCtc(form.compensation_details),
          compensation_details: normalizeCompensation(
            form.compensation_details,
          ),
          description: description || null,
          other_details: otherDetails || null,
          eligible_course_ids: [],
          eligible_batches: [],
        };
        currentDrive = (await api.post("/campus-drives", payload)).data.data;
        setDrive(currentDrive);
      }
      let currentProcess = processId;
      if (!currentProcess) {
        const process = (
          await api.post(`/recruitment/drives/${currentDrive.id}/process`)
        ).data.data;
        currentProcess = process?.id;
        if (!currentProcess)
          throw new Error(
            "Drive created, but its recruitment process could not be linked. Retry to continue setup.",
          );
        setProcessId(currentProcess);
      }
      if (jdFile) await uploadJd(currentDrive.id);
      const skippedTabs = skippedDetails ? markSkipped("details") : skipped;
      writeDriveSetupSkipped(currentDrive.id, skippedTabs);
      writeDriveSetupSkipped("new", []);
      setStep(2);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  async function addRound(event) {
    event.preventDefault();
    if (!processId) return;
    setBusy(true);
    setError("");
    try {
      const body = {
        name: roundName,
        round_type: roundType,
        scheduled_at: roundSchedule
          ? new Date(roundSchedule).toISOString()
          : null,
      };
      if (editingRoundId) {
        const updated = (
          await api.patch(`/recruitment/rounds/${editingRoundId}`, body)
        ).data.data;
        setRounds((items) =>
          items.map((item) =>
            item.id === editingRoundId ? { ...item, ...updated } : item,
          ),
        );
      } else {
        const created = (
          await api.post(`/recruitment/${processId}/rounds`, body)
        ).data.data;
        setRounds((items) => [...items, created]);
      }
      if (skipped.includes("rounds")) clearSkipped("rounds");
      setEditingRoundId("");
      setRoundName("");
      setRoundType("aptitude");
      setRoundSchedule("");
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  function editSetupRound(round) {
    setEditingRoundId(round.id);
    setRoundName(round.name);
    setRoundType(round.round_type || "other");
    setRoundSchedule(localInput(round.scheduled_at));
    setError("");
  }
  function cancelRoundEdit() {
    setEditingRoundId("");
    setRoundName("");
    setRoundType("aptitude");
    setRoundSchedule("");
  }
  async function deleteSetupRound(round) {
    if (
      !window.confirm(
        `Delete “${round.name}” and its recruitment progress?`,
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await api.delete(`/recruitment/rounds/${round.id}`);
      setRounds((items) =>
        items
          .filter((item) => item.id !== round.id)
          .map((item, index) => ({ ...item, round_order: index + 1 })),
      );
      if (editingRoundId === round.id) cancelRoundEdit();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  async function previewEligibility() {
    if (rules.academic_filter_error) {
      setError("The selected department and level have no matching courses.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await api.post(
        `/recruitment/drives/${drive.id}/eligibility/preview`,
        serializeRules(rules),
      );
      setPreview(result.data.data);
      setPreviewFilter("all");
      setPreviewSearch("");
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  const wizardPreviewItems =
    preview?.items?.filter(
      (student) =>
        `${student.full_name} ${student.scholar_number}`
          .toLowerCase()
          .includes(previewSearch.toLowerCase()) &&
        (previewFilter === "all" ||
          (previewFilter === "eligible"
            ? student.eligible
            : !student.eligible)),
    ) || [];
  function openWizardManualDecision(student) {
    setManualDecision({
      student,
      action: student.eligible ? "excluded" : "eligible",
    });
    setManualDecisionReason("");
  }
  function confirmWizardManualDecision(event) {
    event.preventDefault();
    if (!manualDecision || manualDecisionReason.trim().length < 5) return;
    const { student, action } = manualDecision,
      reason = manualDecisionReason.trim();
    setRules((current) => ({
      ...current,
      manual_overrides: [
        ...current.manual_overrides.filter(
          (row) => row.student_id !== student.id,
        ),
        { student_id: student.id, status: action, reason },
      ],
    }));
    setPreview((current) => ({
      ...current,
      eligible: current.eligible + (action === "eligible" ? 1 : -1),
      items: current.items.map((row) =>
        row.id === student.id
          ? {
              ...row,
              eligible: action === "eligible",
              override: {
                eligibility_source:
                  action === "eligible" ? "manual_include" : "manual_exclude",
                override_reason: reason,
              },
            }
          : row,
      ),
    }));
    setManualDecision(null);
    setManualDecisionReason("");
  }
  async function finish(event) {
    event.preventDefault();
    if (!preview) return;
    setBusy(true);
    setError("");
    try {
      await api.put(
        `/recruitment/drives/${drive.id}/eligibility`,
        serializeRules(rules),
      );
      const saved = await api.get(
        `/recruitment/drives/${drive.id}/eligibility/saved`,
      );
      onComplete(drive, saved.data.data || [], skipped);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  async function skipStepOne() {
    if (
      !form.organization_id ||
      form.title.trim().length < 2 ||
      !form.purpose
    ) {
      setError(
        "Choose a company, enter a drive title, and select a purpose before continuing.",
      );
      return;
    }
    await continueDetails({ preventDefault() {} }, true);
  }
  async function skipRounds() {
    setBusy(true);
    setError("");
    try {
      if (processId) await api.delete(`/recruitment/${processId}/rounds`);
      setRounds([]);
      setEditingRoundId("");
      setRoundName("");
      setRoundType("aptitude");
      setRoundSchedule("");
      markSkipped("rounds");
      setStep(3);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  async function skipEligibility() {
    if (!drive) return;
    setBusy(true);
    setError("");
    try {
      await api.delete(`/recruitment/drives/${drive.id}/eligibility`);
      const next = markSkipped("eligibility");
      onComplete(drive, [], next);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  const steps = [
    ["Drive details", "Company, description and JD"],
    ["Rounds", "Build the interview process"],
    ["Eligibility", "Configure who can apply"],
  ];
  return (
    <div className="modal-backdrop drive-setup-backdrop">
      <section
        className="drive-setup-wizard"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drive-setup-title"
      >
        <header className="drive-setup-header">
          <div>
            <span className="eyebrow">RECRUITMENT SETUP</span>
            <h2 id="drive-setup-title">
              {drive?.title || "Create a campus drive"}
            </h2>
            <p>Complete setup now, or close and resume this drive later.</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close setup"
          >
            <X size={17} />
          </button>
        </header>
        <nav className="drive-setup-steps" aria-label="Drive setup steps">
          {steps.map((item, index) => {
            const wasSkipped = skipped.includes(
              ["details", "rounds", "eligibility"][index],
            );
            const isComplete = step > index + 1;
            return (
            <div
              key={item[0]}
              className={
                step === index + 1
                  ? "active"
                  : isComplete
                    ? wasSkipped
                      ? "skipped"
                      : "complete"
                    : ""
              }
            >
              <span>
                {isComplete ? (
                  wasSkipped ? (
                    <CircleAlert size={15} aria-label="Skipped" />
                  ) : (
                    <Check size={15} aria-label="Complete" />
                  )
                ) : (
                  index + 1
                )}
              </span>
              <div>
                <strong>{item[0]}</strong>
                <small>{item[1]}</small>
              </div>
            </div>
            );
          })}
        </nav>
        {error && (
          <div className="notice" role="alert">
            <CircleAlert size={15} />
            <span>{error}</span>
          </div>
        )}
        <main className="drive-setup-content">
          {step === 1 && (
            <form className="drive-setup-form" onSubmit={continueDetails}>
              <div className="drive-setup-section-title">
                <span>STEP 1</span>
                <h3>Drive details</h3>
                <p>
                  Add the company, role, job description, and supporting
                  information. Drive date and registration dates can be set
                  later.
                </p>
              </div>
              <div className="drive-setup-grid">
                <label>
                  Company *
                  <select
                    required
                    value={form.organization_id}
                    onChange={(e) =>
                      setForm({ ...form, organization_id: e.target.value })
                    }
                  >
                    <option value="">Select company</option>
                    {organizations.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Drive title *
                  <input
                    required
                    minLength="2"
                    maxLength="180"
                    value={form.title}
                    onChange={(e) =>
                      setForm({ ...form, title: e.target.value })
                    }
                    placeholder="e.g. Software Engineer Hiring"
                  />
                </label>
                <label>
                  Purpose *
                  <select
                    required
                    value={form.purpose}
                    onChange={(e) => {
                      const purpose = e.target.value,
                        type = purpose.toLowerCase().includes("internship")
                          ? "internship"
                          : purpose.toLowerCase().includes("apprenticeship")
                            ? "apprenticeship"
                            : form.compensation_details.employment_type;
                      setForm({
                        ...form,
                        purpose,
                        compensation_details: {
                          ...form.compensation_details,
                          employment_type: type,
                        },
                      });
                    }}
                  >
                    <option value="">Select purpose</option>
                    <option>Full-time placement</option>
                    <option>Internship</option>
                    <option>On-the-job training (OJT)</option>
                    <option>Apprenticeship</option>
                    <option>Other</option>
                  </select>
                </label>
                <label>
                  Role
                  <input
                    maxLength="200"
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    placeholder="Role or job title"
                  />
                </label>
                <CompensationFields
                  value={form.compensation_details}
                  onChange={(compensation_details) =>
                    setForm({ ...form, compensation_details })
                  }
                />
                <label className="drive-setup-wide">
                  Job description file{" "}
                  <small>PDF, DOC or DOCX · Up to 3 MB</small>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={(e) => setJdFile(e.target.files?.[0] || null)}
                  />
                  {jdFile && <small>{jdFile.name}</small>}
                </label>
                <label className="drive-setup-wide">
                  Drive description
                  <textarea
                    rows="4"
                    maxLength="10000"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Role summary, responsibilities, team, and hiring process…"
                  />
                </label>
                <label className="drive-setup-wide">
                  Other details
                  <textarea
                    rows="3"
                    maxLength="5000"
                    value={otherDetails}
                    onChange={(e) => setOtherDetails(e.target.value)}
                    placeholder="Location, work mode, required skills, benefits…"
                  />
                </label>
              </div>
              <footer className="drive-setup-footer">
                <button
                  type="button"
                  className="button secondary-button"
                  onClick={onClose}
                >
                  Cancel
                </button>
                <div>
                  <button className="button primary-button" disabled={busy}>
                    {busy ? "Saving drive…" : "Save details and continue"}
                  </button>
                </div>
              </footer>
            </form>
          )}
          {step === 2 && (
            <div className="drive-setup-form">
              <div className="drive-setup-section-title">
                <span>STEP 2</span>
                <h3>Create recruitment rounds</h3>
                <p>
                  Add the hiring stages for this drive. You can manage
                  attendance and results after setup.
                </p>
              </div>
              <form className="drive-setup-round-form" onSubmit={addRound}>
                <label>
                  Round name *
                  <input
                    required
                    minLength="2"
                    maxLength="120"
                    value={roundName}
                    onChange={(e) => setRoundName(e.target.value)}
                    placeholder="e.g. Technical interview"
                  />
                </label>
                <label>
                  Round type
                  <select
                    value={roundType}
                    onChange={(e) => setRoundType(e.target.value)}
                  >
                    {[
                      ["aptitude", "Aptitude"],
                      ["technical", "Technical"],
                      ["group_discussion", "Group discussion"],
                      ["hr", "HR"],
                      ["other", "Other"],
                    ].map(([value, name]) => (
                      <option key={value} value={value}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Schedule (optional)
                  <input
                    type="datetime-local"
                    value={roundSchedule}
                    onChange={(e) => setRoundSchedule(e.target.value)}
                  />
                </label>
                <button
                  className="button secondary-button"
                  disabled={busy || roundName.trim().length < 2}
                >
                  {busy
                    ? editingRoundId
                      ? "Saving…"
                      : "Adding…"
                    : editingRoundId
                      ? "Save changes"
                      : "Add round"}
                </button>
                {editingRoundId && (
                  <button
                    type="button"
                    className="button secondary-button"
                    onClick={cancelRoundEdit}
                    disabled={busy}
                  >
                    Cancel edit
                  </button>
                )}
              </form>
              {rounds.length ? (
                <div className="drive-setup-round-list">
                  {rounds.map((round, index) => (
                    <article key={round.id}>
                      <span>{String(index + 1).padStart(2, "0")}</span>
                      <div>
                        <strong>{round.name}</strong>
                        <small>
                          {label(round.round_type)}
                          {round.scheduled_at
                            ? ` · ${new Date(round.scheduled_at).toLocaleString()}`
                            : ""}
                        </small>
                      </div>
                      <button
                        type="button"
                        className="row-action"
                        onClick={() => editSetupRound(round)}
                        disabled={busy}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="danger-button drive-setup-round-delete"
                        onClick={() => deleteSetupRound(round)}
                        disabled={busy}
                      >
                        Delete
                      </button>
                      <Check size={16} />
                    </article>
                  ))}
                </div>
              ) : (
                <div className="drive-setup-empty">
                  Add at least one round to continue.
                </div>
              )}
              <footer className="drive-setup-footer">
                <button
                  type="button"
                  className="button secondary-button"
                  onClick={() => setStep(1)}
                >
                  Back
                </button>
                <div>
                  <button
                    type="button"
                    className="button secondary-button"
                    onClick={skipRounds}
                    disabled={busy}
                  >
                    {busy ? "Skipping…" : "Skip rounds"}
                  </button>
                  <button
                    type="button"
                    className="button primary-button"
                    disabled={!rounds.length}
                    onClick={() => {
                      clearSkipped("rounds");
                      setStep(3);
                    }}
                  >
                    Save rounds and continue
                  </button>
                </div>
              </footer>
            </div>
          )}
          {step === 3 && (
            <form
              className="drive-setup-form drive-setup-eligibility-form"
              onSubmit={finish}
            >
              <div className="drive-setup-section-title">
                <span>STEP 3</span>
                <h3>Eligibility configuration</h3>
                <p>
                  Set general academic requirements, drive-specific criteria,
                  and college-wide policy limits.
                </p>
              </div>
              <section className="drive-setup-rule-section">
                <div className="drive-setup-rule-heading">
                  <span className="drive-setup-rule-number">01</span>
                  <div>
                    <span className="eyebrow">DRIVE ELIGIBILITY</span>
                    <h4>Who can apply to this drive?</h4>
                    <p>
                      Filter courses by department and level, then choose
                      matching specializations and graduation batches.
                    </p>
                  </div>
                </div>
                <div className="drive-setup-multi-grid">
                  <EligibilityAcademicFilters
                    courses={courses}
                    selectedCourseIds={rules.course_ids}
                    selectedSpecializations={rules.specializations}
                    onChange={changeRules}
                  />
                  <MultiSelectDropdown
                    label="Graduation batches"
                    placeholder="All batches"
                    options={batches.map((batch) => ({
                      value: batch,
                      label: String(batch),
                    }))}
                    selected={rules.batches}
                    onToggle={(value) =>
                      changeRules({
                        batches: rules.batches.includes(value)
                          ? rules.batches.filter((item) => item !== value)
                          : [...rules.batches, value],
                      })
                    }
                  />
                  <MultiSelectDropdown
                    label="Allowed placement statuses"
                    placeholder="Choose placement statuses"
                    options={[
                      ["unplaced", "Unplaced"],
                      ["placed", "Placed"],
                      ["internship", "Internship"],
                      ["opted_out", "Opted out"],
                      ["debarred", "Debarred"],
                    ].map(([value, label]) => ({ value, label }))}
                    selected={rules.allowed_placement_statuses}
                    onToggle={(value) => {
                      if (
                        rules.allowed_placement_statuses.includes(value) &&
                        rules.allowed_placement_statuses.length === 1
                      )
                        return;
                      changeRules({
                        allowed_placement_statuses:
                          rules.allowed_placement_statuses.includes(value)
                            ? rules.allowed_placement_statuses.filter(
                                (item) => item !== value,
                              )
                            : [...rules.allowed_placement_statuses, value],
                      });
                    }}
                  />
                  <label className="drive-setup-toggle">
                    <input
                      type="checkbox"
                      checked={rules.exclude_students_with_offers}
                      onChange={(event) =>
                        changeRules({
                          exclude_students_with_offers: event.target.checked,
                        })
                      }
                    />
                    Exclude students with active offers
                  </label>
                </div>
              </section>
              <section className="drive-setup-rule-section">
                <div className="drive-setup-rule-heading">
                  <span className="drive-setup-rule-number">02</span>
                  <div>
                    <span className="eyebrow">GENERAL ELIGIBILITY</span>
                    <h4>Academic and backlog requirements</h4>
                    <p>
                      These requirements shortlist students before college
                      policy is applied.
                    </p>
                  </div>
                </div>
                <div className="drive-setup-grid">
                  {[
                    ["min_cgpa", "Minimum CGPA", 10, "0.01"],
                    ["max_cgpa", "Maximum CGPA", 10, "0.01"],
                    [
                      "min_class_10_percentage",
                      "Minimum Class 10 %",
                      100,
                      "0.1",
                    ],
                    [
                      "min_class_12_percentage",
                      "Minimum Class 12 %",
                      100,
                      "0.1",
                    ],
                    [
                      "min_graduation_percentage",
                      "Minimum graduation %",
                      100,
                      "0.1",
                    ],
                    [
                      "max_active_backlogs",
                      "Maximum active backlogs",
                      null,
                      "1",
                    ],
                    [
                      "max_historical_backlogs",
                      "Maximum historical backlogs",
                      null,
                      "1",
                    ],
                  ].map(([key, name, max, step]) => (
                    <label key={key}>
                      {name}
                      <input
                        type="number"
                        min="0"
                        max={max || undefined}
                        step={step}
                        value={rules[key]}
                        onChange={(event) =>
                          changeRules({ [key]: event.target.value })
                        }
                        placeholder="No limit"
                      />
                    </label>
                  ))}
                </div>
              </section>
              <details className="drive-setup-policy-box drive-setup-collapsible">
                <summary className="drive-setup-rule-heading">
                  <span className="drive-setup-rule-number is-policy">03</span>
                  <div>
                    <span className="eyebrow">COLLEGE ELIGIBILITY</span>
                    <h4>College-wide participation limits</h4>
                    <p>
                      Apply these limits to students who pass drive and general
                      eligibility. Preview both eligible and excluded students
                      below.
                    </p>
                  </div>
                </summary>
                <div className="drive-setup-policy-fields">
                  <label>
                    Maximum registered drives
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={rules.max_drives_registered}
                      onChange={(event) =>
                        changeRules({
                          max_drives_registered: event.target.value,
                        })
                      }
                      placeholder="No limit"
                    />
                  </label>
                  <label>
                    Maximum offers
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={rules.max_offers}
                      onChange={(event) =>
                        changeRules({ max_offers: event.target.value })
                      }
                      placeholder="No limit"
                    />
                  </label>
                </div>
              <div className="eligibility-manual-upload drive-setup-manual-upload drive-setup-combined-manual">
                <div className="drive-setup-manual-summary">
                  <strong>Manual eligibility decisions</strong>
                  <p>
                    Upload student-specific include or exclude decisions.
                    Required columns: scholar_number, status. Optional: reason.
                  </p>
                  <small>Use eligible or excluded for status.</small>
                </div>
                <label className="button secondary-button">
                  <Upload size={14} />
                  {manualCsvName || "Choose CSV"}
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    onChange={readManualCsv}
                  />
                </label>
                {manualCsvRows.length > 0 && (
                  <>
                    <span>
                      {manualCsvRows.filter((row) => !row.issues.length).length}{" "}
                      valid ·{" "}
                      {manualCsvRows.filter((row) => row.issues.length).length}{" "}
                      with issues
                    </span>
                    <button
                      type="button"
                      className="button primary-button"
                      onClick={applyManualCsv}
                      disabled={
                        !manualCsvRows.some((row) => !row.issues.length)
                      }
                    >
                      Apply valid decisions
                    </button>
                    <div className="eligibility-upload-preview">
                      {manualCsvRows.slice(0, 8).map((row) => (
                        <div
                          key={row.rowNumber}
                          className={row.issues.length ? "has-issues" : ""}
                        >
                          <span>
                            Row {row.rowNumber} · {row.scholar}
                          </span>
                          <span>
                            {row.student?.full_name || "Unknown student"}
                          </span>
                          <span>{row.status || "Invalid status"}</span>
                          <small>{row.issues.join(" ") || row.reason}</small>
                        </div>
                      ))}
                      {manualCsvRows.length > 8 && (
                        <small>and {manualCsvRows.length - 8} more rows…</small>
                      )}
                    </div>
                  </>
                )}
              </div>
              </details>
              {preview && (
                <section className="drive-setup-eligibility-preview">
                  <div className="drive-setup-preview-summary">
                    <div>
                      <strong>{preview.eligible}</strong>
                      <span>Eligible after college policy</span>
                    </div>
                    <div>
                      <strong>{preview.total - preview.eligible}</strong>
                      <span>Excluded by policy or override</span>
                    </div>
                    <div>
                      <strong>{preview.total}</strong>
                      <span>Passed academic and drive rules</span>
                    </div>
                  </div>
                  <div className="drive-setup-preview-toolbar">
                    <label>
                      College policy result
                      <select
                        value={previewFilter}
                        onChange={(event) =>
                          setPreviewFilter(event.target.value)
                        }
                      >
                        <option value="all">
                          All who passed rules ({preview.total})
                        </option>
                        <option value="eligible">
                          Eligible after policy ({preview.eligible})
                        </option>
                        <option value="excluded">
                          Excluded by policy ({preview.total - preview.eligible}
                          )
                        </option>
                      </select>
                    </label>
                    <label className="table-search">
                      <Search size={14} />
                      <input
                        value={previewSearch}
                        onChange={(event) =>
                          setPreviewSearch(event.target.value)
                        }
                        placeholder="Search students"
                        aria-label="Search eligibility preview"
                      />
                    </label>
                    <span>{wizardPreviewItems.length} students shown</span>
                  </div>
                  <div className="table-wrap drive-setup-eligibility-table">
                    <table>
                      <thead>
                        <tr>
                          <th>Student</th>
                          <th>Course / batch</th>
                          <th>CGPA</th>
                          <th>Preview decision</th>
                          <th>Reason</th>
                          <th>Manual override</th>
                        </tr>
                      </thead>
                      <tbody>
                        {wizardPreviewItems.slice(0, 300).map((student) => (
                          <tr
                            key={student.id}
                            className={
                              student.eligible
                                ? "eligibility-row-eligible"
                                : "eligibility-row-excluded"
                            }
                          >
                            <td>
                              <div className="student-summary">
                                <strong>{student.full_name}</strong>
                                <small className="block-muted">
                                  {student.scholar_number}
                                </small>
                              </div>
                            </td>
                            <td>
                              {student.courses?.name || "—"} ·{" "}
                              {student.batch || "—"}
                            </td>
                            <td>{student.cgpa ?? "Unknown"}</td>
                            <td>
                              <span
                                className={`eligibility-decision ${student.eligible ? "is-eligible" : "is-excluded"}`}
                              >
                                <span className="eligibility-decision-dot" />
                                {student.eligible ? "Eligible" : "Not eligible"}
                              </span>
                            </td>
                            <td>
                              {student.reasons?.join(", ") ||
                                "Matches current criteria"}
                              {student.override?.override_reason
                                ? ` · ${student.override.override_reason}`
                                : ""}
                            </td>
                            <td>
                              <button
                                type="button"
                                className="button secondary-button"
                                onClick={() =>
                                  openWizardManualDecision(student)
                                }
                              >
                                Manual{" "}
                                {student.eligible ? "exclude" : "include"}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {!wizardPreviewItems.length && (
                      <div className="table-empty">
                        No students match this filter.
                      </div>
                    )}
                  </div>
                </section>
              )}
              <footer className="drive-setup-footer">
                <button
                  type="button"
                  className="button secondary-button"
                  onClick={() => setStep(2)}
                >
                  Back
                </button>
                <div>
                  <button
                    type="button"
                    className="button secondary-button"
                    onClick={previewEligibility}
                    disabled={busy}
                  >
                    {busy ? "Previewing…" : "Preview eligibility"}
                  </button>
                  <button
                    type="button"
                    className="button secondary-button"
                    onClick={skipEligibility}
                    disabled={busy}
                  >
                    {busy ? "Saving…" : "Skip eligibility"}
                  </button>
                  <button
                    className="button primary-button"
                    disabled={busy || !preview}
                  >
                    {busy
                      ? "Saving eligibility…"
                      : "Save eligibility and finish"}
                  </button>
                </div>
              </footer>
            </form>
          )}
        </main>
        {manualDecision && (
          <div
            className="drive-setup-manual-dialog-backdrop"
            onClick={() => setManualDecision(null)}
          >
            <section
              className="drive-setup-manual-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="drive-setup-manual-dialog-title"
              onClick={(event) => event.stopPropagation()}
            >
              <div>
                <span className="eyebrow">MANUAL ELIGIBILITY</span>
                <h3 id="drive-setup-manual-dialog-title">
                  {manualDecision.action === "eligible" ? "Include" : "Exclude"}{" "}
                  student?
                </h3>
                <p>
                  {manualDecision.student.full_name} ·{" "}
                  {manualDecision.student.scholar_number}. Add a reason for this
                  decision.
                </p>
              </div>
              <form onSubmit={confirmWizardManualDecision}>
                <label>
                  Reason *
                  <textarea
                    required
                    minLength="5"
                    maxLength="1000"
                    rows={4}
                    autoFocus
                    value={manualDecisionReason}
                    onChange={(event) =>
                      setManualDecisionReason(event.target.value)
                    }
                    placeholder="Explain this manual decision…"
                  />
                </label>
                <footer>
                  <button
                    type="button"
                    className="button secondary-button"
                    onClick={() => setManualDecision(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="button primary-button"
                    disabled={manualDecisionReason.trim().length < 5}
                  >
                    Confirm{" "}
                    {manualDecision.action === "eligible"
                      ? "include"
                      : "exclude"}
                  </button>
                </footer>
              </form>
            </section>
          </div>
        )}
      </section>
    </div>
  );
}

function MultiSelectDropdown({
  label,
  placeholder,
  options,
  selected,
  onToggle,
}) {
  const dropdownRef = useRef(null);
  const chosen = options.filter((option) => selected.includes(option.value));
  const summary = chosen.length
    ? chosen.length === 1
      ? chosen[0].label
      : `${chosen.length} selected`
    : placeholder;
  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (
        dropdownRef.current?.open &&
        !dropdownRef.current.contains(event.target)
      ) {
        dropdownRef.current.open = false;
      }
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () =>
      document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, []);
  return (
    <details ref={dropdownRef} className="drive-setup-multi-select">
      <summary>
        <span>
          <small>{label}</small>
          <strong>{summary}</strong>
        </span>
        <ChevronDown size={15} />
      </summary>
      <div className="drive-setup-multi-options">
        {options.length ? (
          options.map((option) => (
            <label key={option.value}>
              <input
                type="checkbox"
                checked={selected.includes(option.value)}
                onChange={() => onToggle(option.value)}
              />
              <span>{option.label}</span>
            </label>
          ))
        ) : (
          <small>No options available</small>
        )}
      </div>
    </details>
  );
}

function EligibilityAcademicFilters({
  courses,
  selectedCourseIds,
  selectedSpecializations,
  onChange,
}) {
  const [department, setDepartment] = useState("");
  const [level, setLevel] = useState("");
  const departments = useMemo(
    () => [...new Set(courses.map((course) => course.school).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [courses],
  );
  const levels = useMemo(
    () => [...new Set(courses.map((course) => course.level).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [courses],
  );
  const filteredCourses = courses.filter(
    (course) => (!department || course.school === department) && (!level || course.level === level),
  );
  const hasAcademicFilter = Boolean(department || level);
  const visibleCourses = filteredCourses;
  const specializationOptions = [...new Set(
    courses.filter((course) => selectedCourseIds.includes(course.id)).flatMap((course) => course.specializations || []),
  )].sort((a, b) => a.localeCompare(b));
  function toggleCourse(courseId) {
    const nextCourseIds = selectedCourseIds.includes(courseId)
      ? selectedCourseIds.filter((id) => id !== courseId)
      : [...selectedCourseIds, courseId];
    const validSpecializations = new Set(
      courses.filter((course) => nextCourseIds.includes(course.id)).flatMap((course) => course.specializations || []),
    );
    onChange({
      course_ids: nextCourseIds,
      specializations: selectedSpecializations.filter((value) => validSpecializations.has(value)),
      academic_filter_error: false,
    });
  }
  function applyAcademicFilters(nextDepartment, nextLevel) {
    setDepartment(nextDepartment);
    setLevel(nextLevel);
    const matching = courses.filter(
      (course) => (!nextDepartment || course.school === nextDepartment) && (!nextLevel || course.level === nextLevel),
    );
    const validSpecializations = new Set(matching.flatMap((course) => course.specializations || []));
    onChange({
      course_ids: nextDepartment || nextLevel ? matching.map((course) => course.id) : [],
      specializations: selectedSpecializations.filter((value) => validSpecializations.has(value)),
      academic_filter_error: hasAcademicFilter && matching.length === 0,
    });
  }
  return <>
    <label className="drive-eligibility-filter">Department
      <select value={department} onChange={(event) => applyAcademicFilters(event.target.value, level)}>
        <option value="">All departments</option>{departments.map((item) => <option value={item} key={item}>{item}</option>)}
      </select>
    </label>
    <label className="drive-eligibility-filter">Level
      <select value={level} onChange={(event) => applyAcademicFilters(department, event.target.value)}>
        <option value="">All levels</option>{levels.map((item) => <option value={item} key={item}>{item}</option>)}
      </select>
    </label>
    <MultiSelectDropdown
      label="Eligible courses"
      placeholder="All courses"
      options={visibleCourses.map((course) => ({ value: course.id, label: course.name }))}
      selected={selectedCourseIds}
      onToggle={toggleCourse}
    />
    {hasAcademicFilter && filteredCourses.length === 0 && <p className="drive-eligibility-no-courses">No courses match this department and level.</p>}
    <MultiSelectDropdown
      label="Specializations"
      placeholder={selectedCourseIds.length ? "All specializations" : "Choose a course first"}
      options={specializationOptions.map((value) => ({ value, label: value }))}
      selected={selectedSpecializations}
      onToggle={(value) => onChange({
        specializations: selectedSpecializations.includes(value)
          ? selectedSpecializations.filter((item) => item !== value)
          : [...selectedSpecializations, value],
        academic_filter_error: false,
      })}
    />
  </>;
}

function DriveDetailsTab({ drive, canWrite, onSaved, skipped = false }) {
  const [title, setTitle] = useState(drive.title || ""),
    [purpose, setPurpose] = useState(drive.purpose || ""),
    [role, setRole] = useState(drive.role || ""),
    [driveDate, setDriveDate] = useState(drive.drive_date || ""),
    [compensation, setCompensation] = useState({
      ...initialCompensation,
      ...drive.compensation_details,
      annual_ctc_lpa:
        drive.compensation_details?.annual_ctc_lpa ?? drive.package_lpa ?? "",
    }),
    [description, setDescription] = useState(drive.description || ""),
    [otherDetails, setOtherDetails] = useState(drive.other_details || ""),
    [fileName, setFileName] = useState(drive.jd_file_name || ""),
    [file, setFile] = useState(null),
    [saving, setSaving] = useState(false),
    [uploading, setUploading] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  useEffect(() => {
    setTitle(drive.title || "");
    setPurpose(drive.purpose || "");
    setRole(drive.role || "");
    setDriveDate(drive.drive_date || "");
    setCompensation({
      ...initialCompensation,
      ...drive.compensation_details,
      annual_ctc_lpa:
        drive.compensation_details?.annual_ctc_lpa ?? drive.package_lpa ?? "",
    });
    setDescription(drive.description || "");
    setOtherDetails(drive.other_details || "");
    setFileName(drive.jd_file_name || "");
    setFile(null);
  }, [
    drive.id,
    drive.title,
    drive.purpose,
    drive.role,
    drive.drive_date,
    drive.compensation_details,
    drive.package_lpa,
    drive.description,
    drive.other_details,
    drive.jd_file_name,
  ]);
  async function saveDetails(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await api.patch(`/campus-drives/${drive.id}`, {
        title,
        purpose,
        role,
        drive_date: driveDate || null,
        package_lpa: compensationCtc(compensation),
        compensation_details: normalizeCompensation(compensation),
        description,
        other_details: otherDetails,
      });
      onSaved(result.data.data);
      setNotice("Drive details saved.");
    } catch (e) {
      setError(errText(e));
    } finally {
      setSaving(false);
    }
  }
  async function uploadJobDescription() {
    if (!file) return;
    const extension = file.name.split(".").pop()?.toLowerCase(),
      mimeType =
        extension === "pdf"
          ? "application/pdf"
          : extension === "doc"
            ? "application/msword"
            : extension === "docx"
              ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              : "";
    if (!mimeType) {
      setError("Choose a PDF, DOC, or DOCX job description.");
      return;
    }
    if (file.size > 3_000_000) {
      setError("Job descriptions must be 3 MB or smaller.");
      return;
    }
    setUploading(true);
    setError("");
    setNotice("");
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () =>
          reject(new Error("Could not read the selected file."));
        reader.readAsDataURL(file);
      });
      const result = await api.post(
        `/campus-drives/${drive.id}/job-description`,
        {
          file_name: file.name,
          mime_type: mimeType,
          content_base64: dataUrl.split(",")[1],
        },
      );
      setFileName(result.data.data.jd_file_name);
      setFile(null);
      onSaved({ ...drive, ...result.data.data });
      setNotice("Job description uploaded securely.");
    } catch (e) {
      setError(errText(e));
    } finally {
      setUploading(false);
    }
  }
  async function downloadJobDescription() {
    setError("");
    try {
      const result = await api.get(
          `/campus-drives/${drive.id}/job-description`,
        ),
        anchor = document.createElement("a");
      anchor.href = result.data.data.url;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.click();
    } catch (e) {
      setError(errText(e));
    }
  }
  return (
    <section className="drive-details-workspace">
      {skipped && (
        <div className="drive-setup-skipped-notice" role="status">
          <CircleAlert size={16} />
          <span>
            This section was skipped during initial setup. Add the job
            description and drive details below.
          </span>
        </div>
      )}
      <header className="drive-details-header">
        <div>
          <span className="eyebrow">DRIVE INFORMATION</span>
          <h3>Job description and details</h3>
          <p>
            Keep the role summary and hiring information with this campus drive.
          </p>
        </div>
        <span className="round-bulk-icon">
          <FileText size={18} />
        </span>
      </header>
      {error && (
        <div className="round-bulk-message is-error" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="round-bulk-message is-success" role="status">
          {notice}
        </div>
      )}
      <section className="drive-details-card">
        <div className="drive-details-section-heading">
          <div>
            <strong>Job description file</strong>
            <span>PDF, DOC, or DOCX · Up to 3 MB · Stored privately</span>
          </div>
          <FileText size={17} />
        </div>
        <div className="drive-jd-file-row">
          <div className="drive-jd-file-name">
            <FileText size={16} />
            <span>{fileName || "No job description uploaded"}</span>
          </div>
          {fileName && (
            <button
              type="button"
              className="button secondary-button"
              onClick={downloadJobDescription}
            >
              <Download size={14} /> Download
            </button>
          )}
          <label className="button secondary-button drive-jd-upload">
            <Upload size={14} />
            {uploading ? "Uploading…" : fileName ? "Replace JD" : "Upload JD"}
            <input
              type="file"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(event) => {
                setFile(event.target.files?.[0] || null);
                setError("");
              }}
              disabled={!canWrite || uploading}
            />
          </label>
          {file && (
            <>
              <small className="drive-jd-selected">{file.name}</small>
              <button
                type="button"
                className="button primary-button"
                onClick={uploadJobDescription}
                disabled={uploading}
              >
                {uploading ? "Uploading…" : "Save file"}
              </button>
            </>
          )}
        </div>
        {!canWrite && (
          <small className="drive-details-readonly">
            You have read-only access to drive details.
          </small>
        )}
      </section>
      <section className="drive-details-card">
        <div className="drive-details-section-heading">
          <div>
            <strong>Drive information</strong>
            <span>Edit the drive title, hiring details, and description.</span>
          </div>
          <FileText size={17} />
        </div>
        <form className="drive-details-form" onSubmit={saveDetails}>
          <label>
            Drive title *
            <input
              required
              minLength="2"
              maxLength="180"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              disabled={!canWrite}
            />
          </label>
          <div className="recruitment-form-grid">
            <label>
              Purpose
              <input
                maxLength="2000"
                value={purpose}
                onChange={(event) => setPurpose(event.target.value)}
                disabled={!canWrite}
              />
            </label>
            <label>
              Role
              <input
                maxLength="200"
                value={role}
                onChange={(event) => setRole(event.target.value)}
                disabled={!canWrite}
              />
            </label>
            <label>
              Drive date
              <input
                type="date"
                value={driveDate}
                onChange={(event) => setDriveDate(event.target.value)}
                disabled={!canWrite}
              />
            </label>
          </div>
          <CompensationFields value={compensation} onChange={setCompensation} />
          <label>
            Drive description
            <textarea
              rows="5"
              maxLength="10000"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Summarize the role, team, responsibilities, or hiring process…"
              disabled={!canWrite}
            />
            <small>{description.length}/10,000</small>
          </label>
          <label>
            Other drive details
            <textarea
              rows="4"
              maxLength="5000"
              value={otherDetails}
              onChange={(event) => setOtherDetails(event.target.value)}
              placeholder="Add location, work mode, required skills, benefits, or any other information…"
              disabled={!canWrite}
            />
            <small>{otherDetails.length}/5,000</small>
          </label>
          <div className="drive-details-form-footer">
            <span>
              Purpose: {drive.purpose || "Not specified"} · Role:{" "}
              {drive.role || "Not specified"} · Package:{" "}
              {drive.package_lpa == null
                ? "Not specified"
                : `${drive.package_lpa} LPA`}
            </span>
            {canWrite && (
              <button
                className="button primary-button"
                type="submit"
                disabled={saving}
              >
                {saving ? "Saving…" : "Save drive details"}
              </button>
            )}
          </div>
        </form>
      </section>
    </section>
  );
}

function serializeRules(r) {
  const out = {
    course_ids: r.course_ids,
    batches: r.batches,
    specializations: r.specializations,
    manual_overrides: r.manual_overrides,
    allowed_placement_statuses: r.allowed_placement_statuses,
    exclude_students_with_offers: r.exclude_students_with_offers,
  };
  for (const k of [
    "min_cgpa",
    "max_cgpa",
    "min_class_10_percentage",
    "min_class_12_percentage",
    "min_graduation_percentage",
    "max_active_backlogs",
    "max_historical_backlogs",
    "max_drives_registered",
    "max_offers",
  ])
    out[k] = r[k] === "" ? null : Number(r[k]);
  return out;
}

function normalizeCsvHeader(value) {
  return String(value || "")
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}
function parseRoundCsv(text) {
  const source = String(text || "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [],
    cell = "",
    quoted = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === '"') {
      if (quoted && source[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && source[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
    } else cell += char;
  }
  if (quoted) return { error: "CSV has an unclosed quoted field." };
  if (cell.length || row.length) {
    row.push(cell);
    if (row.some((value) => value.trim())) rows.push(row);
  }
  if (!rows.length) return { error: "CSV file is empty." };
  return { rows };
}

function registrationState(d) {
  if (!d.registration_opens_at || !d.registration_closes_at)
    return "not configured";
  const now = Date.now(),
    open = new Date(d.registration_opens_at).getTime(),
    close = new Date(d.registration_closes_at).getTime();
  if (now < open) return "scheduled";
  if (now >= close) return "closed";
  return close - now < 48 * 3600000 ? "closing soon" : "open";
}
function Metric({ label, value }) {
  return (
    <article className="metric-card">
      <div className="metric-top">{label}</div>
      <strong className="metric-value">{value ?? 0}</strong>
    </article>
  );
}
function Summary({ label, value, detail }) {
  return (
    <div className="recruitment-summary-cell">
      <small>{label}</small>
      <strong>{value}</strong>
      {detail && <span>{detail}</span>}
    </div>
  );
}
function Empty({ title, body }) {
  return (
    <div className="empty-state">
      <Activity size={22} />
      <strong>{title}</strong>
      <span>{body}</span>
    </div>
  );
}
function Modal({ title, close, children, wide = false }) {
  return (
    <div className="modal-backdrop">
      <section
        className={`modal recruitment-modal ${wide ? "recruitment-modal-wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="modal-heading">
          <div>
            <span className="eyebrow">DRIVE MANAGEMENT</span>
            <h2>{title}</h2>
          </div>
          <button className="icon-btn" onClick={close} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

function StudentProfileModal({ student, close }) {
  const [record, setRecord] = useState(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    api
      .get(`/students/${student.id}`)
      .then((response) => {
        if (alive) setRecord(response.data.data);
      })
      .catch((err) => {
        if (alive) setError(errText(err));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [student.id]);
  const readable = (value) =>
    value === null || value === undefined || value === ""
      ? "—"
      : typeof value === "boolean"
        ? value
          ? "Yes"
          : "No"
        : typeof value === "object"
          ? JSON.stringify(value)
          : String(value);
  const fieldName = (key) =>
    key.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
  const formatValue = (key, value) =>
    key === "resume_url" && value ? (
      <a href={value} target="_blank" rel="noreferrer">
        Open resume
      </a>
    ) : (
      readable(value)
    );
  const nested = record
    ? { Course: record.courses, Offers: record.offers }
    : {};
  const isInternalKey = (key) =>
    key === "id" || key.endsWith("_id") || key === "archived_at";
  const fields = record
    ? Object.entries(record).filter(
        ([key, value]) =>
          !["courses", "offers"].includes(key) &&
          !isInternalKey(key) &&
          value !== null &&
          value !== undefined &&
          value !== "",
      )
    : [];
  return (
    <div
      className="modal-backdrop student-profile-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <section
        className="modal student-profile-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`Student details: ${student.name || "Student"}`}
      >
        <div className="student-profile-topline">
          <div className="student-profile-avatar">
            {(record?.full_name || student.name || "S")
              .split(/\s+/)
              .map((part) => part[0])
              .slice(0, 2)
              .join("")
              .toUpperCase()}
          </div>
          <div className="student-profile-title">
            <span className="eyebrow">STUDENT PROFILE</span>
            <h2>{record?.full_name || student.name || "Student details"}</h2>
            <p>{record?.scholar_number || student.scholarNumber || ""}</p>
          </div>
          <button
            className="icon-btn"
            type="button"
            onClick={close}
            aria-label="Close student details"
          >
            <X size={16} />
          </button>
        </div>
        {loading ? (
          <div className="loading-box">Loading complete student record…</div>
        ) : error ? (
          <div className="form-error" role="alert">
            {error}
          </div>
        ) : (
          <>
            <div className="student-profile-grid">
              {fields.map(([key, value]) => (
                <div className="student-profile-field" key={key}>
                  <span>{fieldName(key)}</span>
                  <strong>{formatValue(key, value)}</strong>
                </div>
              ))}
            </div>
            {Object.entries(nested)
              .filter(
                ([, value]) => value && (!Array.isArray(value) || value.length),
              )
              .map(([heading, value]) => (
                <section className="student-profile-nested" key={heading}>
                  <h3>{heading}</h3>
                  {Array.isArray(value) ? (
                    <div className="student-profile-offers">
                      {value.map((offer) => (
                        <article key={offer.id || JSON.stringify(offer)}>
                          {Object.entries(offer)
                            .filter(
                              ([key, item]) =>
                                key !== "organizations" &&
                                !isInternalKey(key) &&
                                item !== null &&
                                item !== undefined &&
                                item !== "",
                            )
                            .map(([key, item]) => (
                              <div key={key}>
                                <span>{fieldName(key)}</span>
                                <strong>{readable(item)}</strong>
                              </div>
                            ))}
                          {offer.organizations?.name && (
                            <div>
                              <span>Organization</span>
                              <strong>{offer.organizations.name}</strong>
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="student-profile-field">
                      <span>Name</span>
                      <strong>{value.name || "—"}</strong>
                    </div>
                  )}
                </section>
              ))}
            <div className="student-profile-footer">
              <button
                type="button"
                className="button secondary-button"
                onClick={close}
              >
                Close
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
function RoundsTab({
  drive,
  canWrite,
  canEditAttendance = canWrite,
  skipped = false,
  onResolved = () => {},
  onStatusChange = () => {},
}) {
  const [processes, setProcesses] = useState([]),
    [active, setActive] = useState(""),
    [roundId, setRoundId] = useState(""),
    [people, setPeople] = useState([]),
    [roundName, setRoundName] = useState(""),
    [roundType, setRoundType] = useState("aptitude"),
    [roundScheduledAt, setRoundScheduledAt] = useState(""),
    [editingRoundId, setEditingRoundId] = useState(""),
    [busy, setBusy] = useState(false),
    [roundLocks, setRoundLocks] = useState({
      attendance: false,
      result: false,
    }),
    [lockConfirmation, setLockConfirmation] = useState(null),
    [peopleLoading, setPeopleLoading] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    api
      .get("/recruitment")
      .then((r) => {
        if (!alive) return;
        const rows = (r.data.data || []).filter(
          (p) => p.organization_id === drive.organization_id,
        );
        setProcesses(rows);
        const linked = rows.find((p) => p.id === drive.process_id) || rows[0];
        setActive(linked?.id || "");
      })
      .catch((e) => alive && setError(errText(e)));
    return () => {
      alive = false;
    };
  }, [drive.id, drive.organization_id, drive.process_id]);
  const process = processes.find((p) => p.id === active),
    rounds = process?.recruitment_rounds || [];
  useEffect(() => {
    setRoundId((id) =>
      rounds.some((r) => r.id === id) ? id : rounds[0]?.id || "",
    );
  }, [active, processes]);
  useEffect(() => {
    setRoundLocks(
      roundId ? readRoundLocks(roundId) : { attendance: false, result: false },
    );
  }, [roundId]);
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === ROUND_LOCKS_STORAGE_KEY)
        setRoundLocks(readRoundLocks(roundId));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [roundId]);
  useEffect(() => {
    if (!roundId) {
      setPeople([]);
      return;
    }
    let alive = true;
    setPeopleLoading(true);
    setError("");
    api
      .get(`/recruitment/rounds/${roundId}/students`)
      .then((r) => alive && setPeople(r.data.data.items || []))
      .catch((e) => alive && setError(errText(e)))
      .finally(() => alive && setPeopleLoading(false));
    return () => {
      alive = false;
    };
  }, [roundId]);
  async function addRound(e) {
    e.preventDefault();
    if (!active) return;
    setBusy(true);
    setError("");
    try {
      const body = {
        name: roundName,
        round_type: roundType,
        scheduled_at: roundScheduledAt
          ? new Date(roundScheduledAt).toISOString()
          : null,
      };
      const savedRound = editingRoundId
        ? (
            await api.patch(
              `/recruitment/rounds/${editingRoundId}`,
              body,
            )
          ).data.data
        : (
            await api.post(`/recruitment/${active}/rounds`, body)
          ).data.data;
      const refreshed = await api.get("/recruitment");
      setProcesses(
        (refreshed.data.data || []).filter(
          (p) => p.organization_id === drive.organization_id,
        ),
      );
      setRoundId(savedRound.id);
      setRoundName("");
      setRoundType("aptitude");
      setRoundScheduledAt("");
      setEditingRoundId("");
      onResolved();
      onStatusChange();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  function editRound(round) {
    setEditingRoundId(round.id);
    setRoundId(round.id);
    setRoundName(round.name);
    setRoundType(round.round_type || "other");
    setRoundScheduledAt(localInput(round.scheduled_at));
    setError("");
  }
  function cancelRoundEdit() {
    setEditingRoundId("");
    setRoundName("");
    setRoundType("aptitude");
    setRoundScheduledAt("");
    setError("");
  }
  async function deleteRound(round) {
    if (
      !window.confirm(
        `Delete “${round.name}” and its attendance, results, and recruitment progress?`,
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await api.delete(`/recruitment/rounds/${round.id}`);
      const allLocks = JSON.parse(
        localStorage.getItem(ROUND_LOCKS_STORAGE_KEY) || "{}",
      );
      delete allLocks[round.id];
      localStorage.setItem(ROUND_LOCKS_STORAGE_KEY, JSON.stringify(allLocks));
      const refreshed = await api.get("/recruitment");
      setProcesses(
        (refreshed.data.data || []).filter(
          (p) => p.organization_id === drive.organization_id,
        ),
      );
      if (editingRoundId === round.id) cancelRoundEdit();
      onStatusChange();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  async function update(id, body) {
    setBusy(true);
    setError("");
    try {
      const attendanceOnly =
        !canWrite && Object.keys(body).every((key) => key === "attendance_status");
      const r = await api.put(
        attendanceOnly
          ? `/recruitment/rounds/${roundId}/students/${id}/attendance`
          : `/recruitment/rounds/${roundId}/students/${id}`,
        body,
      );
      setPeople((rows) =>
        rows.map((x) => (x.id === id ? { ...x, progress: r.data.data } : x)),
      );
      if (
        body.attendance_status === "present" ||
        body.result_status !== undefined
      )
        onStatusChange();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  const currentRound = rounds.find((r) => r.id === roundId);
  const attendanceLocked = roundLocks.attendance,
    resultLocked = roundLocks.result;
  function confirmLockChange() {
    if (!lockConfirmation || !currentRound) return;
    setError("");
    try {
      const next = writeRoundLock(
        currentRound.id,
        lockConfirmation.field,
        lockConfirmation.locked,
      );
      setRoundLocks(next);
      setLockConfirmation(null);
    } catch (error) {
      setError(
        "Could not save this lock in browser storage. Check that local storage is available.",
      );
    }
  }
  return (
    <>
      {skipped && (
        <div className="drive-setup-skipped-notice" role="status">
          <CircleAlert size={16} />
          <span>
            Rounds were skipped during initial setup. Add the hiring stages for
            this drive below.
          </span>
        </div>
      )}
      <section className="rounds-management">
        <div className="round-toolbar">
          <div>
            <h3>Recruitment rounds</h3>
            <p>
              Each round has its own candidates and evaluation. Only students
              who pass advance.
            </p>
          </div>
        </div>
        {error && <div className="form-error">{error}</div>}
        {!process ? (
          <div className="empty-state">
            <strong>
              No recruitment process is linked to this organization
            </strong>
            <span>
              Create a hiring workflow from Organizations to configure rounds.
            </span>
          </div>
        ) : (
          <>
            {canWrite && (
              <section className="round-create-panel">
                <div className="round-create-copy">
                  <span className="eyebrow">WORKFLOW SETUP</span>
                  <h3>Add a round</h3>
                  <p>
                    Create a stage for candidates who advance through this
                    hiring process.
                  </p>
                </div>
                <form className="round-create-form" onSubmit={addRound}>
                  <label>
                    Round name *
                    <input
                      required
                      minLength="2"
                      maxLength="120"
                      value={roundName}
                      onChange={(e) => setRoundName(e.target.value)}
                      placeholder="e.g. Technical interview"
                    />
                  </label>
                  <label>
                    Round type
                    <select
                      value={roundType}
                      onChange={(e) => setRoundType(e.target.value)}
                    >
                      {[
                        ["aptitude", "Aptitude"],
                        ["technical", "Technical"],
                        ["group_discussion", "Group discussion"],
                        ["hr", "HR"],
                        ["other", "Other"],
                      ].map(([value, name]) => (
                        <option key={value} value={value}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Schedule (optional)
                    <input
                      type="datetime-local"
                      value={roundScheduledAt}
                      onChange={(e) => setRoundScheduledAt(e.target.value)}
                    />
                  </label>
                  <button
                    className="button secondary-button"
                    disabled={busy || !active || roundName.trim().length < 2}
                  >
                    {busy ? "Saving…" : editingRoundId ? "Save changes" : <><Plus size={14} /> Add round</>}
                  </button>
                  {editingRoundId && (
                    <button
                      type="button"
                      className="button secondary-button"
                      onClick={cancelRoundEdit}
                      disabled={busy}
                    >
                      Cancel edit
                    </button>
                  )}
                </form>
              </section>
            )}
            {rounds.length > 0 ? (
              <div className="round-workspace">
                <nav
                  className="round-tabs round-browser-tabs"
                  role="tablist"
                  aria-label="Recruitment rounds"
                >
                  {rounds.map((r, i) => (
                    <button
                      key={r.id}
                      type="button"
                      role="tab"
                      aria-selected={roundId === r.id}
                      className={`round-tab ${roundId === r.id ? "active" : ""}`}
                      onClick={() => setRoundId(r.id)}
                    >
                      <span>{String(i + 1).padStart(2, "0")}</span>
                      <strong>{r.name}</strong>
                    </button>
                  ))}
                </nav>
                <section className="round-panel" role="tabpanel">
                  {currentRound && (
                    <div className="round-panel-heading">
                      <div>
                        <span className="eyebrow">
                          ROUND{" "}
                          {String(currentRound.round_order).padStart(2, "0")} ·{" "}
                          {label(currentRound.round_type)}
                        </span>
                        <h3>{currentRound.name}</h3>
                        <p>
                          {currentRound.scheduled_at
                            ? new Date(
                                currentRound.scheduled_at,
                              ).toLocaleString()
                            : "No schedule set"}
                          {currentRound.round_order > 1
                            ? " · Candidates who passed the previous round"
                            : ""}
                        </p>
                      </div>
                      <div className="round-panel-actions">
                        <span className="round-candidate-count">
                          {people.length} candidate
                          {people.length === 1 ? "" : "s"}
                        </span>
                        {canWrite && (
                          <>
                            <button
                              type="button"
                              className="button secondary-button"
                              onClick={() => editRound(currentRound)}
                              disabled={busy}
                            >
                              Edit round
                            </button>
                            <button
                              type="button"
                              className="button danger-button"
                              onClick={() => deleteRound(currentRound)}
                              disabled={busy}
                            >
                              Delete round
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                  {currentRound && (
                    <BulkAttendanceUpload
                      roundId={currentRound.id}
                      roundName={currentRound.name}
                      people={people}
                      canWrite={canEditAttendance}
                      locked={attendanceLocked}
                      onComplete={async () => {
                        const refreshed = await api.get(
                          `/recruitment/rounds/${currentRound.id}/students`,
                        );
                        setPeople(refreshed.data.data.items || []);
                        onStatusChange();
                      }}
                    />
                  )}
                  {peopleLoading ? (
                    <div className="loading-box">Loading round candidates…</div>
                  ) : (
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Student</th>
                            <th>Course / batch</th>
                            <th>
                              <div className="round-column-heading">
                                <span>Attendance</span>
                                {canWrite && (
                                  <button
                                    type="button"
                                    className={`round-column-lock ${attendanceLocked ? "is-locked" : ""}`}
                                    aria-pressed={attendanceLocked}
                                    title={`${attendanceLocked ? "Unlock" : "Lock"} attendance updates`}
                                    onClick={() =>
                                      setLockConfirmation({
                                        field: "attendance",
                                        locked: !attendanceLocked,
                                      })
                                    }
                                  >
                                    {attendanceLocked ? (
                                      <Lock size={12} />
                                    ) : (
                                      <LockOpen size={12} />
                                    )}
                                    <span>
                                      {attendanceLocked ? "Locked" : "Unlocked"}
                                    </span>
                                  </button>
                                )}
                              </div>
                            </th>
                            <th>
                              <div className="round-column-heading">
                                <span>Result</span>
                                {canWrite && (
                                  <button
                                    type="button"
                                    className={`round-column-lock ${resultLocked ? "is-locked" : ""}`}
                                    aria-pressed={resultLocked}
                                    title={`${resultLocked ? "Unlock" : "Lock"} result updates`}
                                    onClick={() =>
                                      setLockConfirmation({
                                        field: "result",
                                        locked: !resultLocked,
                                      })
                                    }
                                  >
                                    {resultLocked ? (
                                      <Lock size={12} />
                                    ) : (
                                      <LockOpen size={12} />
                                    )}
                                    <span>
                                      {resultLocked ? "Locked" : "Unlocked"}
                                    </span>
                                  </button>
                                )}
                              </div>
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {people.map((s) => {
                            const attendance = s.progress?.attendance_status,
                              present = attendance === "present",
                              excused = attendance === "excused",
                              result = s.progress?.result_status || "pending";
                            return (
                              <tr key={s.id}>
                                <td>
                                  <div className="student-summary">
                                    <strong>{s.full_name}</strong>
                                    <span>{s.scholar_number}</span>
                                  </div>
                                </td>
                                <td>
                                  {s.courses?.name || "—"} · {s.batch || "—"}
                                </td>
                                <td>
                                  <label
                                    className={`attendance-toggle ${present ? "is-present" : excused ? "is-excused" : "is-absent"}`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={present}
                                      disabled={
                                        !canEditAttendance || busy || attendanceLocked
                                      }
                                      aria-label={`${present ? "Mark absent" : "Mark present"} for ${s.full_name}`}
                                      onChange={(e) =>
                                        update(s.id, {
                                          attendance_status: e.target.checked
                                            ? "present"
                                            : "absent",
                                        })
                                      }
                                    />
                                    <span
                                      className="attendance-switch"
                                      aria-hidden="true"
                                    >
                                      <span />
                                    </span>
                                    <span className="attendance-label">
                                      {excused
                                        ? "Excused"
                                        : present
                                          ? "Present"
                                          : "Absent"}
                                    </span>
                                  </label>
                                </td>
                                <td>
                                  <div className="round-result-control">
                                    <span
                                      className={`round-result-indicator result-${result}`}
                                    >
                                      <i aria-hidden="true" />
                                      {label(result)}
                                    </span>
                                    <select
                                      disabled={
                                        !canWrite ||
                                        busy ||
                                        resultLocked ||
                                        !present
                                      }
                                      title={
                                        present
                                          ? ""
                                          : "Mark the student present before entering a result."
                                      }
                                      className={`round-result-select result-${result}`}
                                      aria-label={`Result for ${s.full_name}`}
                                      value={result}
                                      onChange={(e) =>
                                        update(s.id, {
                                          result_status: e.target.value,
                                        })
                                      }
                                    >
                                      {[
                                        "pending",
                                        "passed",
                                        "failed",
                                        "on_hold",
                                        "withdrawn",
                                      ].map((v) => (
                                        <option key={v}>{v}</option>
                                      ))}
                                    </select>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                          {!people.length && (
                            <tr>
                              <td colSpan="4" className="table-empty">
                                {currentRound?.round_order > 1
                                  ? "No students have passed the previous round yet."
                                  : "No students registered for this drive yet."}
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            ) : (
              <div className="round-empty-state">
                <strong>No rounds have been added</strong>
                <span>Use “Add a round” above to create the first stage.</span>
              </div>
            )}
          </>
        )}
      </section>
      {lockConfirmation && (
        <div className="modal-backdrop round-lock-backdrop">
          <section
            className="modal round-lock-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="round-lock-title"
          >
            <div className="round-lock-icon">
              {lockConfirmation.locked ? (
                <Lock size={19} />
              ) : (
                <LockOpen size={19} />
              )}
            </div>
            <span className="eyebrow">
              {currentRound?.name || "Recruitment round"}
            </span>
            <h2 id="round-lock-title">
              {lockConfirmation.locked ? "Lock" : "Unlock"}{" "}
              {lockConfirmation.field === "attendance"
                ? "attendance"
                : "result"}{" "}
              updates?
            </h2>
            <p>
              {lockConfirmation.locked
                ? "This will disable changes to"
                : "This will allow changes to"}{" "}
              {lockConfirmation.field === "attendance"
                ? "attendance"
                : "results"}{" "}
              for this round until you{" "}
              {lockConfirmation.locked ? "unlock" : "lock"} them again.
            </p>
            <div className="round-lock-actions">
              <button
                type="button"
                className="button secondary-button"
                onClick={() => setLockConfirmation(null)}
                disabled={busy}
              >
                Cancel
              </button>
              <button
                type="button"
                className="button primary-button"
                onClick={confirmLockChange}
                disabled={busy}
              >
                {busy
                  ? "Saving…"
                  : lockConfirmation.locked
                    ? "Lock updates"
                    : "Unlock updates"}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

function BulkAttendanceUpload({
  roundId,
  roundName,
  people,
  canWrite,
  locked,
  onComplete,
}) {
  const [fileName, setFileName] = useState(""),
    [rows, setRows] = useState([]),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [progress, setProgress] = useState({ done: 0, total: 0 });
  function downloadTemplate() {
    const csv = [
      ["scholar_number", "attendance_status"],
      ...people.map((student) => [student.scholar_number, ""]),
    ]
      .map((row) =>
        row
          .map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`)
          .join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(
        new Blob([csv], { type: "text/csv;charset=utf-8" }),
      ),
      anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `round-${roundName.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-attendance.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }
  function onFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setError("");
    setNotice("");
    setRows([]);
    file
      .text()
      .then((text) => {
        const parsed = parseRoundCsv(text);
        if (parsed.error) {
          setError(parsed.error);
          return;
        }
        const headers = parsed.rows[0].map(normalizeCsvHeader),
          scholarColumn = headers.findIndex((value) =>
            ["scholar_number", "scholar_no", "roll_number", "roll_no"].includes(
              value,
            ),
          ),
          attendanceColumn = headers.findIndex((value) =>
            ["attendance_status", "attendance"].includes(value),
          );
        if (scholarColumn < 0 || attendanceColumn < 0) {
          setError(
            "CSV must include scholar_number and attendance_status columns.",
          );
          return;
        }
        const candidateMap = new Map(
            people.map((student) => [
              String(student.scholar_number || "")
                .trim()
                .toLowerCase(),
              student,
            ]),
          ),
          seen = new Set(),
          data = parsed.rows
            .slice(1)
            .map((values, index) => {
              const scholar = String(values[scholarColumn] || "").trim();
              if (!scholar) return null;
              const key = scholar.toLowerCase(),
                student = candidateMap.get(key),
                attendance = String(values[attendanceColumn] || "")
                  .trim()
                  .toLowerCase(),
                issues = [];
              if (!student) issues.push("Student is not in this round.");
              if (seen.has(key))
                issues.push("Duplicate scholar number in CSV.");
              seen.add(key);
              if (!["present", "absent", "excused"].includes(attendance))
                issues.push("Attendance must be present, absent, or excused.");
              return {
                rowNumber: index + 2,
                scholar,
                student,
                attendance,
                issues,
                saved: false,
              };
            })
            .filter(Boolean);
        if (!data.length) {
          setError("The CSV has headers but no student rows.");
          return;
        }
        if (data.length > 500) {
          setError("Attendance uploads are limited to 500 rows.");
          return;
        }
        setRows(data);
      })
      .catch(() => setError("Could not read this CSV file."));
  }
  async function apply() {
    const valid = rows.filter((row) => !row.issues.length && !row.saved);
    if (!valid.length) return;
    setBusy(true);
    setError("");
    setNotice("");
    setProgress({ done: 0, total: valid.length });
    let saved = 0;
    for (let i = 0; i < valid.length; i++) {
      const row = valid[i];
      try {
        await api.put(
          `/recruitment/rounds/${roundId}/students/${row.student.id}`,
          { attendance_status: row.attendance },
        );
        saved++;
        setRows((current) =>
          current.map((item) =>
            item.rowNumber === row.rowNumber ? { ...item, saved: true } : item,
          ),
        );
      } catch (e) {
        const message = errText(e);
        setRows((current) =>
          current.map((item) =>
            item.rowNumber === row.rowNumber
              ? { ...item, issues: [...item.issues, message] }
              : item,
          ),
        );
      }
      setProgress({ done: i + 1, total: valid.length });
    }
    try {
      await onComplete();
    } catch (e) {
      setError(errText(e));
    }
    setNotice(
      `${saved} attendance record${saved === 1 ? "" : "s"} saved for ${roundName}.`,
    );
    setBusy(false);
  }
  const validCount = rows.filter(
    (row) => !row.issues.length && !row.saved,
  ).length;
  return (
    <section className="round-bulk-section round-attendance-bulk">
      <div className="round-bulk-heading">
        <div>
          <span className="eyebrow">ROUND ATTENDANCE</span>
          <h3>Bulk upload attendance</h3>
          <p>
            Import present, absent, or excused status for students in this
            round.
          </p>
        </div>
        <span className="round-bulk-icon">
          <Users size={17} />
        </span>
      </div>
      <div className="round-bulk-toolbar">
        <div>
          <strong>{roundName}</strong>
          <span>
            {people.length} candidates · Use their scholar numbers in the CSV
          </span>
        </div>
        <button
          type="button"
          className="button secondary-button"
          onClick={downloadTemplate}
          disabled={!people.length || busy}
        >
          Download attendance template
        </button>
      </div>
      {locked && (
        <div className="round-bulk-message is-error" role="status">
          <Lock size={14} /> Attendance is locked for this round. Unlock it in
          the table above to upload.
        </div>
      )}
      {canWrite ? (
        <div className="round-bulk-upload-row">
          <label className={`round-csv-picker ${locked ? "is-locked" : ""}`}>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={onFileChange}
              disabled={!people.length || busy || locked}
            />
            <span className="button secondary-button">
              {locked ? (
                <>
                  <Lock size={13} /> Attendance upload locked
                </>
              ) : (
                "Choose CSV file"
              )}
            </span>
            <small>
              {fileName || "Required: scholar_number, attendance_status"}
            </small>
          </label>
        </div>
      ) : (
        <div className="round-bulk-message">
          You have read-only access to attendance.
        </div>
      )}
      {error && (
        <div className="round-bulk-message is-error" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="round-bulk-message is-success" role="status">
          {notice}
        </div>
      )}
      {rows.length > 0 && (
        <>
          <div className="round-bulk-preview-heading">
            <div>
              <strong>Attendance preview</strong>
              <span>
                {validCount} valid rows ready ·{" "}
                {rows.filter((row) => row.issues.length).length} rows need
                attention
              </span>
            </div>
            {busy && (
              <span>
                Saving {progress.done} of {progress.total}…
              </span>
            )}
          </div>
          <div className="table-wrap round-bulk-preview">
            <table>
              <thead>
                <tr>
                  <th>CSV row</th>
                  <th>Student</th>
                  <th>Attendance</th>
                  <th>Validation</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.rowNumber}
                    className={
                      row.issues.length
                        ? "has-issues"
                        : row.saved
                          ? "was-updated"
                          : ""
                    }
                  >
                    <td>{row.rowNumber}</td>
                    <td>
                      {row.student?.full_name || row.scholar}
                      <small className="block-muted">
                        {row.student?.scholar_number || "Not matched"}
                      </small>
                    </td>
                    <td>{label(row.attendance)}</td>
                    <td>
                      {row.saved ? (
                        <span className="bulk-row-status is-updated">
                          Saved
                        </span>
                      ) : row.issues.length ? (
                        <span className="bulk-row-status is-error">
                          {row.issues.join(" ")}
                        </span>
                      ) : (
                        <span className="bulk-row-status is-ready">Ready</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="round-bulk-actions">
            <button
              type="button"
              className="button primary-button"
              onClick={apply}
              disabled={busy || locked || !canWrite || !validCount}
            >
              {busy
                ? `Saving ${progress.done}/${progress.total}…`
                : "Apply attendance updates"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function OffersTab({ drive, canWrite }) {
  const [processes, setProcesses] = useState([]),
    [processId, setProcessId] = useState(""),
    [students, setStudents] = useState([]),
    [selectedId, setSelectedId] = useState(""),
    [searchText, setSearchText] = useState(""),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [offerState, setOfferState] = useState({});
  const [fileName, setFileName] = useState(""),
    [fileUrl, setFileUrl] = useState(""),
    [offerForm, setOfferForm] = useState({
      package: "",
      joiningDate: "",
      notes: "",
    }),
    [message, setMessage] = useState("");
  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .get("/recruitment")
      .then((r) => {
        if (!alive) return;
        const rows = (r.data.data || []).filter(
            (p) => p.organization_id === drive.organization_id,
          ),
          linked = rows.find((p) => p.id === drive.process_id) || rows[0];
        setProcesses(rows);
        setProcessId(linked?.id || "");
      })
      .catch((e) => alive && setError(errText(e)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [drive.id, drive.organization_id, drive.process_id]);
  const process = processes.find((p) => p.id === processId),
    rounds = process?.recruitment_rounds || [],
    lastRound = rounds.at(-1);
  useEffect(() => {
    if (!lastRound) {
      setStudents([]);
      setSelectedId("");
      return;
    }
    let alive = true;
    setLoading(true);
    api
      .get(`/recruitment/rounds/${lastRound.id}/students`)
      .then((r) => {
        if (!alive) return;
        const passed = (r.data.data.items || []).filter(
          (s) => s.progress?.result_status === "passed",
        );
        setStudents(passed);
        setSelectedId((id) =>
          passed.some((s) => s.id === id) ? id : passed[0]?.id || "",
        );
      })
      .catch((e) => alive && setError(errText(e)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [lastRound?.id]);
  const selected = students.find((s) => s.id === selectedId),
    filtered = students.filter((s) =>
      `${s.full_name || ""} ${s.scholar_number || ""} ${s.courses?.name || ""} ${s.batch || ""}`
        .toLowerCase()
        .includes(searchText.toLowerCase()),
    );
  useEffect(() => {
    if (!selected) return;
    const state = offerState[selected.id];
    setOfferForm({
      package: state?.package || "",
      joiningDate: state?.joiningDate || "",
      notes: state?.notes || "",
    });
    setFileName(state?.fileName || "");
    setFileUrl(state?.fileUrl || "");
    setMessage("");
  }, [selectedId]);
  function saveOfferDetails(e) {
    e.preventDefault();
    if (!selected) return;
    setOfferState((v) => ({
      ...v,
      [selected.id]: { ...v[selected.id], ...offerForm, fileName, fileUrl },
    }));
    setMessage(
      "Offer details saved in this page. They are not stored in the database.",
    );
  }
  function chooseLetter(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    const url = URL.createObjectURL(file);
    setFileName(file.name);
    setFileUrl(url);
    setOfferState((v) => ({
      ...v,
      [selected.id]: {
        ...v[selected.id],
        ...offerForm,
        fileName: file.name,
        fileUrl: url,
      },
    }));
    setMessage("Offer letter attached for this session only.");
  }
  function removeLetter() {
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    setFileUrl("");
    setFileName("");
    setOfferState((v) => ({
      ...v,
      [selected.id]: {
        ...v[selected.id],
        ...offerForm,
        fileName: "",
        fileUrl: "",
      },
    }));
  }
  return (
    <section className="offers-workspace">
      <header className="offers-heading">
        <div>
          <span className="eyebrow">OFFER MANAGEMENT</span>
          <h3>Final round selections</h3>
          <p>
            Students who passed the last round are ready for offer preparation.
            Offer details stay on this page for now.
          </p>
        </div>
        <div className="offers-total">
          <strong>{students.length}</strong>
          <span>selected</span>
        </div>
      </header>
      {processes.length > 1 && (
        <div className="offers-process-picker">
          <label>
            Hiring process
            <select
              value={processId}
              onChange={(e) => {
                setProcessId(e.target.value);
                setSelectedId("");
              }}
            >
              {processes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      {loading ? (
        <div className="loading-box">Loading final round selections…</div>
      ) : !process ? (
        <div className="round-empty-state">
          <strong>No recruitment process is linked</strong>
          <span>Link a hiring process and add rounds to prepare offers.</span>
        </div>
      ) : !lastRound ? (
        <div className="round-empty-state">
          <strong>No rounds have been added</strong>
          <span>Add recruitment rounds before managing offers.</span>
        </div>
      ) : !students.length ? (
        <div className="round-empty-state">
          <strong>No students have passed {lastRound.name} yet</strong>
          <span>
            Students will appear here after their final round result is marked
            as passed.
          </span>
        </div>
      ) : (
        <div className="offers-content">
          <div className="offers-candidate-panel">
            <div className="offers-candidate-toolbar">
              <div>
                <strong>{lastRound.name}</strong>
                <span>Passed final round</span>
              </div>
              <div className="table-search">
                <Search size={14} />
                <input
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Search students…"
                  aria-label="Search final round selections"
                />
              </div>
            </div>
            <div className="offers-candidate-list">
              {filtered.map((student) => (
                <button
                  type="button"
                  key={student.id}
                  className={`offers-candidate ${selectedId === student.id ? "active" : ""}`}
                  onClick={() => setSelectedId(student.id)}
                >
                  <span className="offers-avatar">
                    {(student.full_name || "?")
                      .split(/\s+/)
                      .map((x) => x[0])
                      .slice(0, 2)
                      .join("")
                      .toUpperCase()}
                  </span>
                  <span className="offers-candidate-info">
                    <strong>{student.full_name}</strong>
                    <small>
                      {student.scholar_number} ·{" "}
                      {student.courses?.name || "Course"} ·{" "}
                      {student.batch || "—"}
                    </small>
                  </span>
                  <span className="offers-passed">
                    <Check size={12} /> Passed
                  </span>
                </button>
              ))}
              {!filtered.length && (
                <div className="offers-list-empty">
                  No students match this search.
                </div>
              )}
            </div>
          </div>
          {selected && (
            <section className="offer-detail-panel">
              <header className="offer-detail-heading">
                <div>
                  <span className="eyebrow">SELECTED CANDIDATE</span>
                  <h3>{selected.full_name}</h3>
                  <p>
                    {selected.scholar_number} ·{" "}
                    {selected.courses?.name || "Course"} · Batch{" "}
                    {selected.batch || "—"}
                  </p>
                </div>
                <span className="offer-ready-pill">
                  <BriefcaseBusiness size={13} /> Offer preparation
                </span>
              </header>
              <div className="offer-letter-card">
                <div className="offer-letter-icon">
                  <FileText size={18} />
                </div>
                <div className="offer-letter-copy">
                  <strong>Offer letter</strong>
                  <span>
                    {fileName || "Attach a PDF or document for this candidate"}
                  </span>
                </div>
                {fileUrl && (
                  <a
                    className="icon-btn"
                    href={fileUrl}
                    download={fileName}
                    aria-label="Download offer letter"
                  >
                    <Download size={15} />
                  </a>
                )}
                {fileUrl && (
                  <button
                    type="button"
                    className="icon-btn offer-remove-letter"
                    onClick={removeLetter}
                    aria-label="Remove offer letter"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
                <label className="button secondary-button offer-upload-button">
                  <Upload size={14} />
                  {fileUrl ? "Replace file" : "Upload letter"}
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,application/pdf"
                    onChange={chooseLetter}
                    disabled={!canWrite}
                  />
                </label>
              </div>
              <form className="offer-details-form" onSubmit={saveOfferDetails}>
                <label>
                  Annual package (LPA)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder={
                      drive.package_lpa ? String(drive.package_lpa) : "e.g. 8.5"
                    }
                    value={offerForm.package}
                    onChange={(e) =>
                      setOfferForm((v) => ({ ...v, package: e.target.value }))
                    }
                    disabled={!canWrite}
                  />
                </label>
                <label>
                  Expected joining date
                  <input
                    type="date"
                    value={offerForm.joiningDate}
                    onChange={(e) =>
                      setOfferForm((v) => ({
                        ...v,
                        joiningDate: e.target.value,
                      }))
                    }
                    disabled={!canWrite}
                  />
                </label>
                <label className="offer-notes-field">
                  Internal notes
                  <textarea
                    rows="3"
                    maxLength="2000"
                    placeholder="Add offer preparation notes…"
                    value={offerForm.notes}
                    onChange={(e) =>
                      setOfferForm((v) => ({ ...v, notes: e.target.value }))
                    }
                    disabled={!canWrite}
                  />
                </label>
                <div className="offer-form-footer">
                  <small>
                    Offer letter and details are held in page state only;
                    reloading clears them.
                  </small>
                  {canWrite && (
                    <button type="submit" className="button primary-button">
                      <Check size={14} /> Save offer details
                    </button>
                  )}
                </div>
                {message && (
                  <div className="offer-session-message" role="status">
                    {message}
                  </div>
                )}
              </form>
            </section>
          )}
        </div>
      )}
    </section>
  );
}

function BulkRegistrationUpload({
  drive,
  canWrite,
  students,
  eligible,
  registrations,
  onComplete,
}) {
  const [fileName, setFileName] = useState(""),
    [rows, setRows] = useState([]),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  function onFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setError("");
    setNotice("");
    setRows([]);
    file
      .text()
      .then((text) => {
        const parsed = parseRoundCsv(text);
        if (parsed.error) {
          setError(parsed.error);
          return;
        }
        const headers = parsed.rows[0].map(normalizeCsvHeader),
          column = headers.findIndex((value) =>
            ["scholar_number", "scholar_no", "roll_number", "roll_no"].includes(
              value,
            ),
          );
        if (column < 0) {
          setError("CSV must include a scholar_number column.");
          return;
        }
        const people = new Map(
            students.map((student) => [
              String(student.scholar_number || "")
                .trim()
                .toLowerCase(),
              student,
            ]),
          ),
          allowed = new Set(eligible.map((item) => item.student_id)),
          already = new Set(
            registrations
              .filter((item) => item.registration_status === "registered")
              .map((item) => item.student_id),
          ),
          seen = new Set();
        const next = parsed.rows
          .slice(1)
          .map((values, index) => {
            const scholar = String(values[column] || "").trim();
            if (!scholar) return null;
            const key = scholar.toLowerCase(),
              student = people.get(key),
              issues = [];
            if (seen.has(key)) issues.push("Duplicate in CSV.");
            seen.add(key);
            if (!student) issues.push("Student not found or archived.");
            else if (already.has(student.id))
              issues.push("Already registered.");
            else if (!allowed.has(student.id))
              issues.push("Not eligible for this drive.");
            return {
              rowNumber: index + 2,
              scholar,
              student,
              issues,
              status: "ready",
            };
          })
          .filter(Boolean);
        if (!next.length) {
          setError("The CSV has no student rows.");
          return;
        }
        setRows(next);
      })
      .catch(() => setError("Could not read this CSV file."));
  }
  function downloadTemplate() {
    const csv = [
      ["scholar_number"],
      ...eligible.map((item) => [item.students?.scholar_number || ""]),
    ]
      .map((line) =>
        line
          .map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`)
          .join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(
        new Blob([csv], { type: "text/csv;charset=utf-8" }),
      ),
      anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "drive-registration-template.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }
  async function apply() {
    const ready = rows.filter(
      (row) => !row.issues.length && row.status === "ready",
    );
    if (!ready.length) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await api.post(
          `/recruitment/drives/${drive.id}/bulk-register`,
          { scholar_numbers: ready.map((row) => row.scholar) },
        ),
        byScholar = new Map(
          result.data.data.items.map((item) => [item.scholar_number, item]),
        );
      setRows((current) =>
        current.map((row) => {
          const saved = byScholar.get(row.scholar);
          return saved
            ? {
                ...row,
                status: saved.status,
                issues: saved.status === "registered" ? [] : [saved.reason],
              }
            : row;
        }),
      );
      await onComplete();
      setNotice(
        `${result.data.data.registered} registered · ${result.data.data.rejected} rejected after server verification.`,
      );
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  const readyCount = rows.filter(
    (row) => !row.issues.length && row.status === "ready",
  ).length;
  return (
    <section className="round-bulk-section registration-bulk-section">
      <div className="round-bulk-heading">
        <div>
          <span className="eyebrow">DRIVE REGISTRATIONS</span>
          <h3>Bulk upload registrations</h3>
          <p>
            Upload scholar numbers. Each student is checked against this drive’s
            saved eligible list before registration.
          </p>
        </div>
        <span className="round-bulk-icon">
          <Upload size={17} />
        </span>
      </div>
      {!eligible.length && (
        <div className="round-bulk-message is-error">
          No confirmed eligible students are saved for this drive. Confirm and
          save eligibility before uploading registrations.
        </div>
      )}
      <div className="round-bulk-upload-row">
        <label className="round-csv-picker">
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={onFileChange}
            disabled={!canWrite || busy || !eligible.length}
          />
          <span className="button secondary-button">Choose CSV file</span>
          <small>{fileName || "CSV with scholar_number column"}</small>
        </label>
        <button
          type="button"
          className="button secondary-button"
          onClick={downloadTemplate}
          disabled={!eligible.length}
        >
          Download eligible list template
        </button>
      </div>
      {!canWrite && (
        <div className="round-bulk-message">
          You have read-only access to registrations.
        </div>
      )}
      {error && (
        <div className="round-bulk-message is-error" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="round-bulk-message is-success" role="status">
          {notice}
        </div>
      )}
      {rows.length > 0 && (
        <>
          <div className="round-bulk-preview-heading">
            <div>
              <strong>Registration preview</strong>
              <span>
                {readyCount} eligible rows ready ·{" "}
                {
                  rows.filter(
                    (row) => row.issues.length || row.status === "rejected",
                  ).length
                }{" "}
                rows will be skipped
              </span>
            </div>
            {busy && <span>Verifying and registering…</span>}
          </div>
          <div className="table-wrap round-bulk-preview">
            <table>
              <thead>
                <tr>
                  <th>S.No.</th>
                  <th>Student</th>
                  <th>Eligibility check</th>
                  <th>Registration</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr
                    key={row.rowNumber}
                    className={
                      row.issues.length
                        ? "has-issues"
                        : row.status === "registered"
                          ? "was-updated"
                          : ""
                    }
                  >
                    <td>{index + 1}</td>
                    <td>
                      {row.student?.full_name || row.scholar}
                      <small className="block-muted">{row.scholar}</small>
                    </td>
                    <td>
                      {row.student
                        ? eligible.some(
                            (item) => item.student_id === row.student.id,
                          )
                          ? "Eligible for this drive"
                          : "Not eligible for this drive"
                        : "Student not found"}
                    </td>
                    <td>
                      {row.status === "registered" ? (
                        <span className="bulk-row-status is-updated">
                          Registered
                        </span>
                      ) : row.issues.length ? (
                        <span className="bulk-row-status is-error">
                          {row.issues.join(" ")}
                        </span>
                      ) : (
                        <span className="bulk-row-status is-ready">Ready</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="round-bulk-actions">
            <button
              type="button"
              className="button primary-button"
              onClick={apply}
              disabled={busy || !canWrite || !readyCount}
            >
              {busy ? "Processing…" : "Register eligible students"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function BulkResultsTab({ drive, canWrite, onStatusChange = () => {} }) {
  const [processes, setProcesses] = useState([]),
    [active, setActive] = useState(""),
    [bulkRoundId, setBulkRoundId] = useState(""),
    [bulkPeople, setBulkPeople] = useState([]),
    [bulkPeopleLoading, setBulkPeopleLoading] = useState(false),
    [bulkFileName, setBulkFileName] = useState(""),
    [bulkRows, setBulkRows] = useState([]),
    [bulkError, setBulkError] = useState(""),
    [bulkNotice, setBulkNotice] = useState(""),
    [bulkBusy, setBulkBusy] = useState(false),
    [bulkProgress, setBulkProgress] = useState({ done: 0, total: 0 }),
    [bulkAppliedCount, setBulkAppliedCount] = useState(0),
    [confirmOpen, setConfirmOpen] = useState(false),
    [selectedRoundLocks, setSelectedRoundLocks] = useState({
      attendance: false,
      result: false,
    });
  const [roundsError, setRoundsError] = useState("");
  useEffect(() => {
    let alive = true;
    api
      .get("/recruitment")
      .then((r) => {
        if (!alive) return;
        const rows = (r.data.data || []).filter(
          (p) => p.organization_id === drive.organization_id,
        );
        setProcesses(rows);
        const linked = rows.find((p) => p.id === drive.process_id) || rows[0];
        setActive(linked?.id || "");
      })
      .catch((e) => alive && setRoundsError(errText(e)));
    return () => {
      alive = false;
    };
  }, [drive.id, drive.organization_id, drive.process_id]);
  const process = processes.find((p) => p.id === active),
    rounds = process?.recruitment_rounds || [],
    selectedRound = rounds.find((r) => r.id === bulkRoundId);
  useEffect(() => {
    setBulkRoundId((id) =>
      rounds.some((r) => r.id === id) ? id : rounds[0]?.id || "",
    );
  }, [active, processes]);
  useEffect(() => {
    setSelectedRoundLocks(
      bulkRoundId
        ? readRoundLocks(bulkRoundId)
        : { attendance: false, result: false },
    );
  }, [bulkRoundId]);
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === ROUND_LOCKS_STORAGE_KEY)
        setSelectedRoundLocks(readRoundLocks(bulkRoundId));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [bulkRoundId]);
  const resultLocked = selectedRoundLocks.result;
  useEffect(() => {
    if (!bulkRoundId) {
      setBulkPeople([]);
      return;
    }
    let alive = true;
    setBulkPeopleLoading(true);
    api
      .get(`/recruitment/rounds/${bulkRoundId}/students`)
      .then((r) => alive && setBulkPeople(r.data.data.items || []))
      .catch((e) => alive && setBulkError(errText(e)))
      .finally(() => alive && setBulkPeopleLoading(false));
    return () => {
      alive = false;
    };
  }, [bulkRoundId]);
  function selectRound(id) {
    setBulkRoundId(id);
    setSelectedRoundLocks(readRoundLocks(id));
    setBulkRows([]);
    setBulkFileName("");
    setBulkError("");
    setBulkNotice("");
    setBulkAppliedCount(0);
    setConfirmOpen(false);
  }
  function onCsvChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBulkFileName(file.name);
    setBulkError("");
    setBulkNotice("");
    setBulkAppliedCount(0);
    setBulkRows([]);
    file
      .text()
      .then((text) => {
        const parsed = parseRoundCsv(text);
        if (parsed.error) {
          setBulkError(parsed.error);
          return;
        }
        const headers = parsed.rows[0].map(normalizeCsvHeader),
          studentColumn = headers.findIndex((h) =>
            ["scholar_number", "scholar_no", "roll_number", "roll_no"].includes(
              h,
            ),
          );
        if (studentColumn < 0) {
          setBulkError("CSV must include a scholar_number column.");
          return;
        }
        const attendanceColumn = headers.findIndex((h) =>
          ["attendance_status", "attendance"].includes(h),
        );
        if (
          attendanceColumn >= 0 &&
          parsed.rows
            .slice(1)
            .some((values) => String(values[attendanceColumn] || "").trim())
        ) {
          setBulkError(
            "Bulk results accepts result data only. Upload attendance in Recruitment > Rounds > Bulk upload attendance.",
          );
          return;
        }
        const columns = {
          result: headers.findIndex((h) =>
            ["result_status", "result", "round_result"].includes(h),
          ),
          score: headers.indexOf("score"),
          feedback: headers.findIndex((h) =>
            ["evaluator_feedback", "feedback", "notes"].includes(h),
          ),
        };
        const candidateMap = new Map(
            bulkPeople.map((student) => [
              String(student.scholar_number || "")
                .trim()
                .toLowerCase(),
              student,
            ]),
          ),
          seen = new Set();
        const rows = parsed.rows
          .slice(1)
          .map((values, index) => {
            const scholar = String(values[studentColumn] || "").trim();
            if (!scholar) return null;
            const key = scholar.toLowerCase(),
              student = candidateMap.get(key),
              issues = [];
            if (!student) issues.push("Student is not in this round.");
            if (seen.has(key)) issues.push("Duplicate scholar number in CSV.");
            seen.add(key);
            const body = {},
              result =
                columns.result >= 0
                  ? String(values[columns.result] || "")
                      .trim()
                      .toLowerCase()
                      .replace(/\s+/g, "_")
                  : "";
            if (result) {
              if (
                [
                  "pending",
                  "passed",
                  "failed",
                  "on_hold",
                  "withdrawn",
                ].includes(result)
              ) {
                body.result_status = result;
                if (student?.progress?.attendance_status !== "present")
                  issues.push(
                    "Result can only be entered when attendance is present.",
                  );
              } else
                issues.push(
                  "Result must be pending, passed, failed, on_hold, or withdrawn.",
                );
            }
            const scoreText =
              columns.score >= 0
                ? String(values[columns.score] || "").trim()
                : "";
            if (scoreText) {
              const score = Number(scoreText);
              if (Number.isFinite(score) && score >= 0 && score <= 1000)
                body.score = score;
              else issues.push("Score must be a number from 0 to 1000.");
            }
            const feedback =
              columns.feedback >= 0
                ? String(values[columns.feedback] || "").trim()
                : "";
            if (feedback) {
              if (feedback.length <= 4000) body.evaluator_feedback = feedback;
              else
                issues.push(
                  "Evaluator feedback must be 4000 characters or fewer.",
                );
            }
            if (!Object.keys(body).length)
              issues.push("No result, score, or feedback value was provided.");
            return {
              rowNumber: index + 2,
              scholar,
              student,
              body,
              issues,
              updated: false,
            };
          })
          .filter(Boolean);
        if (!rows.length) {
          setBulkError("The CSV has headers but no student rows.");
          return;
        }
        setBulkRows(rows);
      })
      .catch(() => setBulkError("Could not read this CSV file."));
  }
  function downloadTemplate() {
    const lines = [
      ["scholar_number", "result_status", "score", "evaluator_feedback"],
      ...bulkPeople.map((student) => [student.scholar_number, "", "", ""]),
    ];
    const csv = lines
      .map((row) =>
        row
          .map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`)
          .join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `round-${selectedRound?.round_order || "results"}-results-template.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }
  function openConfirmation() {
    if (
      !resultLocked &&
      bulkRows.some((row) => !row.issues.length && !row.updated)
    )
      setConfirmOpen(true);
  }
  async function confirmSave() {
    const valid = bulkRows.filter((row) => !row.issues.length && !row.updated);
    if (!valid.length) return;
    setBulkBusy(true);
    setBulkError("");
    setBulkNotice("");
    setBulkProgress({ done: 0, total: valid.length });
    let applied = 0;
    for (let i = 0; i < valid.length; i++) {
      const row = valid[i];
      try {
        await api.put(
          `/recruitment/rounds/${bulkRoundId}/students/${row.student.id}`,
          row.body,
        );
        applied++;
        setBulkRows((rows) =>
          rows.map((item) =>
            item.rowNumber === row.rowNumber
              ? { ...item, updated: true }
              : item,
          ),
        );
      } catch (e) {
        const message = errText(e);
        setBulkRows((rows) =>
          rows.map((item) =>
            item.rowNumber === row.rowNumber
              ? { ...item, issues: [...item.issues, message] }
              : item,
          ),
        );
      }
      setBulkProgress({ done: i + 1, total: valid.length });
    }
    setBulkAppliedCount(applied);
    try {
      const refreshed = await api.get(
        `/recruitment/rounds/${bulkRoundId}/students`,
      );
      setBulkPeople(refreshed.data.data.items || []);
    } catch (e) {
      setBulkError(errText(e));
    }
    if (applied) onStatusChange();
    setConfirmOpen(false);
    setBulkNotice(
      `${applied} student record${applied === 1 ? "" : "s"} saved. Notifications are not sent yet.`,
    );
    setBulkBusy(false);
  }
  const validCount = bulkRows.filter(
    (row) => !row.issues.length && !row.updated,
  ).length;
  return (
    <section className="round-bulk-section">
      <div className="round-bulk-heading">
        <div>
          <span className="eyebrow">ROUND DATA</span>
          <h3>Bulk upload results</h3>
          <p>
            Upload result data for students already marked present in this
            round.
          </p>
        </div>
        <span className="round-bulk-icon">
          <Users size={17} />
        </span>
      </div>
      {roundsError && (
        <div className="round-bulk-message is-error" role="alert">
          {roundsError}
        </div>
      )}
      {!process ? (
        <div className="round-empty-state">
          <strong>No recruitment process is linked to this organization</strong>
          <span>
            Create a hiring workflow from Organizations to add rounds.
          </span>
        </div>
      ) : !rounds.length ? (
        <div className="round-empty-state">
          <strong>No rounds have been added</strong>
          <span>Add a round in the Rounds tab before uploading results.</span>
        </div>
      ) : (
        <>
          <nav
            className="round-tabs round-browser-tabs round-bulk-tabs"
            role="tablist"
            aria-label="Choose round for bulk upload"
          >
            {rounds.map((r, i) => (
              <button
                key={r.id}
                type="button"
                role="tab"
                aria-selected={bulkRoundId === r.id}
                className={`round-tab ${bulkRoundId === r.id ? "active" : ""}`}
                onClick={() => selectRound(r.id)}
              >
                <span>{String(i + 1).padStart(2, "0")}</span>
                <strong>{r.name}</strong>
              </button>
            ))}
          </nav>
          <div className="round-bulk-panel">
            <div className="round-bulk-toolbar">
              <div>
                <strong>{selectedRound?.name || "Selected round"}</strong>
                <span>
                  {bulkPeopleLoading
                    ? "Loading candidates…"
                    : `${bulkPeople.length} candidates in this round · Template includes these scholar numbers`}
                </span>
              </div>
              <button
                type="button"
                className="button secondary-button"
                onClick={downloadTemplate}
                disabled={bulkPeopleLoading || !bulkPeople.length}
              >
                Download CSV template
              </button>
            </div>
            {resultLocked && (
              <div className="round-bulk-message is-error" role="status">
                <Lock size={14} /> Results are locked for this round. Unlock
                results in the Rounds table to upload.
              </div>
            )}
            {canWrite ? (
              <div className="round-bulk-upload-row">
                <label
                  className={`round-csv-picker ${resultLocked ? "is-locked" : ""}`}
                >
                  <input
                    key={bulkRoundId}
                    type="file"
                    accept=".csv,text/csv"
                    onChange={onCsvChange}
                    disabled={bulkPeopleLoading || bulkBusy || resultLocked}
                  />
                  <span className="button secondary-button">
                    {resultLocked ? (
                      <>
                        <Lock size={13} /> Results upload locked
                      </>
                    ) : (
                      "Choose CSV file"
                    )}
                  </span>
                  <small>{bulkFileName || "No file selected"}</small>
                </label>
                <p>
                  Required: <code>scholar_number</code>. Optional:{" "}
                  <code>result_status</code>, <code>score</code>,{" "}
                  <code>evaluator_feedback</code>. Attendance is managed in the
                  Rounds tab.
                </p>
              </div>
            ) : (
              <div className="round-bulk-message">
                You have read-only access to recruitment results.
              </div>
            )}
            {bulkError && (
              <div className="round-bulk-message is-error" role="alert">
                {bulkError}
              </div>
            )}
            {bulkNotice && (
              <div className="round-bulk-message is-success" role="status">
                {bulkNotice}
              </div>
            )}
            {bulkRows.length > 0 && (
              <>
                <div className="round-bulk-preview-heading">
                  <div>
                    <strong>CSV preview</strong>
                    <span>
                      {validCount} valid rows ready ·{" "}
                      {bulkRows.filter((row) => row.issues.length).length} rows
                      need attention
                    </span>
                  </div>
                  {bulkBusy && (
                    <span>
                      Saving {bulkProgress.done} of {bulkProgress.total}…
                    </span>
                  )}
                </div>
                <div className="table-wrap round-bulk-preview">
                  <table>
                    <thead>
                      <tr>
                        <th>CSV row</th>
                        <th>Student</th>
                        <th>Result</th>
                        <th>Score</th>
                        <th>Feedback</th>
                        <th>Validation</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bulkRows.map((row) => (
                        <tr
                          key={row.rowNumber}
                          className={
                            row.issues.length
                              ? "has-issues"
                              : row.updated
                                ? "was-updated"
                                : ""
                          }
                        >
                          <td>{row.rowNumber}</td>
                          <td>
                            {row.student?.full_name || row.scholar}
                            <small className="block-muted">
                              {row.student?.scholar_number || "Not matched"}
                            </small>
                          </td>
                          <td>{label(row.body.result_status)}</td>
                          <td>{row.body.score ?? "—"}</td>
                          <td>{row.body.evaluator_feedback || "—"}</td>
                          <td>
                            {row.updated ? (
                              <span className="bulk-row-status is-updated">
                                Saved
                              </span>
                            ) : row.issues.length ? (
                              <span className="bulk-row-status is-error">
                                {row.issues.join(" ")}
                              </span>
                            ) : (
                              <span className="bulk-row-status is-ready">
                                Ready
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="round-bulk-actions">
                  <button
                    type="button"
                    className="button primary-button"
                    onClick={openConfirmation}
                    disabled={bulkBusy || !validCount || resultLocked}
                  >
                    Apply valid result updates
                  </button>
                </div>
              </>
            )}
          </div>
        </>
      )}
      {confirmOpen && (
        <div className="modal-backdrop round-confirm-backdrop">
          <section
            className="modal round-confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="round-confirm-title"
          >
            <div className="round-confirm-icon">
              <CircleAlert size={22} />
            </div>
            <span className="eyebrow">
              ROUND UPDATE · {selectedRound?.name || "Selected round"}
            </span>
            <h2 id="round-confirm-title">Save round updates?</h2>
            <p className="round-confirm-summary">
              Save result updates for <strong>{validCount}</strong> student
              {validCount === 1 ? "" : "s"} in{" "}
              <strong>{selectedRound?.name}</strong>?
            </p>
            <div className="round-confirm-notice">
              <strong>Notifications are not enabled.</strong>
            </div>
            <div className="round-confirm-actions">
              <button
                type="button"
                className="button secondary-button"
                onClick={() => setConfirmOpen(false)}
                disabled={bulkBusy}
              >
                Cancel
              </button>
              <button
                type="button"
                className="button round-confirm-save"
                onClick={confirmSave}
                disabled={bulkBusy || resultLocked}
              >
                {bulkBusy
                  ? `Saving ${bulkProgress.done}/${bulkProgress.total}…`
                  : "Confirm save"}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Plus, Save, Trash2 } from "lucide-react";
import { api } from "../services/api.js";

const blankTree = () => ({ departments: [], levels: [] });
const split = (values) => values.flatMap((value) => value.split(/[\n,]/)).map((value) => value.trim()).filter(Boolean);
const unique = (values) => [...new Set(values)];
const findDepartment = (tree, name) => tree.departments.find((item) => item.name === name);
const findLevel = (tree, department, level) => findDepartment(tree, department)?.levels.find((item) => item.name === level);
function mergeByName(items, values, create) {
  const result = [...items];
  const getName = (value) => typeof value === "string" ? value.trim().toLocaleLowerCase() : value.name?.trim().toLocaleLowerCase();
  values.forEach((value) => { if (!result.some((item) => getName(item) === getName(value))) result.push(create(value)); });
  return result;
}
function updateLevel(tree, departmentName, levelName, transform) {
  const departments = [...tree.departments];
  let department = departments.find((item) => item.name === departmentName);
  if (!department) { department = { name: departmentName, levels: [] }; departments.push(department); }
  if (!department.levels.some((item) => item.name === levelName)) department.levels.push({ name: levelName, courses: [] });
  return { ...tree, departments: departments.map((item) => item.name !== departmentName ? item : ({ ...item, levels: item.levels.map((level) => level.name === levelName ? transform(level) : level) })) };
}
function StepHeader({ step, onBack, onSave, busy }) {
  const titles = ["Department & level", "Courses & batches", "Specializations", "Sections"];
  return <div className="course-wizard-header"><div className="course-wizard-progress"><span className="eyebrow">CONFIGURATION STEPS · {step} OF 4</span><h2>{titles[step - 1]}</h2><div className="course-stepper">{titles.map((title, i) => <div key={title} className={`course-step ${i + 1 === step ? "current" : i + 1 < step ? "complete" : ""}`}><span className="course-step-number">{i + 1}</span><span className="course-step-title">{title}</span></div>)}</div></div><div className="course-wizard-actions">{step > 1 && <button type="button" className="button secondary-button" onClick={onBack}><ArrowLeft size={15}/> Back</button>}<button type="button" className="button primary-button" onClick={onSave} disabled={busy}><Save size={15}/>{busy ? "Saving…" : `Save & next`}<ArrowRight size={15}/></button></div></div>;
}

function MindmapNode({ type, title, children }) {
  return <article className={`mindmap-node mindmap-node-${type}`}><div className="mindmap-node-title"><small>{type}</small><strong>{title}</strong></div>{children && <div className="mindmap-children">{children}</div>}</article>;
}

function SavedConfigurationMap({ departments, levels }) {
  if (!departments.length && !levels.length) return <div className="course-empty">No course configuration has been saved yet.</div>;
  return <div className="course-mindmap-wrap">
    <div className="mindmap-global-levels"><span>LEVEL OPTIONS</span><div>{levels.map((level) => <i key={level}>{level}</i>)}</div></div>
    <div className="course-mindmap">{departments.map((department) => <div className="mindmap-department" key={department.name}>
      <MindmapNode type="department" title={department.name}>
        {department.levels.length ? department.levels.map((level) => <MindmapNode key={level.name} type="level" title={level.name}>
          {level.courses.length ? level.courses.map((course) => <MindmapNode key={course.name} type="course" title={course.name}>
            {course.batches.map((batch) => <MindmapNode key={batch.name} type="batch" title={batch.name}>
              {batch.specializations.length ? batch.specializations.map((specialization) => <MindmapNode key={specialization.name} type="specialization" title={specialization.name}>
                <div className="mindmap-leaves"><small>SECTIONS</small>{specialization.sections.length ? specialization.sections.map((section) => <i key={section}>{section}</i>) : <em>Not configured</em>}</div>
              </MindmapNode>) : <span className="mindmap-next-hint">Specializations are added in step 3</span>}
            </MindmapNode>)}
          </MindmapNode>) : <span className="mindmap-next-hint">Courses are added in step 2</span>}
        </MindmapNode>) : <span className="mindmap-next-hint">Choose a level in step 2 to build this branch</span>}
      </MindmapNode>
    </div>)}</div>
  </div>;
}

export default function CoursesPage() {
  const [tree, setTree] = useState(blankTree);
  const [departmentValues, setDepartmentValues] = useState([""]);
  const [levelValues, setLevelValues] = useState([""]);
  const [step, setStep] = useState(0);
  const [department, setDepartment] = useState("");
  const [level, setLevel] = useState("");
  const [courses, setCourses] = useState([{ name: "", batches: [""] }]);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [selectedBatch, setSelectedBatch] = useState("");
  const [specializations, setSpecializations] = useState([""]);
  const [selectedSpecialization, setSelectedSpecialization] = useState("");
  const [sections, setSections] = useState([""]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    try {
      const { data } = await api.get("/courses/configuration");
      const saved = { ...blankTree(), ...(data.data.configuration || {}) };
      setTree(saved);
      if (!saved.departments.length) setDepartmentValues([""]);
      if (!saved.levels.length) setLevelValues([""]);
    } catch (err) { setError(err?.response?.data?.error?.message || "Could not load course configuration."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  const departments = tree.departments;
  const availableLevels = tree.levels || [];
  const currentLevel = findLevel(tree, department, level);
  const availableCourses = currentLevel?.courses || [];
  const currentCourse = availableCourses.find((item) => item.name === selectedCourse);
  const availableBatches = currentCourse?.batches || [];
  const currentBatch = availableBatches.find((item) => item.name === selectedBatch);
  const availableSpecializations = currentBatch?.specializations || [];
  const courseOptions = useMemo(() => availableCourses.map((item) => item.name), [availableCourses]);

  async function persist(nextTree, nextStep) {
    setBusy(true); setError(""); setNotice("");
    try {
      const { data } = await api.put("/courses/configuration", { configuration: nextTree });
      setTree(data.data.configuration); setStep(nextStep); setNotice("Step saved.");
    } catch (err) { setError(err?.response?.data?.error?.message || "Could not save this step. Apply migration 023_course_configuration_wizard.sql and retry."); }
    finally { setBusy(false); }
  }
  function saveStepOne() {
    const newDepartments = unique(split(departmentValues));
    const newLevels = unique(split(levelValues));
    if (!newDepartments.length && !newLevels.length) { setError("Enter at least one department or level."); return; }
    const next = { ...tree, departments: mergeByName(tree.departments, newDepartments, (name) => ({ name, levels: [] })), levels: unique([...(tree.levels || []), ...newLevels]) };
    void persist(next, 2);
  }
  function saveStepTwo() {
    if (!department || !level) { setError("Select a department and level first."); return; }
    const entries = courses.map((course) => ({ name: course.name.trim(), batches: unique(split(course.batches)) }));
    if (entries.some((course) => !course.name || !course.batches.length)) { setError("Enter a course and at least one batch for each row, or remove the empty row."); return; }
    const next = updateLevel(tree, department, level, (item) => ({ ...item, courses: mergeByName(item.courses, entries, (entry) => ({ name: entry.name, batches: entry.batches.map((name) => ({ name, specializations: [] })) })) }));
    const merged = updateLevel(next, department, level, (item) => ({ ...item, courses: item.courses.map((course) => {
      const submitted = entries.find((entry) => entry.name === course.name);
      return submitted ? { ...course, batches: mergeByName(course.batches, submitted.batches, (name) => ({ name, specializations: [] })) } : course;
    }) }));
    void persist(merged, 3);
  }
  function saveStepThree() {
    if (!department || !level || !selectedCourse || !selectedBatch) { setError("Choose a department, level, course, and batch."); return; }
    const values = unique(split(specializations));
    if (!values.length) { setError("Enter at least one specialization."); return; }
    const next = updateLevel(tree, department, level, (item) => ({ ...item, courses: item.courses.map((course) => course.name !== selectedCourse ? course : ({ ...course, batches: course.batches.map((batch) => batch.name !== selectedBatch ? batch : ({ ...batch, specializations: mergeByName(batch.specializations, values, (name) => ({ name, sections: [] })) })) })) }));
    void persist(next, 4);
  }
  function saveStepFour() {
    if (!department || !level || !selectedCourse || !selectedBatch || !selectedSpecialization) { setError("Choose a department, level, course, batch, and specialization."); return; }
    const values = unique(split(sections));
    if (!values.length) { setError("Enter at least one section."); return; }
    const next = updateLevel(tree, department, level, (item) => ({ ...item, courses: item.courses.map((course) => course.name !== selectedCourse ? course : ({ ...course, batches: course.batches.map((batch) => batch.name !== selectedBatch ? batch : ({ ...batch, specializations: batch.specializations.map((spec) => spec.name !== selectedSpecialization ? spec : ({ ...spec, sections: unique([...spec.sections, ...values]) })) })) })) }));
    void persist(next, 0);
  }
  function updateCourse(index, key, value) { setCourses((current) => current.map((item, i) => i === index ? { ...item, [key]: value } : item)); }
  function updateBatch(courseIndex, batchIndex, value) { setCourses((current) => current.map((item, i) => i === courseIndex ? { ...item, batches: item.batches.map((batch, j) => j === batchIndex ? value : batch) } : item)); }

  return <>
    <div className="page-heading"><div><span className="eyebrow">ACADEMIC STRUCTURE</span><h1>Courses</h1><p>Build the academic hierarchy one saved step at a time.</p></div></div>
    {error && <div className="notice" role="alert">{error}</div>}{notice && <div className="notice">{notice}</div>}
    {loading ? <section className="panel course-configuration"><div className="loading-box">Loading course configuration…</div></section> : step === 0 ? <section className="panel course-init-panel"><div className="course-init-icon"><BookOpen size={22}/></div><div><h2>Full course configuration</h2><p>{departments.length ? "Continue adding or updating the academic structure." : "Start by adding department and level values."}</p></div><button className="button primary-button" onClick={() => { setDepartmentValues([""]); setLevelValues([""]); setError(""); setStep(1); }}><Plus size={15}/> Initialize full course configuration</button></section> : <form className="panel course-configuration" onSubmit={(event) => event.preventDefault()}>
      <StepHeader step={step} busy={busy} onBack={() => { setError(""); setStep(step - 1); }} onSave={[null, saveStepOne, saveStepTwo, saveStepThree, saveStepFour][step]} />
      {step === 1 && <div className="course-wizard-fields course-independent-fields"><section className="course-config-field"><label>Department +</label>{departmentValues.map((value, index) => <div className="course-config-value" key={index}><input placeholder="e.g. Engineering" value={value} onChange={(event) => setDepartmentValues((current) => current.map((item, i) => i === index ? event.target.value : item))}/>{departmentValues.length > 1 && <button type="button" className="icon-btn" aria-label="Remove department" onClick={() => setDepartmentValues((current) => current.filter((_, i) => i !== index))}><Trash2 size={14}/></button>}</div>)}<button type="button" className="course-add-value" onClick={() => setDepartmentValues((current) => [...current, ""])}><Plus size={13}/> Add department</button></section><section className="course-config-field"><label>Level +</label>{levelValues.map((value, index) => <div className="course-config-value" key={index}><input placeholder="e.g. UG, PG, PhD" value={value} onChange={(event) => setLevelValues((current) => current.map((item, i) => i === index ? event.target.value : item))}/>{levelValues.length > 1 && <button type="button" className="icon-btn" aria-label="Remove level" onClick={() => setLevelValues((current) => current.filter((_, i) => i !== index))}><Trash2 size={14}/></button>}</div>)}<button type="button" className="course-add-value" onClick={() => setLevelValues((current) => [...current, ""])}><Plus size={13}/> Add level</button></section></div>}
      {step === 2 && <div className="course-wizard-fields"><div className="course-select-row"><label>Department<select value={department} onChange={(event) => { setDepartment(event.target.value); setLevel(""); }}><option value="">Select department</option>{departments.map((item) => <option key={item.name}>{item.name}</option>)}</select></label><label>Level<select value={level} onChange={(event) => setLevel(event.target.value)}><option value="">Select level</option>{availableLevels.map((item) => <option key={item}>{item}</option>)}</select></label></div>{courses.map((course, index) => <div className="course-entry-row" key={index}><label>Course +<input placeholder="e.g. MBA, BTech" value={course.name} onChange={(event) => updateCourse(index, "name", event.target.value)}/></label><div className="course-batch-entry"><span>Batches +</span>{course.batches.map((batch, batchIndex) => <div className="course-config-value" key={batchIndex}><input aria-label={`Batch ${batchIndex + 1}`} placeholder="2023 - 2027 or 2027" value={batch} onChange={(event) => updateBatch(index, batchIndex, event.target.value)}/>{course.batches.length > 1 && <button type="button" className="icon-btn" aria-label="Remove batch" onClick={() => updateCourse(index, "batches", course.batches.filter((_, i) => i !== batchIndex))}><Trash2 size={14}/></button>}</div>)}<button type="button" className="course-add-value" onClick={() => updateCourse(index, "batches", [...course.batches, ""])}><Plus size={13}/> Add batch</button></div>{courses.length > 1 && <button type="button" className="icon-btn" aria-label="Remove course" onClick={() => setCourses((current) => current.filter((_, i) => i !== index))}><Trash2 size={14}/></button>}</div>)}<button type="button" className="course-add-custom" onClick={() => setCourses((current) => [...current, { name: "", batches: [""] }])}><Plus size={14}/> Add course</button></div>}
      {step === 3 && <div className="course-wizard-fields"><div className="course-select-row"><label>Department<select value={department} onChange={(event) => { setDepartment(event.target.value); setLevel(""); setSelectedCourse(""); setSelectedBatch(""); }}><option value="">Select department</option>{departments.map((item) => <option key={item.name}>{item.name}</option>)}</select></label><label>Level<select value={level} onChange={(event) => { setLevel(event.target.value); setSelectedCourse(""); setSelectedBatch(""); }}><option value="">Select level</option>{availableLevels.map((item) => <option key={item}>{item}</option>)}</select></label><label>Course<select value={selectedCourse} onChange={(event) => { setSelectedCourse(event.target.value); setSelectedBatch(""); }} disabled={!level}><option value="">Select course</option>{courseOptions.map((item) => <option key={item}>{item}</option>)}</select></label><label>Batch<select value={selectedBatch} onChange={(event) => setSelectedBatch(event.target.value)} disabled={!selectedCourse || !availableBatches.length}><option value="">{!selectedCourse ? "Select a course first" : availableBatches.length ? "Select batch" : "No batches configured"}</option>{availableBatches.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}</select></label></div><div className="course-config-field"><label>Specialization +</label>{specializations.map((value, index) => <div className="course-config-value" key={index}><input placeholder="e.g. Computer Science, Finance" value={value} onChange={(event) => setSpecializations((current) => current.map((item, i) => i === index ? event.target.value : item))}/>{specializations.length > 1 && <button type="button" className="icon-btn" aria-label="Remove specialization" onClick={() => setSpecializations((current) => current.filter((_, i) => i !== index))}><Trash2 size={14}/></button>}</div>)}<button type="button" className="course-add-value" onClick={() => setSpecializations((current) => [...current, ""])}><Plus size={13}/> Add specialization</button></div></div>}
      {step === 4 && <div className="course-wizard-fields"><div className="course-select-row"><label>Department<select value={department} onChange={(event) => { setDepartment(event.target.value); setLevel(""); setSelectedCourse(""); setSelectedBatch(""); setSelectedSpecialization(""); }}><option value="">Select department</option>{departments.map((item) => <option key={item.name}>{item.name}</option>)}</select></label><label>Level<select value={level} onChange={(event) => { setLevel(event.target.value); setSelectedCourse(""); setSelectedBatch(""); setSelectedSpecialization(""); }}><option value="">Select level</option>{availableLevels.map((item) => <option key={item}>{item}</option>)}</select></label><label>Course<select value={selectedCourse} onChange={(event) => { setSelectedCourse(event.target.value); setSelectedBatch(""); setSelectedSpecialization(""); }} disabled={!level}><option value="">Select course</option>{courseOptions.map((item) => <option key={item}>{item}</option>)}</select></label><label>Batch<select value={selectedBatch} onChange={(event) => { setSelectedBatch(event.target.value); setSelectedSpecialization(""); }} disabled={!selectedCourse}><option value="">Select batch</option>{(currentCourse?.batches || []).map((item) => <option key={item.name}>{item.name}</option>)}</select></label><label>Specialization<select value={selectedSpecialization} onChange={(event) => setSelectedSpecialization(event.target.value)} disabled={!selectedBatch}><option value="">Select specialization</option>{availableSpecializations.map((item) => <option key={item.name}>{item.name}</option>)}</select></label></div><div className="course-config-field"><label>Section +</label>{sections.map((value, index) => <div className="course-config-value" key={index}><input placeholder="A, B, C" value={value} onChange={(event) => setSections((current) => current.map((item, i) => i === index ? event.target.value : item))}/>{sections.length > 1 && <button type="button" className="icon-btn" aria-label="Remove section" onClick={() => setSections((current) => current.filter((_, i) => i !== index))}><Trash2 size={14}/></button>}</div>)}<button type="button" className="course-add-value" onClick={() => setSections((current) => [...current, ""])}><Plus size={13}/> Add section</button></div></div>}
    </form>}
    <section className="panel course-config-catalog"><div className="course-config-heading"><div><span className="eyebrow">COURSE MAP</span><h2>Saved configuration</h2><p>Follow each branch from department through to its sections.</p></div><span className="mindmap-legend"><i/> Saved field <i className="legend-empty"/> Next step</span></div>{loading ? <div className="loading-box">Loading…</div> : <SavedConfigurationMap departments={departments} levels={availableLevels}/>}</section>
  </>;
}

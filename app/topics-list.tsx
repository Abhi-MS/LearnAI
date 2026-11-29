"use client";

import React, { useEffect, useRef, useState } from "react";
import TutorPanel, { type TutorPanelHandle } from "./tutor-panel";
import AuthButton from "./auth-button";
import TopicNotesPreview from "./topic-notes-preview";
import ErrorToast, { StatusToast } from "./error-toast";
import { LEVELS, type Level } from "../lib/levels";
import { MAX_CATEGORY_LENGTH, MAX_LEARNING_GOAL_LENGTH, MAX_TOPIC_LENGTH } from "../lib/topic-limits";
import { generateHybridPlan, isHybridConfigured, type HybridSource } from "../lib/firebase-hybrid";

type Topic = { id: string; title: string; hasNote: boolean; level: Level; completed: boolean };
type Category = { id: string; name: string; suggestedTopic?: string | null; topics: Topic[] };
type Area = { id: string; name: string; categories: Category[] };
type Plan = { activeAreaId: string | null; areas: Area[] };
type SelectedTopic = Topic & { categoryId: string };

function sourceLabel(source: HybridSource | "SERVER") {
  return source === "ON_DEVICE" ? "On-device (Gemini Nano)" : source === "IN_CLOUD" ? "Cloud (Firebase)" : "Cloud (server)";
}

async function readResponse(response: Response) {
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  return data;
}

export default function TopicsList() {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loadError, setLoadError] = useState("");
  const [goal, setGoal] = useState("");
  const [generating, setGenerating] = useState(false);
  const [onboardingError, setOnboardingError] = useState("");
  const [generationNotice, setGenerationNotice] = useState<{ message: string; id: number } | null>(null);
  const [addingArea, setAddingArea] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState("");
  const [selected, setSelected] = useState<SelectedTopic | null>(null);
  const [openNoteId, setOpenNoteId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const tutorRef = useRef<TutorPanelHandle>(null);
  const leavingRef = useRef(false);
  const pendingLeaveRef = useRef<(() => void) | null>(null);
  const noticeIdRef = useRef(0);

  function showGenerationNotice(message: string) {
    setGenerationNotice({ message, id: ++noticeIdRef.current });
  }

  function markTopicHasNote(topicId: string, source?: HybridSource | "SERVER") {
    if (source) showGenerationNotice(`Topic note saved · ${sourceLabel(source)}`);
    setPlan((current) => current && {
      ...current,
      areas: current.areas.map((area) => ({
        ...area,
        categories: area.categories.map((item) => ({
          ...item,
          topics: item.topics.map((topic) => topic.id === topicId ? { ...topic, hasNote: true } : topic),
        })),
      })),
    });
  }

  function updateTopicProgress(topicId: string, level: Level, completed: boolean) {
    setPlan((current) => current && {
      ...current,
      areas: current.areas.map((area) => ({
        ...area,
        categories: area.categories.map((item) => ({
          ...item,
          topics: item.topics.map((topic) => topic.id === topicId ? { ...topic, level, completed } : topic),
        })),
      })),
    });
    setSelected((current) => current?.id === topicId ? { ...current, level, completed } : current);
  }

  async function requestLeave(action: () => void) {
    if (leavingRef.current) return;
    if (!selected || !tutorRef.current) {
      pendingLeaveRef.current = null;
      action();
      return;
    }
    pendingLeaveRef.current = action;
    leavingRef.current = true;
    try {
      if (await tutorRef.current.prepareToLeave()) {
        pendingLeaveRef.current = null;
        action();
      }
    } finally {
      leavingRef.current = false;
    }
  }

  function discardAndLeave() {
    if (leavingRef.current) return;
    const action = pendingLeaveRef.current;
    pendingLeaveRef.current = null;
    action?.();
  }

  async function loadPlan() {
    setLoadError("");
    try {
      const data = await readResponse(await fetch("/api/learning"));
      setPlan(data);
      setLoadError("");
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Your learning plan is unavailable.");
    }
  }

  useEffect(() => {
    loadPlan();
  }, []);

  async function generatePlan(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (generating) return;
    setGenerating(true);
    setOnboardingError("");
    try {
      let draft: Awaited<ReturnType<typeof generateHybridPlan>>["plan"] | undefined;
      let source: HybridSource | "SERVER" = "SERVER";
      if (isHybridConfigured()) {
        try {
          const result = await generateHybridPlan(goal.trim());
          draft = result.plan;
          source = result.source;
        } catch {
          console.warn("Hybrid plan generation failed; using server generation.");
        }
      }
      const response = await fetch("/api/learning", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ goal, ...(draft ? { draft } : {}) }),
      });
      await readResponse(response);
      await loadPlan();
      setAddingArea(false);
      setOpenNoteId(null);
      setGoal("");
      setSelected(null);
      setCategory("");
      setTitle("");
      setNewCategory("");
      setSuccess("");
      showGenerationNotice(`Learning plan created · ${sourceLabel(source)}`);
    } catch (error) {
      setOnboardingError(error instanceof Error ? error.message : "Could not create your learning plan.");
    } finally {
      setGenerating(false);
    }
  }

  async function addTopic(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || switching || !plan || !activeArea) return;
    const chosenCategory = category === "new" || (!category && activeArea.categories.length === 0)
      ? newCategory
      : category ? category.slice("existing:".length) : activeArea.categories[0].name;
    setFormError("");
    setSuccess("");
    setSaving(true);
    try {
      const data = await readResponse(await fetch("/api/custom-topics", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title, category: chosenCategory, areaId: activeArea.id }),
      }));
      setPlan((current) => {
        if (!current) return current;
        const area = current.areas.find((item) => item.id === activeArea.id);
        if (!area) return current;
        const found = area.categories.some((item) => item.id === data.category.id);
        const categories = found
          ? area.categories.map((item) => item.id === data.category.id
            ? { ...item, topics: [...item.topics, { id: data.topic.id, title: data.topic.title, hasNote: false, level: LEVELS[0], completed: false }] }
            : item)
          : [...area.categories, { ...data.category, topics: [{ id: data.topic.id, title: data.topic.title, hasNote: false, level: LEVELS[0], completed: false }] }];
        return { ...current, areas: current.areas.map((item) => item.id === area.id ? { ...item, categories } : item) };
      });
      setTitle("");
      setNewCategory("");
      setCategory(`existing:${data.category.name}`);
      setSuccess(`Added ${data.topic.title} to ${data.category.name}.`);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not add the topic.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteCategory() {
    if (!confirmDelete || deleting || switching || !activeArea) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await readResponse(await fetch(`/api/learning/categories/${confirmDelete.id}`, { method: "DELETE" }));
      setPlan((current) => current && {
        ...current,
        areas: current.areas.map((area) => area.id === activeArea.id
          ? { ...area, categories: area.categories.filter((item) => item.id !== confirmDelete.id) }
          : area),
      });
      setSelected((current) => current?.categoryId === confirmDelete.id ? null : current);
      setCategory("");
      setSuccess("");
      setConfirmDelete(null);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Could not delete the category.");
    } finally {
      setDeleting(false);
    }
  }

  async function switchArea(areaId: string) {
    if (!plan || areaId === plan.activeAreaId || switching) return;
    setSwitching(true);
    setSwitchError("");
    try {
      await readResponse(await fetch("/api/learning", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ areaId }),
      }));
      setPlan((current) => current && { ...current, activeAreaId: areaId });
      setOpenNoteId(null);
      setSelected(null);
      setConfirmDelete(null);
      setCategory("");
      setTitle("");
      setNewCategory("");
      setSuccess("");
      setFormError("");
      setAddingArea(false);
    } catch (error) {
      setSwitchError(error instanceof Error ? error.message : "Could not switch learning areas.");
    } finally {
      setSwitching(false);
    }
  }

  const activeArea = plan?.areas.find((area) => area.id === plan.activeAreaId);
  const selectedCategory = activeArea?.categories.find((item) =>
    category ? category === `existing:${item.name}` : item.id === activeArea.categories[0]?.id,
  );
  const suggestedTopic = selectedCategory?.suggestedTopic;
  const topicPlaceholder = suggestedTopic && !selectedCategory.topics.some((topic) =>
    topic.title.trim().toLowerCase() === suggestedTopic.trim().toLowerCase(),
  ) ? `e.g. ${suggestedTopic}` : "Enter a topic you want to explore";
  const navigation = (
    <>
    <div className="topbar">
      {plan && activeArea && (
        <div className="exploration-control">
          <label htmlFor="active-exploration">Currently exploring</label>
          <select
            id="active-exploration"
            className="exploration-select"
            value={addingArea ? "add" : activeArea.id}
            disabled={switching || saving || deleting || generating}
            onChange={(event) => {
              if (event.target.value === "add") {
                void requestLeave(() => {
                  setSelected(null);
                  setAddingArea(true);
                  setOpenNoteId(null);
                  setOnboardingError("");
                  setSwitchError("");
                });
              } else {
                if (event.target.value === activeArea.id) setAddingArea(false);
                else {
                  const areaId = event.target.value;
                  void requestLeave(() => { void switchArea(areaId); });
                }
              }
            }}
          >
            {plan.areas.map((area) => <option key={area.id} value={area.id}>{area.name}</option>)}
            <option value="add">+ Add exploration</option>
          </select>
          {switchError && <ErrorToast message={switchError} />}
        </div>
      )}
      <AuthButton onLeaveRequest={(action) => { void requestLeave(action); }} />
    </div>
    {generationNotice && <StatusToast key={generationNotice.id} message={generationNotice.message} />}
    </>
  );

  if (loadError) {
    return <>{navigation}<ErrorToast message={loadError} /><div><button className="primary" type="button" onClick={loadPlan}>Try again</button></div></>;
  }

  if (!plan) return <>{navigation}<div className="track-grid" aria-busy="true"><div className="card skeleton" /><div className="card skeleton" /><div className="card skeleton" /></div></>;

  if (!activeArea || addingArea) {
    return (
      <>
      {navigation}
      <section className="onboarding">
        <span className="badge">Learning tailored to you</span>
        <h1>What would you like to learn?</h1>
        <p className="lead">Tell us your industry or a subject you are curious about. We&apos;ll create three categories with starter topics for you.</p>
        <form className="custom-topic-form onboarding-form" onSubmit={generatePlan}>
          <label htmlFor="learning-goal">Your industry or learning goal</label>
          <input id="learning-goal" placeholder="e.g. photography, healthcare, or personal finance" value={goal} onChange={(event) => setGoal(event.target.value)} maxLength={MAX_LEARNING_GOAL_LENGTH} disabled={generating} required />
          {isHybridConfigured() && <p className="privacy-notice">Your plan may be generated on this device or sent to Google&apos;s cloud Gemini. If hybrid generation fails, LearnAI uses its server-based Gemini service.</p>}
          {onboardingError && <ErrorToast message={onboardingError} />}
          <button type="submit" className="primary" disabled={generating}>{generating ? "Creating your learning plan..." : "Create my learning plan"}</button>
          {activeArea && <button type="button" className="chip-button" disabled={generating} onClick={() => { setAddingArea(false); setOnboardingError(""); setGoal(""); }}>Cancel</button>}
        </form>
      </section>
      </>
    );
  }

  return (
    <>
      {navigation}
      <section className="hero">
        <span className="badge">Learning tailored to you</span>
        <h1>LearnAI</h1>
        <p className="lead">Explore your interests with an AI tutor that adapts to your level.</p>
      </section>
      <section>
        <h2>Pick a category</h2>
        <div className="track-grid">
          <section className="card custom-topic-card" aria-labelledby="custom-topic-heading">
            <h3 id="custom-topic-heading">Custom</h3>
            <p className="custom-topic-description">Add a topic just for you.</p>
            <form className="custom-topic-form" onSubmit={addTopic}>
              <label htmlFor="custom-topic-title">Topic</label>
              <input id="custom-topic-title" placeholder={topicPlaceholder} value={title} onChange={(event) => setTitle(event.target.value)} maxLength={MAX_TOPIC_LENGTH} disabled={saving || switching} required />
              <label htmlFor="custom-topic-category">Category</label>
              <select id="custom-topic-category" value={category || (activeArea.categories[0] ? `existing:${activeArea.categories[0].name}` : "new")} onChange={(event) => setCategory(event.target.value)} disabled={saving || switching}>
                {activeArea.categories.map((item) => <option key={item.id} value={`existing:${item.name}`}>{item.name}</option>)}
                <option value="new">Add a new category</option>
              </select>
              {(category === "new" || (!category && activeArea.categories.length === 0)) && (
                <>
                  <label htmlFor="custom-topic-new-category">New category</label>
                  <input id="custom-topic-new-category" placeholder="Enter a category name" value={newCategory} onChange={(event) => setNewCategory(event.target.value)} maxLength={MAX_CATEGORY_LENGTH} disabled={saving || switching} required />
                </>
              )}
              {formError && <ErrorToast message={formError} />}
              {success && <p className="custom-topic-success" role="status">{success}</p>}
              <button type="submit" className="primary" disabled={saving || deleting || switching}>{saving ? "Adding..." : "Add topic"}</button>
            </form>
          </section>
          {activeArea.categories.map((item) => (
            <section key={item.id} className="card">
              <div className="category-heading">
                <h3>{item.name}</h3>
                <button type="button" className="delete-category" aria-label={`Delete ${item.name} category`} disabled={saving || deleting || switching} onClick={() => { setDeleteError(""); setConfirmDelete(item); }}>
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" /></svg>
                </button>
              </div>
              <ul className="topic-list">
                {item.topics.map((topic) => (
                  <li key={topic.id} className="topic-row">
                    <button type="button" className={`topic-button${selected?.id === topic.id ? " active" : ""}`} onClick={() => {
                      setOpenNoteId(null);
                      if (selected?.id !== topic.id) void requestLeave(() => setSelected({ ...topic, categoryId: item.id }));
                    }}>
                      <span>{topic.title}{topic.completed && <span aria-label="Topic complete"> ✓</span>}</span><span className="level-chip">{topic.level}</span>
                    </button>
                    {topic.hasNote && <TopicNotesPreview
                      topicId={topic.id}
                      title={topic.title}
                      open={openNoteId === topic.id}
                      onToggle={() => setOpenNoteId((current) => current === topic.id ? null : topic.id)}
                      onClose={() => setOpenNoteId(null)}
                    />}
                  </li>
                ))}
              </ul>
              {confirmDelete?.id === item.id && (
                <div className="delete-confirmation" role="group" aria-labelledby={`delete-title-${item.id}`}>
                  <p id={`delete-title-${item.id}`}>Delete {item.name}, all its topics, saved notes, and quiz progress permanently?</p>
                  {deleteError && <ErrorToast message={deleteError} />}
                  <div className="delete-actions">
                    <button type="button" className="chip-button" disabled={deleting} onClick={() => setConfirmDelete(null)}>Cancel</button>
                    <button type="button" className="primary" disabled={deleting || switching} onClick={deleteCategory}>{deleting ? "Deleting..." : "Delete category"}</button>
                  </div>
                </div>
              )}
            </section>
          ))}
        </div>
        {!selected && <p className="status">Select a topic to start a tutoring session.</p>}
      </section>
      <TutorPanel
        key={selected?.id ?? "closed"}
        ref={tutorRef}
        topicId={selected?.id ?? null}
        topic={selected?.title ?? null}
        level={selected?.level ?? LEVELS[0]}
        completed={selected?.completed ?? false}
        onClose={() => { void requestLeave(() => setSelected(null)); }}
        onRetryLeave={() => { if (pendingLeaveRef.current) void requestLeave(pendingLeaveRef.current); }}
        onDiscardLeave={discardAndLeave}
        onNoteSaved={markTopicHasNote}
        onProgress={(level, completed) => { if (selected) updateTopicProgress(selected.id, level, completed); }}
      />
    </>
  );
}

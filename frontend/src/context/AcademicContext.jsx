import { useQuery } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { useAuth } from "./AuthContext.jsx";
import { getSubjects } from "../services/api.js";

const AcademicContext = createContext(null);
const noSubjects = [];

// The last course and semester a user picked, remembered per user on this browser.
function readChoice(storageKey) {
  try {
    return { courseId: "", semesterId: "", ...JSON.parse(localStorage.getItem(storageKey) ?? "{}") };
  } catch {
    return { courseId: "", semesterId: "" };
  }
}

export function AcademicProvider({ children }) {
  const subjectsQuery = useQuery({ queryKey: ["subjects"], queryFn: getSubjects });
  const subjects = subjectsQuery.data ?? noSubjects;
  const { currentUser } = useAuth();
  const storageKey = `lexora:semester:${currentUser?.id ?? "anonymous"}`;
  const [choice, setChoice] = useState(() => ({ storageKey, ...readChoice(storageKey) }));
  // Another account on the same browser: read that account's choice in the same render.
  const current = choice.storageKey === storageKey ? choice : { storageKey, ...readChoice(storageKey) };
  if (current !== choice) {
    setChoice(current);
  }

  // Stable per user, so pages can call the setters from effects.
  const updateChoice = useCallback(
    (patch) => {
      setChoice((previous) => {
        const base = previous.storageKey === storageKey ? previous : { storageKey, ...readChoice(storageKey) };
        const next = { ...base, ...patch };
        if (next.courseId === base.courseId && next.semesterId === base.semesterId) {
          return base;
        }
        localStorage.setItem(storageKey, JSON.stringify({ courseId: next.courseId, semesterId: next.semesterId }));
        return next;
      });
    },
    [storageKey],
  );
  const setSelectedCourseId = useCallback((courseId) => updateChoice({ courseId, semesterId: "" }), [updateChoice]);
  const setSelectedSemesterId = useCallback((semesterId) => updateChoice({ semesterId }), [updateChoice]);

  // A remembered choice only counts while it still exists; otherwise (and before the
  // first pick) default to the course and semester of the first subject.
  const isKnown = (key, value) => Boolean(value) && subjects.some((subject) => subject[key] === value);
  const selectedCourseId = (isKnown("courseId", current.courseId) && current.courseId) || subjects[0]?.courseId || "";
  const selectedSemesterId =
    (subjects.some((subject) => subject.courseId === selectedCourseId && subject.semesterId === current.semesterId) && current.semesterId) ||
    subjects.find((subject) => subject.courseId === selectedCourseId)?.semesterId ||
    "";

  const selectedCourse = useMemo(
    () => subjects.find((subject) => subject.courseId === selectedCourseId)?.course ?? null,
    [selectedCourseId, subjects],
  );

  const semesters = useMemo(
    () =>
      Array.from(
        new Map(
          subjects
            .filter((subject) => subject.courseId === selectedCourseId)
            .map((subject) => [subject.semesterId, subject.semester]),
        ).values(),
      )
        .filter(Boolean)
        .sort((a, b) => a.number - b.number),
    [selectedCourseId, subjects],
  );

  const selectedSemester = useMemo(
    () => semesters.find((semester) => semester.id === selectedSemesterId) ?? null,
    [selectedSemesterId, semesters],
  );

  const semesterSubjects = useMemo(
    () =>
      subjects
        .filter(
          (subject) =>
            subject.courseId === selectedCourseId && subject.semesterId === selectedSemesterId,
        )
        .sort((a, b) => a.subjectCode.localeCompare(b.subjectCode)),
    [selectedCourseId, selectedSemesterId, subjects],
  );

  const value = {
    subjects,
    selectedCourse,
    selectedCourseId,
    selectedSemester,
    selectedSemesterId,
    semesters,
    semesterSubjects,
    isLoadingSubjects: subjectsQuery.isPending,
    subjectError: subjectsQuery.isError ? "Failed to load academic structure" : "",
    setSelectedCourseId,
    setSelectedSemesterId,
  };

  return <AcademicContext.Provider value={value}>{children}</AcademicContext.Provider>;
}

export function useAcademic() {
  const context = useContext(AcademicContext);
  if (!context) {
    throw new Error("useAcademic must be used inside AcademicProvider");
  }

  return context;
}

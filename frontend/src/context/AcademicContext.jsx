import { useQuery } from "@tanstack/react-query";
import { createContext, useContext, useMemo, useState } from "react";
import { getSubjects } from "../services/api.js";

const AcademicContext = createContext(null);
const noSubjects = [];

export function AcademicProvider({ children }) {
  const subjectsQuery = useQuery({ queryKey: ["subjects"], queryFn: getSubjects });
  const subjects = subjectsQuery.data ?? noSubjects;
  const [chosenCourseId, setSelectedCourseId] = useState("");
  const [chosenSemesterId, setSelectedSemesterId] = useState("");
  // Until the user picks one, default to the course and semester of the first subject.
  const selectedCourseId = chosenCourseId || subjects[0]?.courseId || "";
  const selectedSemesterId = chosenSemesterId || subjects[0]?.semesterId || "";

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

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AuthShell from "../components/AuthShell.jsx";
import Button from "../components/ui/Button.jsx";
import { Alert, Field, inputClass, selectClass } from "../components/ui/Field.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { getColleges, getPrograms, updateMyDetails } from "../services/api.js";

export default function SignupDetails() {
  const navigate = useNavigate();
  const { currentUser, setCurrentUser } = useAuth();
  // Google sign-ups arrive with their Google name already filled in.
  const [name, setName] = useState(currentUser?.name ?? "");
  const [collegeId, setCollegeId] = useState("");
  const [programId, setProgramId] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const collegesQuery = useQuery({ queryKey: ["colleges"], queryFn: getColleges });
  const programsQuery = useQuery({
    queryKey: ["programs", collegeId],
    queryFn: () => getPrograms({ collegeId }),
    enabled: Boolean(collegeId),
  });
  const colleges = collegesQuery.data ?? [];
  const programs = programsQuery.data ?? [];
  const loadError = collegesQuery.isError ? "Could not load colleges." : programsQuery.isError ? "Could not load programmes." : "";

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    try {
      setIsSubmitting(true);
      const user = await updateMyDetails({ name: name.trim(), collegeId, programId });
      setCurrentUser(user);
      navigate("/dashboard", { replace: true });
    } catch (submitError) {
      console.error("Failed to save signup details", submitError);
      setError(submitError.response?.data?.message ?? "Could not save details");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell
      step="Step 2 of 2"
      title="Where do you study?"
      description="Your college and programme decide which subjects and files you see. You can change them later in your profile."
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        {error || loadError ? <Alert>{error || loadError}</Alert> : null}
        <Field label="Your name" htmlFor="name">
          <input id="name" className={inputClass} autoComplete="name" required value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field label="College" htmlFor="college">
          <select
            id="college"
            className={selectClass}
            required
            value={collegeId}
            onChange={(event) => {
              setCollegeId(event.target.value);
              setProgramId("");
            }}
          >
            <option value="">{collegesQuery.isPending ? "Loading colleges…" : "Select college"}</option>
            {colleges.map((college) => (
              <option key={college.id} value={college.id}>
                {college.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Programme" htmlFor="program">
          <select id="program" className={selectClass} required value={programId} onChange={(event) => setProgramId(event.target.value)} disabled={!collegeId}>
            <option value="">{collegeId ? "Select programme" : "Select a college first"}</option>
            {programs.map((program) => (
              <option key={program.id} value={program.id}>
                {program.name}
              </option>
            ))}
          </select>
        </Field>
        <Button type="submit" className="w-full" disabled={isSubmitting || !name.trim() || !collegeId || !programId}>
          {isSubmitting ? "Saving…" : "Go to my dashboard"}
        </Button>
      </form>
    </AuthShell>
  );
}

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookPlus } from 'lucide-react';
import {
  ConfidenceLevel,
  StudySession,
  StudySessionInput,
} from '../types/study';
import { CONFIDENCE_LABELS } from '../utils/analytics';
import {
  getLocalDateString,
  isFutureLocalDate,
  isValidCalendarDate,
} from '../utils/dateUtils';

interface SessionFormProps {
  initialSession?: StudySession | null;
  presetDate?: string;
  presetSubject?: string;
  presetMinutes?: number;
  presetTopic?: string;
  presetConfidence?: ConfidenceLevel;
  presetReflectionNote?: string;
  existingSubjects?: string[];
  onSubmit: (data: StudySessionInput) => void;
  onCancel?: () => void;
  onOpenSubjectManager?: () => void;
  submitLabel?: string;
}

interface FormErrors {
  date?: string;
  subject?: string;
  customSubject?: string;
  minutes?: string;
  confidence?: string;
}

export const SessionForm: React.FC<SessionFormProps> = ({
  initialSession,
  presetDate,
  presetSubject,
  presetMinutes,
  presetTopic,
  presetConfidence,
  presetReflectionNote,
  existingSubjects = [],
  onSubmit,
  onCancel,
  onOpenSubjectManager,
  submitLabel,
}) => {
  const isEditing = Boolean(initialSession);

  // Include active user-configured subjects plus the session/preset subject if editing a removed subject
  const selectableSubjects = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const s of existingSubjects) {
      const trimmed = s.trim();
      if (!trimmed || trimmed.toLowerCase() === 'other') continue;
      const lower = trimmed.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        list.push(trimmed);
      }
    }
    const extra = initialSession?.subject || presetSubject;
    if (extra && extra.trim() && extra.trim().toLowerCase() !== 'other') {
      const trimmed = extra.trim();
      if (!seen.has(trimmed.toLowerCase())) {
        list.push(trimmed);
      }
    }
    return list;
  }, [existingSubjects, initialSession?.subject, presetSubject]);

  const resolveInitialSubjectFields = (subj?: string) => {
    if (!subj) return { selectVal: '', customVal: '' };
    const trimmed = subj.trim();
    const matched = selectableSubjects.find(
      (s) => s.toLowerCase() === trimmed.toLowerCase()
    );
    if (matched) {
      return { selectVal: matched, customVal: '' };
    }
    return { selectVal: 'Other', customVal: trimmed };
  };

  const initialSubj = resolveInitialSubjectFields(
    initialSession?.subject || presetSubject
  );

  const [date, setDate] = useState<string>(
    initialSession?.date ?? presetDate ?? getLocalDateString()
  );
  const [dateBadInput, setDateBadInput] = useState<boolean>(false);
  const [subjectSelect, setSubjectSelect] = useState<string>(
    initialSubj.selectVal
  );
  const [customSubject, setCustomSubject] = useState<string>(
    initialSubj.customVal
  );
  const [topic, setTopic] = useState<string>(
    initialSession?.topic ?? presetTopic ?? ''
  );
  const [minutesInput, setMinutesInput] = useState<string>(
    initialSession
      ? String(initialSession.minutes)
      : presetMinutes
        ? String(presetMinutes)
        : ''
  );
  const [minutesBadInput, setMinutesBadInput] = useState<boolean>(false);
  const [confidence, setConfidence] = useState<ConfidenceLevel | null>(
    initialSession?.confidence ?? presetConfidence ?? null
  );
  const [loggedAtHour, setLoggedAtHour] = useState<number>(
    initialSession?.loggedAtHour ?? new Date().getHours()
  );
  const [distractions, setDistractions] = useState<string[]>(
    initialSession?.distractions ?? []
  );
  const [reflectionNote, setReflectionNote] = useState<string>(
    initialSession?.reflectionNote ?? presetReflectionNote ?? ''
  );
  const [selectedTag, setSelectedTag] = useState<string>(
    initialSession?.tag ?? 'Deep Work'
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const submittingRef = useRef(false);

  useEffect(() => {
    if (initialSession) {
      const resolved = resolveInitialSubjectFields(initialSession.subject);
      setDate(initialSession.date);
      setDateBadInput(false);
      setSubjectSelect(resolved.selectVal);
      setCustomSubject(resolved.customVal);
      setTopic(initialSession.topic);
      setMinutesInput(String(initialSession.minutes));
      setMinutesBadInput(false);
      setConfidence(initialSession.confidence);
      setLoggedAtHour(initialSession.loggedAtHour ?? new Date().getHours());
      setDistractions(initialSession.distractions ?? []);
      setReflectionNote(initialSession.reflectionNote ?? '');
      setSelectedTag(initialSession.tag ?? 'Deep Work');
      setErrors({});
    } else if (
      presetSubject ||
      presetMinutes ||
      presetDate ||
      presetTopic ||
      presetConfidence !== undefined ||
      presetReflectionNote !== undefined
    ) {
      if (presetDate) {
        setDate(presetDate);
        setDateBadInput(false);
      }
      if (presetSubject) {
        const resolved = resolveInitialSubjectFields(presetSubject);
        setSubjectSelect(resolved.selectVal);
        setCustomSubject(resolved.customVal);
      }
      if (presetMinutes) {
        setMinutesInput(String(presetMinutes));
        setMinutesBadInput(false);
      }
      if (presetTopic !== undefined) {
        setTopic(presetTopic);
      }
      if (presetConfidence !== undefined) {
        setConfidence(presetConfidence);
      }
      if (presetReflectionNote !== undefined) {
        setReflectionNote(presetReflectionNote);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    initialSession,
    presetDate,
    presetSubject,
    presetMinutes,
    presetTopic,
    presetConfidence,
    presetReflectionNote,
  ]);

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};

    if (dateBadInput) {
      nextErrors.date =
        'Please enter a valid calendar date (for example, check the number of days in the month).';
    } else if (!date.trim()) {
      nextErrors.date = 'Study date is required.';
    } else if (!isValidCalendarDate(date.trim())) {
      nextErrors.date =
        'Please enter a valid calendar date in YYYY-MM-DD format.';
    } else if (isFutureLocalDate(date.trim())) {
      nextErrors.date = 'Study date cannot be in the future.';
    }

    if (!subjectSelect.trim()) {
      nextErrors.subject = 'Please select a subject.';
    } else if (subjectSelect === 'Other' && !customSubject.trim()) {
      nextErrors.customSubject = 'Please enter the subject name.';
    }

    const trimmedMinutes = minutesInput.trim();
    if (minutesBadInput) {
      nextErrors.minutes = 'Minutes studied must be a valid number.';
    } else if (!trimmedMinutes) {
      nextErrors.minutes = 'Please enter the number of minutes studied.';
    } else {
      const parsedMinutes = Number(trimmedMinutes);
      if (!Number.isFinite(parsedMinutes)) {
        nextErrors.minutes = 'Minutes studied must be a valid number.';
      } else if (parsedMinutes < 0) {
        nextErrors.minutes = 'Minutes studied cannot be negative.';
      } else if (
        parsedMinutes === 0 ||
        Math.round(parsedMinutes * 10) / 10 <= 0
      ) {
        nextErrors.minutes = 'Minutes studied must be greater than 0.';
      } else if (parsedMinutes > 1440) {
        nextErrors.minutes =
          'A single session cannot exceed 1,440 minutes (24 hours).';
      }
    }

    if (
      confidence === null ||
      !Number.isInteger(confidence) ||
      confidence < 1 ||
      confidence > 5
    ) {
      nextErrors.confidence = 'Please select a confidence rating from 1 to 5.';
    }

    return nextErrors;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    submittingRef.current = true;
    const resolvedSubject =
      subjectSelect === 'Other' ? customSubject.trim() : subjectSelect.trim();

    onSubmit({
      date: date.trim(),
      subject: resolvedSubject,
      topic: topic.trim(),
      minutes: Math.round(Number(minutesInput.trim()) * 10) / 10,
      confidence: confidence as ConfidenceLevel,
      tag: selectedTag,
      tags: [selectedTag],
      loggedAtHour,
      distractions: distractions.length > 0 ? distractions : undefined,
      reflectionNote: reflectionNote.trim() || undefined,
    });

    if (!isEditing) {
      setDate(getLocalDateString());
      setDateBadInput(false);
      setSubjectSelect('');
      setCustomSubject('');
      setTopic('');
      setMinutesInput('');
      setMinutesBadInput(false);
      setConfidence(null);
      setLoggedAtHour(new Date().getHours());
      setDistractions([]);
      setReflectionNote('');
      setErrors({});
    }

    // Release lock after synchronous state update finishes
    setTimeout(() => {
      submittingRef.current = false;
    }, 200);
  };

  const todayStr = getLocalDateString();

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Date */}
        <div className="min-w-0">
          <label
            htmlFor="session-date"
            className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Study Date <span className="text-orange-500 dark:text-orange-400">*</span>
          </label>
          <input
            id="session-date"
            type="date"
            max={todayStr}
            value={date}
            onChange={(e) => {
              setDateBadInput(Boolean(e.target.validity?.badInput));
              setDate(e.target.value);
              if (errors.date) {
                setErrors((prev) => ({ ...prev, date: undefined }));
              }
            }}
            aria-invalid={Boolean(errors.date)}
            className={`min-h-[42px] w-full min-w-0 rounded-lg border bg-zinc-50 px-3 py-2 text-sm text-zinc-900 font-mono-tabular transition-colors focus:outline-none focus:ring-2 focus:ring-orange-500 dark:bg-[#0E0E12] dark:text-zinc-100 ${
              errors.date
                ? 'border-red-500/80'
                : 'border-zinc-300 dark:border-zinc-700/90'
            }`}
          />
          {errors.date && (
            <p className="mt-1.5 text-xs text-red-600 dark:text-red-400" role="alert">
              {errors.date}
            </p>
          )}
        </div>

        {/* Minutes Studied */}
        <div className="min-w-0">
          <label
            htmlFor="session-minutes"
            className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Minutes Studied <span className="text-orange-500 dark:text-orange-400">*</span>
          </label>
          <input
            id="session-minutes"
            type="number"
            inputMode="numeric"
            min="1"
            max="1440"
            step="1"
            placeholder="e.g. 45"
            value={minutesInput}
            onChange={(e) => {
              setMinutesBadInput(Boolean(e.target.validity?.badInput));
              setMinutesInput(e.target.value);
              if (errors.minutes) {
                setErrors((prev) => ({ ...prev, minutes: undefined }));
              }
            }}
            aria-invalid={Boolean(errors.minutes)}
            className={`min-h-[42px] w-full rounded-lg border bg-zinc-50 px-3 py-2 text-sm text-zinc-900 font-mono-tabular placeholder:text-zinc-400 transition-colors focus:outline-none focus:ring-2 focus:ring-orange-500 dark:bg-[#0E0E12] dark:text-zinc-100 dark:placeholder:text-zinc-600 ${
              errors.minutes
                ? 'border-red-500/80'
                : 'border-zinc-300 dark:border-zinc-700/90'
            }`}
          />
          {errors.minutes && (
            <p className="mt-1.5 text-xs text-red-600 dark:text-red-400" role="alert">
              {errors.minutes}
            </p>
          )}
        </div>
      </div>

      {/* Subject */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="session-subject"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Subject <span className="text-orange-500 dark:text-orange-400">*</span>
            </label>
            {onOpenSubjectManager && (
              <button
                type="button"
                onClick={onOpenSubjectManager}
                className="inline-flex items-center gap-1 rounded text-[11px] font-medium text-teal-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:text-teal-400"
              >
                <BookPlus className="h-3 w-3" />
                <span>Add / Edit Subjects</span>
              </button>
            )}
          </div>
          <select
            id="session-subject"
            value={subjectSelect}
            onChange={(e) => {
              setSubjectSelect(e.target.value);
              if (errors.subject) {
                setErrors((prev) => ({ ...prev, subject: undefined }));
              }
            }}
            aria-invalid={Boolean(errors.subject)}
            className={`min-h-[42px] w-full rounded-lg border bg-zinc-50 px-3 py-2 text-sm text-zinc-900 transition-colors focus:outline-none focus:ring-2 focus:ring-orange-500 dark:bg-[#0E0E12] dark:text-zinc-100 ${
              errors.subject
                ? 'border-red-500/80'
                : 'border-zinc-300 dark:border-zinc-700/90'
            }`}
          >
            <option value="">Select a subject...</option>
            {selectableSubjects.map((subj) => (
              <option key={subj} value={subj}>
                {subj}
              </option>
            ))}
            <option value="Other">Other (enter custom subject)</option>
          </select>
          {selectableSubjects.length > 0 && (
            <div
              className="mt-2 flex flex-wrap gap-1.5"
              aria-label="Quick select subject"
            >
              {selectableSubjects.map((subj) => {
                const isSelected = subjectSelect === subj;
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => {
                      setSubjectSelect(subj);
                      if (errors.subject) {
                        setErrors((prev) => ({ ...prev, subject: undefined }));
                      }
                    }}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                      isSelected
                        ? 'border-orange-500 bg-orange-500/15 text-orange-700 dark:bg-orange-600/20 dark:text-orange-300'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-300 hover:text-zinc-900 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-400 dark:hover:border-zinc-700 dark:hover:text-zinc-200'
                    }`}
                  >
                    {subj}
                  </button>
                );
              })}
            </div>
          )}
          {errors.subject && (
            <p className="mt-1.5 text-xs text-red-600 dark:text-red-400" role="alert">
              {errors.subject}
            </p>
          )}
        </div>

        {/* Topic (Optional) */}
        <div>
          <label
            htmlFor="session-topic"
            className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Topic Studied <span className="text-zinc-500">(optional)</span>
          </label>
          <input
            id="session-topic"
            type="text"
            maxLength={100}
            placeholder="e.g. Algebra, Optics, Essay Draft"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 transition-colors focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-100 dark:placeholder:text-zinc-600"
          />
        </div>
      </div>

      {/* Custom Subject Input when Other is selected */}
      {subjectSelect === 'Other' && (
        <div>
          <label
            htmlFor="session-custom-subject"
            className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Custom Subject Name <span className="text-orange-500 dark:text-orange-400">*</span>
          </label>
          <input
            id="session-custom-subject"
            type="text"
            maxLength={60}
            placeholder="e.g. Physics, Economics, Biology"
            value={customSubject}
            onChange={(e) => {
              setCustomSubject(e.target.value);
              if (errors.customSubject) {
                setErrors((prev) => ({ ...prev, customSubject: undefined }));
              }
            }}
            aria-invalid={Boolean(errors.customSubject)}
            className={`min-h-[42px] w-full rounded-lg border bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 transition-colors focus:outline-none focus:ring-2 focus:ring-orange-500 dark:bg-[#0E0E12] dark:text-zinc-100 dark:placeholder:text-zinc-600 ${
              errors.customSubject
                ? 'border-red-500/80'
                : 'border-zinc-300 dark:border-zinc-700/90'
            }`}
          />
          {errors.customSubject && (
            <p className="mt-1.5 text-xs text-red-600 dark:text-red-400" role="alert">
              {errors.customSubject}
            </p>
          )}
        </div>
      )}

      {/* Confidence Rating 1 to 5 */}
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Confidence Rating (1–5) <span className="text-orange-500 dark:text-orange-400">*</span>
          </span>
          {confidence !== null && (
            <span className="text-xs text-zinc-600 dark:text-zinc-400">
              {confidence}/5 — {CONFIDENCE_LABELS[confidence]}
            </span>
          )}
        </div>
        <div
          role="radiogroup"
          aria-label="Confidence rating from 1 to 5"
          className="grid grid-cols-5 gap-1.5 sm:gap-2"
        >
          {([1, 2, 3, 4, 5] as ConfidenceLevel[]).map((level) => {
            const selected = confidence === level;
            return (
              <button
                key={level}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => {
                  setConfidence(level);
                  if (errors.confidence) {
                    setErrors((prev) => ({ ...prev, confidence: undefined }));
                  }
                }}
                className={`flex min-h-[44px] flex-col items-center justify-center rounded-lg border px-1.5 py-2 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 sm:px-2 ${
                  selected
                    ? 'border-orange-500 bg-orange-500/15 text-orange-700 dark:bg-orange-600/20 dark:text-orange-300'
                    : 'border-zinc-300 bg-zinc-50 text-zinc-600 hover:border-zinc-400 hover:text-zinc-900 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-400 dark:hover:border-zinc-600 dark:hover:text-zinc-200'
                }`}
              >
                <span className="font-mono-tabular text-sm font-semibold">
                  {level}
                </span>
                <span className="mt-0.5 hidden text-[11px] sm:block">
                  {CONFIDENCE_LABELS[level]}
                </span>
              </button>
            );
          })}
        </div>
        {errors.confidence && (
          <p className="mt-1.5 text-xs text-red-600 dark:text-red-400" role="alert">
            {errors.confidence}
          </p>
        )}
      </div>

      {/* Context Tag Label */}
      <div>
        <label className="mb-2 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
          Session Context Tag
        </label>
        <div className="flex flex-wrap gap-1.5">
          {['Deep Work', 'Exam Prep', 'Revision', 'Assignment', 'Quiz Drill'].map((tagOption) => {
            const isSelected = selectedTag === tagOption;
            return (
              <button
                key={tagOption}
                type="button"
                onClick={() => setSelectedTag(tagOption)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                  isSelected
                    ? 'border-orange-500 bg-orange-500/15 text-orange-700 dark:bg-orange-600/20 dark:text-orange-300'
                    : 'border-zinc-300 bg-zinc-50 text-zinc-600 hover:border-zinc-400 hover:text-zinc-900 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-400 dark:hover:border-zinc-600 dark:hover:text-zinc-200'
                }`}
              >
                {tagOption}
              </button>
            );
          })}
        </div>
      </div>

      {/* Optional Time of Day, Distractions & Reflection */}
      <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-[#0E0E12]/70">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Session Reflection & Context <span className="text-zinc-400">(optional)</span>
          </span>
          <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
            <span>Hour</span>
            <select
              value={loggedAtHour}
              onChange={(e) => setLoggedAtHour(Number(e.target.value))}
              className="rounded border border-zinc-300 bg-white px-2 py-0.5 font-mono-tabular text-[11px] text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
              aria-label="Study hour"
            >
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, '0')}:00
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mb-2.5 flex flex-wrap gap-1.5">
          {['Phone', 'Social', 'Fatigue', 'Noise', 'Other'].map((tag) => {
            const active = distractions.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() =>
                  setDistractions((prev) =>
                    prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                  )
                }
                className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  active
                    ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'border-zinc-300 bg-white text-zinc-600 hover:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400'
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>

        <textarea
          rows={2}
          maxLength={600}
          value={reflectionNote}
          onChange={(e) => setReflectionNote(e.target.value)}
          placeholder="Takeaways, blockers, or what to review next time..."
          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700/90 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-600"
        />
      </div>

      {/* Actions */}
      <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[42px] rounded-lg border border-zinc-300 bg-zinc-50 px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          className="min-h-[42px] rounded-lg bg-orange-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 whitespace-nowrap"
        >
          {submitLabel ?? (isEditing ? 'Save Changes' : 'Save Study Session')}
        </button>
      </div>
    </form>
  );
};

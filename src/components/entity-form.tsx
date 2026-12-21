"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { ActionState } from "@/lib/types";
import { isEmail } from "@/lib/validate";
import { City, Country, State } from "country-state-city";
import { ConfirmDialog } from "./confirm-form";

export type Field = {
  name: string;
  label: string;
  type?: string;
  defaultValue?: string;
  options?: { value: string; label: string }[];
  wide?: boolean;
  required?: boolean;
  hint?: string;
};

export function EntityForm({
  action,
  fields,
  hidden,
  submitLabel,
  confirm = true,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  fields: Field[];
  hidden?: Record<string, string>;
  submitLabel: string;
  confirm?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [dirty, setDirty] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const formRef = useRef<HTMLFormElement>(null);
  const confirmed = useRef(false);
  const creating = /^create\b/i.test(submitLabel);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map((field) => [field.name, field.defaultValue ?? ""])),
  );
  const countries = Country.getAllCountries();
  const selectedCountry = countries.find((country) => country.name === values.country);
  const states = selectedCountry
    ? State.getStatesOfCountry(selectedCountry.isoCode)
    : [];
  const selectedState = states.find((state) => state.name === values.state);
  const cities =
    selectedCountry && selectedState
      ? City.getCitiesOfState(selectedCountry.isoCode, selectedState.isoCode)
      : [];
  useEffect(() => {
    const onLeave = (event: BeforeUnloadEvent) => {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  return (
    <form
      ref={formRef}
      action={formAction}
      className="card stack"
      noValidate
      onSubmit={(event) => {
        const nextErrors: Record<string, string> = {};
        for (const field of fields) {
          const val = (values[field.name] ?? "").trim();
          if (field.required) {
            if (field.type === "checkbox" && val !== "yes") {
              nextErrors[field.name] = `${field.label} is required.`;
              continue;
            }
            if (field.type !== "checkbox" && !val) {
              nextErrors[field.name] = `${field.label} is required.`;
              continue;
            }
          }
          if (field.type === "email" && val && !isEmail(val)) {
            nextErrors[field.name] = "Enter a valid email address with a complete domain (for example, name@company.com).";
          }
        }
        if (Object.keys(nextErrors).length) {
          event.preventDefault();
          setConfirming(false);
          setLocalErrors(nextErrors);
          return;
        }
        if (!confirm || state?.warning) return;
        if (confirmed.current) {
          confirmed.current = false;
          return;
        }
        event.preventDefault();
        setLocalErrors({});
        setConfirming(true);
      }}
      onChange={(event) => {
        const target = event.target;
        if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)) return;
        if (!target.name || target instanceof HTMLInputElement && target.type === "file") return;
        setDirty(true);
        const value =
          target instanceof HTMLInputElement && target.type === "checkbox"
            ? target.checked
              ? "yes"
              : ""
            : target.value;
        setValues((current) => {
          if (target.name === "country") {
            return { ...current, country: value, state: "", city: "" };
          }
          if (target.name === "state") {
            return { ...current, state: value, city: "" };
          }
          return { ...current, [target.name]: value };
        });
      }}
    >
      {state?.error ? <p className="warn">{state.error}</p> : null}
      {state?.warning ? <p className="warn">{state.warning}</p> : null}
      {state?.warning ? <input type="hidden" name="confirmDuplicate" value="yes" /> : null}
      {hidden
        ? Object.entries(hidden).map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)
        : null}
      <div className="form-grid">
        {fields.map((field) => (
          <label key={field.name} className={`field ${field.wide ? "wide" : ""}`}>
            <span>
              {field.label}
              {field.required ? <span className="req" aria-hidden="true"> *</span> : null}
            </span>
            {field.name === "country" ? (
              <select name="country" value={values.country ?? ""} onChange={() => undefined}>
                <option value="">Select country</option>
                {countries.map((country) => (
                  <option key={country.isoCode} value={country.name}>
                    {country.name}
                  </option>
                ))}
              </select>
            ) : field.name === "state" ? (
            <select
            name="state"
            value={values.state ?? ""}
            disabled={!selectedCountry}
            onChange={() => undefined}
            >
              <option value="">Select state</option>
              {states.map((state) => (
                <option key={state.isoCode} value={state.name}>
                  {state.name}
                  </option>
                ))}
              </select>
            ) : field.name === "city" ? (
              <select
                name="city"
                value={values.city ?? ""}
                disabled={!selectedState}
                onChange={() => undefined}
              >
                <option value="">Select city</option>
                {cities.map((city, index) => (
                  <option key={`${city.name}-${index}`} value={city.name}>
                    {city.name}
                  </option>
                ))}
              </select>
            ) : field.type === "select" ? (
              <select
                name={field.name}
                value={values[field.name] ?? ""}
                required={field.required}
                aria-invalid={Boolean(localErrors[field.name] || state?.fieldErrors?.[field.name])}
                onChange={() => undefined}
              >
                <option value="">Select</option>
                {field.options?.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ) : field.type === "textarea" ? (
              <textarea name={field.name} value={values[field.name] ?? ""} required={field.required} onChange={() => undefined} />
            ) : field.type === "checkbox" ? (
              <input name={field.name} type="checkbox" value="yes" checked={(values[field.name] ?? "") === "yes"} onChange={() => undefined} />
            ) : field.type === "file" ? (
              <input name={field.name} type="file" accept={field.hint} required={field.required} />
            ) : (
              <input name={field.name} type={field.type ?? "text"} required={field.required} value={values[field.name] ?? ""} onChange={() => undefined} />
            )}
            {localErrors[field.name] || state?.fieldErrors?.[field.name] ? <p className="err">{localErrors[field.name] || state?.fieldErrors?.[field.name]}</p> : null}
          </label>
        ))}
      </div>
      <button className="btn-primary" disabled={pending}>
        {pending ? "Saving…" : state?.warning ? "Save anyway" : submitLabel}
      </button>
      {confirming ? (
        <ConfirmDialog
          title={creating ? "Create this record?" : "Save this record?"}
          message={creating ? "This adds a new record to the workspace." : "This updates the existing record."}
          confirmLabel={submitLabel}
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            confirmed.current = true;
            setConfirming(false);
            formRef.current?.requestSubmit();
          }}
        />
      ) : null}
    </form>
  );
}

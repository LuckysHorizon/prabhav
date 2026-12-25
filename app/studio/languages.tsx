import { languageCodes, languages, type Language } from "../../lib/types.ts";

/** Every language the voices speak, named in its own script and in English. */
export function LanguageOptions({ value, onChange, disabled }: { value: Language; onChange: (code: Language) => void; disabled?: boolean }) {
  return (
    <select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value as Language)}>
      {languageCodes.map((code) => (
        <option key={code} value={code} lang={languages[code].html}>{code === "en-IN" ? "English" : `${languages[code].own} (${languages[code].name})`}</option>
      ))}
    </select>
  );
}

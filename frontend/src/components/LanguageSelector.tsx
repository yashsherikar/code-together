import { SUPPORTED_LANGUAGES } from "../lib/types";

interface Props {
  value: string;
  onChange: (language: string) => void;
}

export default function LanguageSelector({ value, onChange }: Props) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-lg bg-black/40 border border-white/10 px-3 py-1.5 text-sm text-white outline-none focus:border-white/30 transition-colors cursor-pointer"
    >
      {SUPPORTED_LANGUAGES.map((lang) => (
        <option key={lang.id} value={lang.id} className="bg-[#000000]">
          {lang.label}
        </option>
      ))}
    </select>
  );
}

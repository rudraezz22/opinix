'use client'

interface ProfileCustomizerProps {
  profile: {
    theme: string
    primary_color: string
    font_family: string
    profile_effect: string
    is_public: boolean
    show_compatibility: boolean
    allow_dms: boolean
  }
  onUpdate: (updates: Partial<Record<string, unknown>>) => void
}

const THEMES = [
  { name: 'Ember', value: 'dark', previewClass: 'bg-[#121110]' },
  { name: 'Daylight', value: 'light', previewClass: 'bg-[#f2efe8] border border-[#3a352d]' },
  { name: 'Midnight', value: 'midnight', previewClass: 'bg-[#0c1016]' },
  { name: 'Sepia', value: 'sepia', previewClass: 'bg-[#2a2119]' },
]

const COLORS = [
  { name: 'Amber', value: '#d9a441' },
  { name: 'Rust', value: '#c96f5e' },
  { name: 'Moss', value: '#7a9b5c' },
  { name: 'Slate', value: '#6d87a8' },
  { name: 'Plum', value: '#96638a' },
  { name: 'Sand', value: '#c2b49a' },
]

const FONTS = [
  { name: 'Default', value: 'default', sampleClass: '' },
  { name: 'Serif', value: 'serif', sampleClass: 'font-serif' },
  { name: 'Monospace', value: 'mono', sampleClass: 'font-mono' },
]

const EFFECTS = [
  { name: 'None', value: 'none' },
  { name: 'Subtle', value: 'subtle' },
]

export function ProfileCustomizer({ profile, onUpdate }: ProfileCustomizerProps) {
  return (
    <div className="space-y-8">
      <fieldset>
        <legend className="label-field !mb-3 text-base font-semibold text-[#f4f1ea]">Theme</legend>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {THEMES.map((theme) => (
            <button
              key={theme.value}
              type="button"
              onClick={() => onUpdate({ theme: theme.value })}
              aria-pressed={profile.theme === theme.value}
              className={`rounded-md border p-3 text-left transition-colors ${
                profile.theme === theme.value
                  ? 'border-[#d9a441]'
                  : 'border-[#3a352d] hover:border-[#55503f]'
              }`}
            >
              <span aria-hidden="true" className={`block h-10 w-full rounded ${theme.previewClass}`} />
              <span className="mt-2 block text-sm font-medium">{theme.name}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label-field !mb-3 text-base font-semibold text-[#f4f1ea]">
          Accent color
        </legend>
        <div className="flex flex-wrap gap-3" role="group" aria-label="Accent color">
          {COLORS.map((color) => (
            <button
              key={color.value}
              type="button"
              onClick={() => onUpdate({ primary_color: color.value })}
              aria-pressed={profile.primary_color === color.value}
              aria-label={color.name}
              title={color.name}
              className={`h-11 w-11 rounded-full border-2 ${
                profile.primary_color === color.value ? 'border-[#f4f1ea]' : 'border-transparent'
              }`}
              style={{ backgroundColor: color.value }}
            />
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label-field !mb-3 text-base font-semibold text-[#f4f1ea]">
          Reading font
        </legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {FONTS.map((font) => (
            <button
              key={font.value}
              type="button"
              onClick={() => onUpdate({ font_family: font.value })}
              aria-pressed={profile.font_family === font.value}
              className={`rounded-md border p-3 text-left transition-colors ${
                profile.font_family === font.value
                  ? 'border-[#d9a441]'
                  : 'border-[#3a352d] hover:border-[#55503f]'
              }`}
            >
              <span className={`block font-display ${font.sampleClass}`}>The quick brown fox</span>
              <span className="mt-1 block text-sm text-[#8b8577]">{font.name}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label-field !mb-3 text-base font-semibold text-[#f4f1ea]">
          Profile effect
        </legend>
        <div className="flex gap-3" role="group" aria-label="Profile effect">
          {EFFECTS.map((effect) => (
            <button
              key={effect.value}
              type="button"
              onClick={() => onUpdate({ profile_effect: effect.value })}
              aria-pressed={profile.profile_effect === effect.value}
              className={`btn-secondary min-w-[110px] ${
                profile.profile_effect === effect.value ? '!border-[#d9a441] !text-[#f4f1ea]' : ''
              }`}
            >
              {effect.name}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label-field !mb-3 text-base font-semibold text-[#f4f1ea]">Privacy</legend>
        <div className="space-y-3">
          <ToggleRow
            id="is_public"
            label="Public profile"
            description="Allow anyone to view your profile and posts."
            checked={profile.is_public}
            onChange={(checked) => onUpdate({ is_public: checked })}
          />
          <ToggleRow
            id="show_compatibility"
            label="Show compatibility"
            description="Display your compatibility scores on your profile."
            checked={profile.show_compatibility}
            onChange={(checked) => onUpdate({ show_compatibility: checked })}
          />
          <ToggleRow
            id="allow_dms"
            label="Allow dilemma challenges"
            description="Let other users send you dilemma challenges."
            checked={profile.allow_dms}
            onChange={(checked) => onUpdate({ allow_dms: checked })}
          />
        </div>
      </fieldset>
    </div>
  )
}

function ToggleRow({
  id,
  label,
  description,
  checked,
  onChange,
}: {
  id: string
  label: string
  description: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <div className="card flex items-center justify-between gap-4 p-4">
      <span>
        <label htmlFor={id} className="cursor-pointer text-sm font-medium text-[#f4f1ea]">
          {label}
        </label>
        <span className="mt-0.5 block text-sm text-[#8b8577]" aria-hidden="true">
          {description}
        </span>
        <span className="sr-only">{description}</span>
      </span>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-5 w-5 shrink-0 accent-[#d9a441]"
      />
    </div>
  )
}

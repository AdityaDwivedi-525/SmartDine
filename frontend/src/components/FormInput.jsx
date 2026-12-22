function FormInput({
  id,
  name,
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  error,
  helperText,
  required = false,
  autoComplete,
  icon: Icon,
  disabled = false,
}) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-sm font-medium text-stone-800"
      >
        {label}
        {required ? (
          <span className="ml-0.5 text-orange-600" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>

      <div className="relative">
        {Icon ? (
          <Icon
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400"
            aria-hidden="true"
          />
        ) : null}

        <input
          id={id}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error ? `${id}-error` : helperText ? `${id}-helper` : undefined
          }
          className={`block w-full rounded-xl border bg-white py-2.5 pr-3.5 text-sm text-stone-900 placeholder:text-stone-400 transition focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-500 ${
            Icon ? 'pl-10' : 'pl-3.5'
          } ${
            error
              ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
              : 'border-stone-300 hover:border-stone-400 focus:border-orange-500 focus:ring-orange-500/20'
          }`}
        />
      </div>

      {error ? (
        <p id={`${id}-error`} className="text-xs font-medium text-red-600">
          {error}
        </p>
      ) : helperText ? (
        <p id={`${id}-helper`} className="text-xs text-stone-500">
          {helperText}
        </p>
      ) : null}
    </div>
  )
}

export default FormInput

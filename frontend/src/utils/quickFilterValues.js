// athen: the generic list's quick filters as CRM's lists had them: a Link or
// Select field takes several values (`in`), a Date or Datetime field a from-to
// range (`between`). Each reads and writes the Filter control's conditions
// ({ field, fieldname, operator, value }), owning the conditions on its field
// with one of its operators; a condition the Filter popover made with another
// operator (`not in`, `>`) stays as it is.

const OWNED_OPERATORS = {
  link: ['in', 'equals'],
  select: ['in', 'equals'],
  date: ['between', 'equals'],
}

/**
 * 'link', 'select' or 'date' for a field these quick filters draw; null for
 * the rest, which the framework's QuickFilter draws. `name` is a self Link the
 * framework searches as text, and a Dynamic Link has no doctype to list.
 */
export function getQuickFilterKind(field) {
  if (!field || field.fieldname === 'name') return null
  if (field.fieldtype === 'Link' && field.options) return 'link'
  if (['Select', 'Autocomplete'].includes(field.fieldtype)) return 'select'
  if (['Date', 'Datetime'].includes(field.fieldtype)) return 'date'
  return null
}

const owns = (field) => (condition) =>
  condition.fieldname === field.fieldname &&
  (OWNED_OPERATORS[getQuickFilterKind(field)] || []).includes(
    condition.operator,
  )

/** The values a quick filter shows: the chosen ones, or a [from, to] range. */
export function getQuickFilterValues(conditions = [], field) {
  const condition = conditions.find(owns(field))
  if (!condition) return []
  const { operator, value } = condition
  if (operator === 'equals') {
    if (value == null || value === '') return []
    // one saved date is that day to that day
    return getQuickFilterKind(field) === 'date' ? [value, value] : [value]
  }
  if (Array.isArray(value)) return value
  // a range or list typed as text
  return typeof value === 'string' && value
    ? value
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean)
    : []
}

/**
 * The conditions with `field`'s quick filter set to `values`: several values
 * are `in`, a complete range `between`; none clears it. The first owned
 * condition keeps its place; any other owned one on the field goes.
 */
export function setQuickFilterValues(conditions = [], field, values = []) {
  const kind = getQuickFilterKind(field)
  const isOwned = owns(field)
  const index = conditions.findIndex(isOwned)
  const rest = conditions.filter((condition) => !isOwned(condition))
  const isSet =
    kind === 'date'
      ? values?.length === 2 && values[0] && values[1]
      : values?.length > 0
  if (!isSet) return index === -1 ? conditions : rest
  const condition = {
    field,
    fieldname: field.fieldname,
    operator: kind === 'date' ? 'between' : 'in',
    value: [...values],
  }
  if (index === -1) return [...conditions, condition]
  const before = conditions.slice(0, index).filter((c) => !isOwned(c)).length
  return [...rest.slice(0, before), condition, ...rest.slice(before)]
}

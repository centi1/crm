import { describe, expect, it } from 'vitest'
import {
  getQuickFilterKind,
  getQuickFilterValues,
  setQuickFilterValues,
} from '@/utils/quickFilterValues'
import { withSerialNumbers } from '@/utils/genericListView'

const territory = { fieldname: 'territory', fieldtype: 'Link', options: 'CRM Territory' }
const status = { fieldname: 'status', fieldtype: 'Select', options: 'New\nOpen' }
const created = { fieldname: 'creation', fieldtype: 'Datetime' }
const name = { fieldname: 'name', fieldtype: 'Link', options: 'CRM Lead' }

describe('quick filter values (athen)', () => {
  it('draws Link, Select and dates itself, leaves name and text to the framework', () => {
    expect(getQuickFilterKind(territory)).toBe('link')
    expect(getQuickFilterKind(status)).toBe('select')
    expect(getQuickFilterKind(created)).toBe('date')
    expect(getQuickFilterKind(name)).toBe(null)
    expect(getQuickFilterKind({ fieldname: 'x', fieldtype: 'Data' })).toBe(null)
  })

  it('reads in, equals and between conditions', () => {
    const conditions = [
      { fieldname: 'territory', operator: 'in', value: ['A', 'B'] },
      { fieldname: 'status', operator: 'equals', value: 'Open' },
      { fieldname: 'creation', operator: 'equals', value: '2026-12-01' },
    ]
    expect(getQuickFilterValues(conditions, territory)).toEqual(['A', 'B'])
    expect(getQuickFilterValues(conditions, status)).toEqual(['Open'])
    expect(getQuickFilterValues(conditions, created)).toEqual([
      '2026-12-01',
      '2026-12-01',
    ])
  })

  it('writes several values as in and a range as between, in place', () => {
    const other = { fieldname: 'source', operator: 'equals', value: 'Web' }
    const notIn = { fieldname: 'status', operator: 'not in', value: ['New'] }
    let conditions = [
      { fieldname: 'status', operator: 'equals', value: 'Open' },
      other,
      notIn,
    ]
    conditions = setQuickFilterValues(conditions, status, ['Open', 'New'])
    expect(conditions).toEqual([
      { field: status, fieldname: 'status', operator: 'in', value: ['Open', 'New'] },
      other,
      notIn,
    ])
    conditions = setQuickFilterValues(conditions, created, ['2026-12-01', '2026-12-14'])
    expect(conditions.at(-1)).toMatchObject({
      operator: 'between',
      value: ['2026-12-01', '2026-12-14'],
    })
    // half a range sets nothing; an empty pick clears only the owned condition
    expect(setQuickFilterValues([], created, ['2026-12-01'])).toEqual([])
    expect(setQuickFilterValues(conditions, status, [])).toEqual([
      other,
      notIn,
      conditions.at(-1),
    ])
  })

  it('numbers an idx column across pages', () => {
    const rows = [{ name: 'a', idx: 0 }, { name: 'b', idx: 0 }]
    expect(withSerialNumbers(rows, 40, [{ key: 'idx' }]).map((r) => r.idx)).toEqual([41, 42])
    expect(withSerialNumbers(rows, 40, [{ key: 'title' }])).toBe(rows)
  })
})

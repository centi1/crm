<!--
  athen: the generic list's quick filter, as CRM's lists had it before the
  generic list page: a Link or Select field takes several values (`in`), a Date
  or Datetime field a from-to range (`between`). Every other field, and the
  customize mode, is the framework's QuickFilter. All of them edit the same
  conditions the Filter popover does.
-->
<template>
  <QuickFilter
    v-if="customizing"
    v-model:filters="filters"
    v-model:fields="fields"
    v-model:customizing="customizing"
    :doctype="doctype"
    :currentUserOption="currentUserOption"
    @done="(value) => emit('done', value)"
  />
  <div v-else ref="root" class="flex flex-wrap items-center gap-2">
    <div
      v-for="field in visibleFields"
      :key="field.fieldname"
      class="shrink-0"
      :style="{ width: `${widthOf(field)}px` }"
    >
      <MultiSelect
        v-if="kindOf(field) === 'select'"
        :modelValue="getValues(field)"
        :options="getSelectOptions(field)"
        :placeholder="__(field.label)"
        variant="subtle"
        @update:modelValue="(values) => setValues(field, values)"
      />
      <LinkMultiSelect
        v-else-if="kindOf(field) === 'link'"
        :modelValue="getValues(field)"
        :doctype="field.options"
        :placeholder="__(field.label)"
        @update:modelValue="(values) => setValues(field, values)"
      />
      <DateRangePicker
        v-else-if="kindOf(field) === 'date'"
        class="w-full"
        :modelValue="getValues(field)"
        :placeholder="__(field.label)"
        @update:modelValue="(values) => setValues(field, values)"
      />
      <QuickFilter
        v-else
        v-model:filters="filters"
        :fields="[field]"
        :doctype="doctype"
        :currentUserOption="currentUserOption"
      />
    </div>
    <Button
      v-if="hiddenCount > 0 || expanded"
      class="shrink-0 whitespace-nowrap"
      variant="subtle"
      :label="expanded ? __('Show less') : __('{0} more', [hiddenCount])"
      @click="expanded = !expanded"
    />
  </div>
</template>

<script setup>
import LinkMultiSelect from '@/components/Controls/LinkMultiSelect.vue'
import {
  getQuickFilterKind,
  getQuickFilterValues,
  setQuickFilterValues,
} from '@/utils/quickFilterValues'
import { QuickFilter } from '@framework/ui/components/QuickFilter'
import { useResizeObserver } from '@vueuse/core'
import { Button, DateRangePicker, MultiSelect } from 'frappe-ui'
import { computed, ref } from 'vue'

const props = defineProps({
  doctype: { type: String, required: true },
  currentUserOption: { type: Boolean, default: false },
})

const emit = defineEmits(['done'])

const filters = defineModel('filters', { type: Array, default: () => [] })
const fields = defineModel('fields', { type: Array, default: undefined })
const customizing = defineModel('customizing', {
  type: Boolean,
  default: false,
})

// the framework's widths: an input is w-40 and the row's gap 8px; a range is wider
const WIDTH = 160
const RANGE_WIDTH = 208
const GAP = 8
const MORE_WIDTH = 84

const surfaced = computed(() => fields.value || [])

const kindOf = (field) => getQuickFilterKind(field)
const widthOf = (field) => (kindOf(field) === 'date' ? RANGE_WIDTH : WIDTH)

const getValues = (field) => getQuickFilterValues(filters.value, field)
function setValues(field, values) {
  filters.value = setQuickFilterValues(filters.value, field, values)
}

function getSelectOptions(field) {
  return (field.options || '')
    .split('\n')
    .map((option) => option.trim())
    .filter(Boolean)
    .map((option) => ({ label: __(option), value: option }))
}

// One row: the inputs past its width wait behind "N more", as the framework's do
const root = ref(null)
const rowWidth = ref(0)
const expanded = ref(false)
useResizeObserver(root, ([entry]) => (rowWidth.value = entry.contentRect.width))

const shownCount = computed(() => {
  const all = surfaced.value
  if (!rowWidth.value) return all.length
  const fit = (room) => {
    let used = 0
    let count = 0
    for (const field of all) {
      used += (count ? GAP : 0) + widthOf(field)
      if (used > room) break
      count++
    }
    return count
  }
  if (fit(rowWidth.value) >= all.length) return all.length
  return Math.max(1, fit(rowWidth.value - MORE_WIDTH - GAP))
})
const hiddenCount = computed(() =>
  Math.max(0, surfaced.value.length - shownCount.value),
)
const visibleFields = computed(() =>
  expanded.value ? surfaced.value : surfaced.value.slice(0, shownCount.value),
)
</script>

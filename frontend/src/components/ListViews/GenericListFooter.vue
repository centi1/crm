<!-- The generic list's footer: page sizes, Load More, and "N of M". A capped
     total reads "1000+" and asks for the exact count when clicked. -->
<template>
  <div
    class="flex shrink-0 items-center justify-between gap-2 border-t border-outline-gray-1 py-2"
  >
    <div class="flex items-center gap-2">
      <TabButtons
        :modelValue="pageSize"
        :options="pageSizeTabs"
        @update:modelValue="(size) => emit('pageSize', Number(size))"
      />
      <Button
        v-if="hasCounts && (totalCapped || start + rowCount < totalCount)"
        variant="subtle"
        :label="__('Load More')"
        @click="emit('loadMore')"
      />
    </div>
    <!-- athen: Previous / Next with the range of rows on screen -->
    <div v-if="hasCounts && pager" class="flex items-center gap-1">
      <Button
        variant="ghost"
        icon="lucide-chevron-left"
        :tooltip="__('Previous')"
        :disabled="start <= 0"
        @click="emit('previous')"
      />
      <span class="whitespace-nowrap text-sm text-ink-gray-5">
        {{ rowCount ? (start + 1).toLocaleString() : 0 }}–{{
          (start + rowCount).toLocaleString()
        }}
        {{ __('of') }}
        <Tooltip v-if="totalCapped" :text="__('Count all')">
          <button
            type="button"
            class="rounded-1 text-ink-gray-9 underline decoration-dotted underline-offset-[3px]"
            @click="emit('count')"
          >
            {{ totalCount.toLocaleString() }}+
          </button>
        </Tooltip>
        <template v-else>{{ totalCount.toLocaleString() }}</template>
      </span>
      <Button
        variant="ghost"
        icon="lucide-chevron-right"
        :tooltip="__('Next')"
        :disabled="!hasNext"
        @click="emit('next')"
      />
    </div>
    <span v-else-if="hasCounts" class="text-sm text-ink-gray-5">
      {{ rowCount }} {{ __('of') }}
      <Tooltip v-if="totalCapped" :text="__('Count all')">
        <button
          type="button"
          class="rounded-1 text-ink-gray-9 underline decoration-dotted underline-offset-[3px]"
          @click="emit('count')"
        >
          {{ totalCount.toLocaleString() }}+
        </button>
      </Tooltip>
      <template v-else>{{ totalCount.toLocaleString() }}</template>
    </span>
    <Skeleton v-else class="h-3 w-16 rounded-1" />
  </div>
</template>

<script setup>
import { Button, Skeleton, TabButtons, Tooltip } from 'frappe-ui'
import { computed } from 'vue'

const props = defineProps({
  pageSize: { type: Number, default: 20 },
  // the page sizes offered; a Cards view stops at 100
  pageSizes: { type: Array, default: () => [20, 50, 100, 500] },
  rowCount: { type: Number, default: 0 },
  totalCount: { type: Number, default: 0 },
  // the total is a floor: more records match than were counted
  totalCapped: { type: Boolean, default: false },
  // false until the first answer lands, so "0 of 0" never shows
  hasCounts: { type: Boolean, default: false },
  // athen: Previous / Next paging; `start` is the rows skipped before the first one shown
  pager: { type: Boolean, default: false },
  start: { type: Number, default: 0 },
})

const emit = defineEmits(['loadMore', 'pageSize', 'count', 'previous', 'next'])

const hasNext = computed(
  () => props.totalCapped || props.start + props.rowCount < props.totalCount,
)

const pageSizeTabs = computed(() =>
  props.pageSizes.map((size) => ({ label: String(size), value: size })),
)
</script>

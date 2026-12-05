<!-- A task of mine has fallen due: a card at the top right until it is opened or dismissed, and the
  browser's own notification where the user has allowed it. The tasks due today are read every few
  minutes; the due moment itself is watched here, so the card comes at the task's time. -->
<template>
  <Teleport to="body">
    <div v-if="alerts.length" class="fixed top-4 right-4 z-50 w-96 max-w-[calc(100vw-2rem)]">
      <TransitionGroup name="popup" tag="div" class="space-y-2">
        <div
          v-for="alert in alerts"
          :key="alert.key"
          class="flex items-start gap-2 rounded-6 bg-surface-elevation-1 p-3 shadow-sm drop-shadow-2xl ring-1 ring-outline-gray-2"
        >
          <span class="lucide-alarm-clock mt-0.5 size-4 shrink-0 text-amber-500" aria-hidden="true" />
          <div class="min-w-0 flex-1 text-base">
            <div class="mb-1 font-medium text-ink-gray-8">
              {{ __('Task due now') }}: {{ alert.title }}
            </div>
            <div class="truncate text-ink-gray-6">
              {{ alert.record || alert.reference_docname || '' }} · {{ alert.time }}
            </div>
            <div class="mt-2 flex gap-2">
              <Button
                v-if="alert.reference_docname"
                variant="solid"
                size="sm"
                :label="__('Open')"
                @click="open(alert)"
              />
              <Button size="sm" :label="__('Dismiss')" @click="dismiss(alert)" />
            </div>
          </div>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<script setup>
import { sessionStore } from '@/stores/session'
import { globalStore } from '@/stores/global'
import { Button, call } from 'frappe-ui'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

const REFRESH_MS = 5 * 60 * 1000
const CHECK_MS = 20 * 1000
// a task that fell due while the CRM was closed still shows, if that was not long ago
const LOOK_BACK_MS = 2 * 60 * 60 * 1000
const SHOWN_KEY = 'crm-task-due-shown'

const router = useRouter()
const session = sessionStore()
const { $socket } = globalStore()

const alerts = ref([])
let tasks = []
let refreshTimer, checkTimer

const pad = (n) => String(n).padStart(2, '0')
const stamp = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
const parse = (s) => new Date(String(s).replace(' ', 'T').slice(0, 19))
const keyOf = (task) => `${task.name}|${task.due_date}`

function shown() {
  try {
    return JSON.parse(localStorage.getItem(SHOWN_KEY) || '{}')
  } catch {
    return {}
  }
}

function remember(key) {
  const all = shown()
  all[key] = Date.now()
  // yesterday's entries are of no use
  for (const k in all) if (Date.now() - all[k] > 2 * 24 * 60 * 60 * 1000) delete all[k]
  localStorage.setItem(SHOWN_KEY, JSON.stringify(all))
}

async function refresh() {
  if (!session.user) return
  const now = new Date()
  const from = new Date(now.getTime() - LOOK_BACK_MS)
  const until = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59)
  try {
    tasks = await call('frappe.client.get_list', {
      doctype: 'CRM Task',
      fields: ['name', 'title', 'due_date', 'reference_doctype', 'reference_docname'],
      filters: [
        ['assigned_to', '=', session.user],
        ['status', 'not in', ['Done', 'Canceled']],
        ['all_day', '=', 0],
        ['due_date', '>=', stamp(from)],
        ['due_date', '<=', stamp(until)],
      ],
      limit_page_length: 50,
    })
  } catch {
    return // offline or no access to tasks: nothing to show
  }
  // a task done or moved meanwhile takes its card with it
  const live = new Set(tasks.map(keyOf))
  alerts.value = alerts.value.filter((a) => live.has(a.key))
  check()
}

function check() {
  const now = Date.now()
  const seen = shown()
  for (const task of tasks) {
    const key = keyOf(task)
    const due = parse(task.due_date).getTime()
    if (due > now || now - due > LOOK_BACK_MS || seen[key]) continue
    if (alerts.value.some((a) => a.key === key)) continue
    remember(key)
    raise(task, key)
  }
}

async function raise(task, key) {
  const due = parse(task.due_date)
  const alert = {
    key,
    name: task.name,
    title: task.title || __('Task'),
    time: `${pad(due.getHours())}:${pad(due.getMinutes())}`,
    reference_doctype: task.reference_doctype,
    reference_docname: task.reference_docname,
    record: '',
  }
  if (task.reference_doctype === 'CRM Lead' && task.reference_docname) {
    try {
      const lead = await call('frappe.client.get_value', {
        doctype: 'CRM Lead',
        filters: { name: task.reference_docname },
        fieldname: 'lead_name',
      })
      alert.record = lead?.lead_name || ''
    } catch {
      // the card still shows, with the record's id
    }
  }
  alerts.value.push(alert)
  desktopNotice(alert)
}

function desktopNotice(alert) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  try {
    const notice = new Notification(`${__('Task due now')}: ${alert.title}`, {
      body: [alert.record || alert.reference_docname, alert.time].filter(Boolean).join(' · '),
      tag: alert.key,
    })
    notice.onclick = () => {
      window.focus()
      open(alert)
      notice.close()
    }
  } catch {
    // some browsers allow notifications only from a service worker
  }
}

// browsers want a click before they ask; the first one anywhere in the CRM does
function askPermissionOnce() {
  window.removeEventListener('pointerdown', askPermissionOnce)
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission()
  }
}

function dismiss(alert) {
  alerts.value = alerts.value.filter((a) => a.key !== alert.key)
}

function open(alert) {
  dismiss(alert)
  if (alert.reference_doctype === 'CRM Lead') {
    router.push({ name: 'Lead', params: { leadId: alert.reference_docname } })
  } else if (alert.reference_doctype === 'CRM Deal') {
    router.push({ name: 'Deal', params: { dealId: alert.reference_docname } })
  } else {
    router.push({ name: 'Tasks' })
  }
}

onMounted(() => {
  refresh()
  refreshTimer = setInterval(refresh, REFRESH_MS)
  checkTimer = setInterval(check, CHECK_MS)
  // a task just given to me arrives with a notification
  $socket?.on('crm_notification', refresh)
  window.addEventListener('pointerdown', askPermissionOnce)
})

onBeforeUnmount(() => {
  clearInterval(refreshTimer)
  clearInterval(checkTimer)
  $socket?.off('crm_notification', refresh)
  window.removeEventListener('pointerdown', askPermissionOnce)
})
</script>

<style scoped>
.popup-enter-active,
.popup-leave-active {
  transition: all 0.3s ease;
}
.popup-enter-from,
.popup-leave-to {
  transform: translateX(100%);
  opacity: 0;
}
</style>

import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Soup, ShieldAlert } from 'lucide-react'
import Card from '@/components/ui/Card'
import Tabs from '@/components/ui/Tabs'
import Skeleton from '@/components/ui/Skeleton'
import EmptyState from '@/components/ui/EmptyState'
import MessTodayTab from './MessTodayTab'
import MessWeekTab from './MessWeekTab'
import MessFeedbackTab from './MessFeedbackTab'
import MessWasteTab from './MessWasteTab'
import MessEditorTab from './MessEditorTab'
import { messService } from '@/services/messService'
import { useAuthStore } from '@/store/authStore'

export default function MessPage() {
  const [params, setParams] = useSearchParams()
  const role = useAuthStore((s) => s.user?.profile?.role)
  const staff = ['mess_staff', 'admin'].includes(role)
  const [menu, setMenu] = useState(null)
  const [denied, setDenied] = useState(false)
  const keys = ['today', 'week', 'feedback', 'waste', ...(staff ? ['editor'] : [])]
  const tab = keys.includes(params.get('tab')) ? params.get('tab') : 'today'

  useEffect(() => {
    messService.menu().then((r) => setMenu(r.data)).catch((e) => e.response?.status === 403 && setDenied(true))
  }, [])

  if (denied) return <div className="mx-auto max-w-xl"><Card><EmptyState icon={ShieldAlert} title="Hostel residents only" description="The mess section is available to students who live in a hostel." /></Card></div>
  if (!menu) return <div className="mx-auto max-w-4xl space-y-4"><Skeleton className="h-10 w-1/3" /><Skeleton className="h-48" /></div>

  const tabs = [
    { key: 'today', label: 'Today' }, { key: 'week', label: 'Weekly menu' },
    { key: 'feedback', label: staff ? 'Feedback & complaints' : 'Feedback' }, { key: 'waste', label: 'Food wastage' },
    ...(staff ? [{ key: 'editor', label: 'Edit menu' }] : []),
  ]

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 dark:bg-brand-900/30"><Soup className="h-5 w-5 text-brand-600 dark:text-brand-300" /></div>
        <div>
          <h1 className="font-display text-xl font-bold text-primary">Mess</h1>
          <p className="text-sm text-muted-token">Menus, timings, feedback and how much food is saved.</p>
        </div>
      </div>
      <Tabs tabs={tabs} value={tab} onChange={(t) => setParams(t === 'today' ? {} : { tab: t })} />
      {tab === 'today' && <MessTodayTab menu={menu} />}
      {tab === 'week' && <MessWeekTab menu={menu} />}
      {tab === 'feedback' && <MessFeedbackTab staff={staff} />}
      {tab === 'waste' && <MessWasteTab staff={staff} />}
      {tab === 'editor' && <MessEditorTab onSaved={() => messService.menu().then((r) => setMenu(r.data))} />}
    </div>
  )
}

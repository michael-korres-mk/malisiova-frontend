import { useTranslation } from 'react-i18next'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import type { MeetingInWay } from './changes'

/**
 * Offers to clear a teacher's meetings out of a lesson's way in the same change: a free meeting slot is removed; a
 * booked meeting is canceled and its guardian told at once. Once chosen, the checker no longer reports them, so the
 * choices are kept by the dialog, not derived from the latest check.
 */
export default function ClearMeetings({ found, cleared, onChange }: { found: MeetingInWay[]; cleared: MeetingInWay[]; onChange: (cleared: MeetingInWay[]) => void }) {
  const { t } = useTranslation()
  const offered = [...cleared, ...found.filter(meeting => !cleared.some(other => other.meetingId === meeting.meetingId))]
  if (!offered.length) return null
  return (
    <div className="mv-change__recipients" role="group" aria-label={t('Meetings in the way')}>
      {offered.map(meeting => {
        const chosen = cleared.some(other => other.meetingId === meeting.meetingId)
        return (
          <FormControlLabel key={meeting.meetingId}
            control={<Checkbox size="small" checked={chosen}
              onChange={() => onChange(chosen ? cleared.filter(other => other.meetingId !== meeting.meetingId) : [...cleared, meeting])} />}
            label={meeting.booked ? t('Cancel the booked meeting in the way (its guardian is told at once)') : t('Remove the free meeting slot in the way')} />
        )
      })}
    </div>
  )
}

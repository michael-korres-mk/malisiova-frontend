import { useTranslation } from 'react-i18next'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import { ordinal } from './hours'
import { toMinutes, toTime, type NumberedHour } from './layout'
import { choiceTimes, matchHours, type DayHours, type TimeChoice } from './timeChoice'

interface Props {
  choice: TimeChoice
  day: DayHours
  onChange: (choice: TimeChoice) => void
  /** The lesson's length in minutes, kept when the start of free times changes (none: the end stays). */
  keepLength?: number
  /** Help under the end time at free times. */
  endHelp?: string
  required?: boolean
}

/**
 * "Με ώρες / Ελεύθερη ώρα" and the hours or times of a lesson (SCH-TT-002). The switch shows only on a day that has
 * hours; switching keeps the time: hours give their times to the free fields, and free times that are a run of hours
 * pick it (else the run from the hour that holds the start).
 */
export default function HourTimes({ choice, day, onChange, keepLength, endHelp, required }: Props) {
  const { t } = useTranslation()
  const byHours = choice.byHours && day.hours.length > 0
  const label = (hour: NumberedHour) => `${ordinal(hour.number)} (${hour.startTime}–${hour.endTime})`
  const count = choice.byHours ? 2 : Math.max(1, Math.round((toMinutes(choice.endTime || choice.startTime) - toMinutes(choice.startTime || '0:00')) / 45))

  const switchTo = (hours: boolean) => {
    if (hours === byHours) return
    if (hours) onChange({ ...choice, ...matchHours(day, choice.startTime, choice.endTime, count) })
    else onChange({ ...choice, ...choiceTimes(choice, day), byHours: false })
  }
  const setFirst = (value: string) => {
    const span = choice.firstHour && choice.lastHour ? Number(choice.lastHour) - Number(choice.firstHour) : 1
    const last = Math.min(Number(value) + Math.max(0, span), day.hours[day.hours.length - 1]?.number ?? Number(value))
    onChange({ ...choice, firstHour: value, lastHour: String(last) })
  }
  const setStart = (value: string) => {
    const span = choice.startTime && choice.endTime ? toMinutes(choice.endTime) - toMinutes(choice.startTime) : keepLength
    onChange({ ...choice, startTime: value, endTime: value && keepLength != null && span ? toTime(toMinutes(value) + span) : choice.endTime })
  }

  return (
    <>
      {day.hours.length > 0 && (
        <ToggleButtonGroup exclusive size="small" value={byHours ? 'hours' : 'free'} aria-label={t('When')}
          onChange={(_, value: string | null) => { if (value) switchTo(value === 'hours') }}>
          <ToggleButton value="hours">{t('By hours')}</ToggleButton>
          <ToggleButton value="free">{t('Free time')}</ToggleButton>
        </ToggleButtonGroup>
      )}
      {byHours ? (
        <div className="mv-slot-form__pair">
          <TextField select label={t('From hour')} required={required} value={choice.firstHour} onChange={event => setFirst(event.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}>
            {day.hours.map(hour => <MenuItem key={hour.number} value={String(hour.number)}>{label(hour)}</MenuItem>)}
          </TextField>
          <TextField select label={t('To hour')} value={choice.lastHour || choice.firstHour}
            onChange={event => onChange({ ...choice, lastHour: event.target.value })} slotProps={{ inputLabel: { shrink: true } }}>
            {day.hours.filter(hour => !choice.firstHour || hour.number >= Number(choice.firstHour))
              .map(hour => <MenuItem key={hour.number} value={String(hour.number)}>{label(hour)}</MenuItem>)}
          </TextField>
        </div>
      ) : (
        <div className="mv-slot-form__pair">
          <TextField type="time" label={t('Start')} required={required} value={choice.startTime} slotProps={{ inputLabel: { shrink: true } }}
            onChange={event => setStart(event.target.value)} />
          <TextField type="time" label={t('End')} value={choice.endTime} slotProps={{ inputLabel: { shrink: true } }}
            helperText={endHelp} onChange={event => onChange({ ...choice, endTime: event.target.value })} />
        </div>
      )}
    </>
  )
}

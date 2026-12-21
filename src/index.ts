import 'dotenv/config'
import cron from 'node-cron'
import { syncDemos } from './workflows/sync-demos'
import { syncFollowUps } from './workflows/sync-followups'
import { startServer } from './server'
import { closeStaleRuns, cleanOldOutputs } from './memory/supabase-store'

// Seg–Sex, 8h–17h55 (último disparo 17:55), horário de São Paulo
const SCHEDULE = process.env.CRON_SCHEDULE || '*/5 8-17 * * 1-5'
const SCHEDULE_FOLLOWUPS = process.env.CRON_FOLLOWUPS_SCHEDULE || '*/5 8-17 * * 1-5'

startServer()
closeStaleRuns()
cleanOldOutputs()

console.log('🚀 demo-sync iniciado')
console.log(`📅 Agendamento: ${SCHEDULE} (${process.env.TZ || 'America/Sao_Paulo'})`)

if (process.argv.includes('--now')) {
  console.log('▶️  Executando agora (--now) — todos os docs não processados')
  syncDemos({ last24h: false }).catch(console.error)
} else if (process.argv.includes('--followups')) {
  console.log('▶️  Executando follow-ups agora (--followups)')
  syncFollowUps({ last24h: false }).catch(console.error)
} else {
  const tz = process.env.TZ || 'America/Sao_Paulo'

  cron.schedule(SCHEDULE, () => {
    cleanOldOutputs().catch(console.error)
    console.log('⏰ Cron disparado — verificando docs das últimas 48h')
    syncDemos({ hoursBack: 48 }).catch(console.error)
  }, { timezone: tz })

  if (process.env.DRIVE_FOLLOWUPS_FOLDER_ID) {
    cron.schedule(SCHEDULE_FOLLOWUPS, () => {
      console.log('⏰ Cron follow-ups disparado — verificando follow-ups das últimas 48h')
      syncFollowUps({ hoursBack: 48 }).catch(console.error)
    }, { timezone: tz })
    console.log(`📅 Follow-ups: ${SCHEDULE_FOLLOWUPS} (${tz})`)
  }

  console.log('✅ Aguardando próxima execução...')
}

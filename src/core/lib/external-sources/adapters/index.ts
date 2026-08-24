import { ExternalSourceAdapter } from '../types'
import { fuente-fAdapter } from './fuente-f'
import { ventiAdapter } from './fuente-g'
import { quehacemosAdapter } from './quehacemos'

export const externalAdapters: ExternalSourceAdapter[] = [
  fuente-fAdapter,
  ventiAdapter,
  quehacemosAdapter,
]

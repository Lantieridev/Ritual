import { ExternalSourceAdapter } from '../types'
import { fuente-fAdapter } from './fuente-f'
import { ventiAdapter } from './fuente-g'
import { quehacemosAdapter } from './quehacemos'
import { fuente-aAdapter } from './fuente-a'
import { fuente-eAdapter } from './fuente-e'
import { enigmaAdapter } from './enigma'
import { entrasteAdapter } from './entraste'

export const externalAdapters: ExternalSourceAdapter[] = [
  fuente-fAdapter,
  ventiAdapter,
  quehacemosAdapter,
  fuente-aAdapter,
  fuente-eAdapter,
  enigmaAdapter,
  entrasteAdapter,
]

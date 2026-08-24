import { ExternalSourceAdapter } from '../types'
import { fuente-fAdapter } from './fuente-f'
import { ventiAdapter } from './fuente-g'
import { quehacemosAdapter } from './quehacemos'
import { fuente-aAdapter } from './fuente-a'
import { fuente-eAdapter } from './fuente-e'
import { enigmaAdapter } from './enigma'
import { entrasteAdapter } from './entraste'
import { fuente-dAdapter } from './fuente-d'
import { puntoticketAdapter } from './puntoticket'
import { konexAdapter } from './konex'
import { pulsoticketsAdapter } from './pulsotickets'
import { norteticketAdapter } from './norteticket'
import { entradawebAdapter } from './entradaweb'

export const externalAdapters: ExternalSourceAdapter[] = [
  fuente-fAdapter,
  ventiAdapter,
  quehacemosAdapter,
  fuente-aAdapter,
  fuente-eAdapter,
  enigmaAdapter,
  entrasteAdapter,
  fuente-dAdapter,
  puntoticketAdapter,
  konexAdapter,
  pulsoticketsAdapter,
  norteticketAdapter,
  entradawebAdapter,
]

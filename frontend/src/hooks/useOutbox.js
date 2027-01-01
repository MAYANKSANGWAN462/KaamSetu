// Purpose: Messages that are not with the server yet, and unfinished texts (services/outbox.js).
import { useSyncExternalStore } from 'react'
import outbox from '../services/outbox'

const useOutbox = () => useSyncExternalStore(outbox.subscribe, outbox.get)

export default useOutbox

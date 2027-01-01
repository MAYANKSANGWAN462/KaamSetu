// Purpose: Loads a screen again when something about it changes on the other side.
import { useEffect, useRef } from 'react'
import { useSocket } from '../context/SocketContext'

const useLiveReload = (events, reload) => {
  const socket = useSocket()
  const latest = useRef(reload)
  latest.current = reload
  const names = events.join(' ')

  useEffect(() => {
    if (!socket) return undefined
    const again = () => latest.current()
    names.split(' ').forEach((name) => socket.on(name, again))
    return () => names.split(' ').forEach((name) => socket.off(name, again))
  }, [socket, names])
}

export default useLiveReload

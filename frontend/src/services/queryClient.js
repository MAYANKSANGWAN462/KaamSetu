// Purpose: The one copy of what the server said, shared by all screens (React Query).
// hooks/queries.js reads it, context/LiveUpdates.jsx refreshes it.
import { QueryClient } from '@tanstack/react-query'

/** The server answered and said no. Asking again would not change that. */
const isRefusal = (error) => error?.response?.status >= 400 && error.response.status < 500

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Opening a screen always asks again. Until the answer comes, it shows what is known.
      refetchOnMount: 'always',
      // Coming back to the tab asks again too, but not for what was loaded a moment ago.
      staleTime: 5000,
      refetchOnReconnect: true,
      // Phones are often wrong about being offline, so always try.
      networkMode: 'always',
      retry: (failures, error) => failures < 1 && !isRefusal(error),
    },
    mutations: { networkMode: 'always', retry: false },
  },
})

export default queryClient

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Client, Provider, cacheExchange, fetchExchange } from 'urql'
import App from './App.tsx'
import { getToken } from './auth.ts'
import './index.css'

const apiUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

const client = new Client({
  url: `${apiUrl}/graphql`,
  exchanges: [cacheExchange, fetchExchange],
  // Token czytany przy każdym żądaniu — po zalogowaniu od razu leci w nagłówku.
  fetchOptions: () => {
    const token = getToken()
    return token ? { headers: { Authorization: `Bearer ${token}` } } : {}
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider value={client}>
      <App />
    </Provider>
  </StrictMode>,
)
